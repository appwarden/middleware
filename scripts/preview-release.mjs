#!/usr/bin/env node

/**
 * Prints — and in CI posts — what a pull request would publish if it were merged.
 *
 * The question it answers is the one the two release configs make hard to answer by eye: both
 * packages release from `main`, each config analyses every commit on the branch, and the commit
 * scope is what sends a commit to one package or the other. The rules are also order-sensitive
 * (`release: false` is outranked by later rules, `major` stops the analysis), so the only honest
 * answer comes from running the same analyzer semantic-release runs, over the commits that would
 * actually land.
 *
 * The output follows the shape of a Changesets version pull request: a line naming how many
 * packages move, then one `# Releases` section per package with its next version, the bump type,
 * and the commits that caused it. Packages that would not publish are left out entirely, because
 * "appwarden: nothing, no release" is the answer for every pull request that touches one package
 * and reads as noise in the other.
 *
 * Usage:
 *   node scripts/preview-release.mjs --base <ref> --head <ref> [--title <message>] [--json]
 *
 * `--base`/`--head` are the pull request's base and head commits. `--title` is the pull request
 * title, which matters because a squash merge publishes only that, while a merge or rebase also
 * publishes every commit in between. Both are analysed.
 */

import { execFileSync } from "node:child_process"
import {
  analyzeMessage,
  lastReleasedVersion,
  loadAnalyzer,
  loadReleaseConfig,
  nextVersion,
  pathTo,
  releaseRulesOf,
  repoRoot,
  shown,
  tagFormatOf,
} from "./lib/release-configs.mjs"

const MARKER = "<!-- release-preview -->"
const RELEASE_ORDER = ["major", "minor", "patch"]
const BUMP_LABEL = { major: "Major", minor: "Minor", patch: "Patch" }

const args = process.argv.slice(2)
const argOf = (name) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? undefined : args[index + 1]
}

const base = argOf("base")
const head = argOf("head")
const title = argOf("title")
const asJson = args.includes("--json")

if (!base || !head) {
  console.error(
    "usage: node scripts/preview-release.mjs --base <ref> --head <ref> [--title <message>] [--json]",
  )
  process.exit(2)
}

/**
 * Every commit between two refs with its short sha and full message: the analyzer reads the whole
 * message, because a footer can carry a breaking change, while the comment shows the subject.
 */
function commitsBetween(from, to) {
  const raw = execFileSync(
    "git",
    ["log", "--format=%h%x1f%B%x00", `${from}..${to}`],
    {
      cwd: repoRoot,
      maxBuffer: 32 * 1024 * 1024,
    },
  ).toString()

  return (
    raw
      .split("\0")
      .map((record) => record.trim())
      .filter(Boolean)
      .map((record) => {
        const [sha, message] = record.split("\x1f")
        return {
          sha,
          message: message.trim(),
          subject: message.split("\n")[0].trim(),
        }
      })
      // `git log` is newest first; the comment lists commits in the order they would land.
      .reverse()
  )
}

const highest = (types) =>
  RELEASE_ORDER.find((type) => types.includes(type)) ?? null

// Changesets lists the commit's summary, not its conventional header: `fix(middleware): drop x`
// reads as `drop x` under a `### Patch Changes` heading that already says the same thing.
const summaryOf = (subject) =>
  subject.replace(/^[\w-]+(?:\([^)]*\))?!?:\s*/, "").trim() || subject

const PACKAGES = [
  {
    name: "@appwarden/lock",
    configPath: pathTo("packages/appwarden-lock/.releaserc"),
  },
  {
    name: "appwarden",
    configPath: pathTo("packages/appwarden-cli/.releaserc"),
  },
]

const analyzeCommits = await loadAnalyzer()
const commits = commitsBetween(base, head)

// The title is analysed as its own message because a squash merge publishes only that. Its subject
// usually repeats the head commit's, so the two collapse below — but the commit keeps its sha, so
// the bullet still points somewhere.
const entries = [
  ...commits,
  ...(title ? [{ sha: null, message: title, subject: title.trim() }] : []),
]

const report = []

for (const pkg of PACKAGES) {
  const config = loadReleaseConfig(pkg.configPath)
  const releaseRules = releaseRulesOf(config)
  const tagFormat = tagFormatOf(config)

  if (!releaseRules) {
    console.error(
      `${shown(pkg.configPath)}: no release rules; skipping ${pkg.name}`,
    )
    continue
  }

  // One entry per subject: the pull request title and the commit carrying the same subject are the
  // same change, and the release takes the strongest rule either of them matches.
  const bySubject = new Map()
  for (const entry of entries) {
    const type = await analyzeMessage(
      analyzeCommits,
      releaseRules,
      entry.message,
    )
    const existing = bySubject.get(entry.subject)

    if (!existing) {
      bySubject.set(entry.subject, {
        sha: entry.sha,
        subject: entry.subject,
        type,
      })
      continue
    }

    existing.sha ??= entry.sha
    existing.type = highest([existing.type, type].filter(Boolean))
  }

  const lastRelease = lastReleasedVersion(tagFormat)
  const bump = highest(
    [...bySubject.values()].map((entry) => entry.type).filter(Boolean),
  )
  const squashBump = title
    ? ((await analyzeMessage(analyzeCommits, releaseRules, title)) ?? null)
    : null

  report.push({
    name: pkg.name,
    lastRelease,
    bump,
    version: nextVersion(lastRelease, bump),
    squashVersion: nextVersion(lastRelease, squashBump),
    changes: [...bySubject.values()].filter((entry) => entry.type),
  })
}

if (asJson) {
  console.log(JSON.stringify({ base, head, title, report }, null, 2))
  process.exit(0)
}

const releasing = report.filter((entry) => entry.version)

const lines = [MARKER]

if (releasing.length === 0) {
  lines.push(
    "Merging this publishes nothing. No commit here matches a release rule in either config.",
  )
} else {
  const count =
    releasing.length === 1 ? "one package" : `${releasing.length} packages`
  lines.push(`Merging this publishes **${count}**.`)
  lines.push("")
  lines.push("# Releases")

  for (const entry of releasing) {
    lines.push("")
    lines.push(`## ${entry.name}@${entry.version}`)
    lines.push("")
    lines.push(`### ${BUMP_LABEL[entry.bump]} Changes`)
    lines.push("")
    for (const change of entry.changes) {
      const summary = summaryOf(change.subject)
      lines.push(change.sha ? `- ${change.sha}: ${summary}` : `- ${summary}`)
    }
  }

  // Only worth a line when the two merge shapes disagree: otherwise it repeats the list above.
  const differs = report.some((entry) => entry.squashVersion !== entry.version)
  if (differs && title) {
    const parts = report.map((entry) =>
      entry.squashVersion
        ? `${entry.name}@${entry.squashVersion}`
        : `nothing for ${entry.name}`,
    )
    lines.push("")
    lines.push(
      `Squash-merging publishes only the pull request title: ${parts.join(", ")}.`,
    )
  }
}

console.log(lines.join("\n"))
