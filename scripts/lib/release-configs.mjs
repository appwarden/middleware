/**
 * Shared release-config plumbing for the two scripts that reason about `.releaserc`:
 *
 * - `check-release-configs.mjs` asserts the configs say what they look like they say.
 * - `preview-release.mjs` reports what a pull request would publish.
 *
 * Both read the same files with the same loader and must analyse commits with the same analyzer, so
 * the parts that answer "what does this file mean" live here rather than being written twice.
 */

import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join, relative } from "node:path"
import { pathToFileURL } from "node:url"
import YAML from "yaml"

export const repoRoot = join(import.meta.dirname, "..", "..")
export const pathTo = (name) => join(repoRoot, name)
export const shown = (path) => relative(repoRoot, path)

const require = createRequire(import.meta.url)

// Resolved through semantic-release's own dependencies. Neither `@semantic-release/commit-analyzer`
// nor `semver` is a dependency of this repository, but these are the exact copies the release job
// runs with, which is the point: a preview that disagrees with the release is worse than none.
const fromSemanticRelease = createRequire(
  require.resolve("semantic-release", {
    paths: [pathTo("packages/appwarden-lock")],
  }),
)

export const semver = fromSemanticRelease("semver")

/**
 * semantic-release loads an extension-less `.releaserc` with cosmiconfig, which parses it as YAML —
 * that is why `main`'s trailing commas are legal and why this must not be `JSON.parse`.
 */
export function loadReleaseConfig(path) {
  return YAML.parse(readFileSync(path, "utf8"))
}

export function pluginConfig(config, name) {
  const plugin = (config.plugins ?? []).find(
    (entry) => (Array.isArray(entry) ? entry[0] : entry) === name,
  )
  return plugin ? (Array.isArray(plugin) ? plugin[1] : {}) : null
}

export function pluginNames(config) {
  return (config.plugins ?? []).map((entry) =>
    Array.isArray(entry) ? entry[0] : entry,
  )
}

export function releaseRulesOf(config) {
  const rules = pluginConfig(
    config,
    "@semantic-release/commit-analyzer",
  )?.releaseRules
  return Array.isArray(rules) ? rules : null
}

export function tagFormatOf(config) {
  return typeof config.tagFormat === "string" ? config.tagFormat : null
}

export async function loadAnalyzer() {
  const entry = fromSemanticRelease.resolve("@semantic-release/commit-analyzer")
  const { analyzeCommits } = await import(pathToFileURL(entry).href)
  return analyzeCommits
}

/** `appwarden@${version}` → `appwarden@` */
export const tagPrefix = (tagFormat) => tagFormat.split("${version}")[0]

/**
 * The version semantic-release would treat as the previous release: the highest tag matching the
 * package's `tagFormat`. It reads tags only, so this is the same answer the release job gets.
 */
export function lastReleasedVersion(tagFormat, cwd = repoRoot) {
  if (!tagFormat) return null

  const prefix = tagPrefix(tagFormat)
  const tags = execFileSync("git", ["tag", "--list", `${prefix}*`], { cwd })
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((tag) => tag.slice(prefix.length))
    .filter((version) => semver.valid(version))

  return tags.sort(semver.rcompare)[0] ?? null
}

/**
 * The version a release type produces. `null` (no release) stays `null`, and a package with no tag
 * yet starts at 1.0.0, as semantic-release does.
 */
export function nextVersion(lastVersion, releaseType) {
  if (!releaseType) return null
  return lastVersion ? semver.inc(lastVersion, releaseType) : "1.0.0"
}

/**
 * The release type a single commit message produces under one config. Wrapped so callers do not
 * repeat the context shape the analyzer expects, and so `false` (an explicit "do not release") is
 * normalised to `null` alongside "no rule matched".
 */
export async function analyzeMessage(analyzeCommits, releaseRules, message) {
  const result = await analyzeCommits(
    { releaseRules },
    {
      commits: [{ hash: "0".repeat(40), message }],
      cwd: repoRoot,
      logger: { log() {}, debug() {} },
    },
  )
  return result || null
}
