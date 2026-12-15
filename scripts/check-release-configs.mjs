#!/usr/bin/env node

/**
 * Checks that the two release configs load and that each one releases only its own package.
 *
 * `@appwarden/middleware` and `appwarden` both release from `main`, and each `.releaserc`
 * analyses every commit on the branch, so the commit scope is the only thing that tells them
 * apart. Neither file is read by anything else in the pipeline: `check:types` does not read
 * them, and `semantic-release` only loads them inside the release job, after a version has
 * been computed. A config that no longer says what it looks like it says therefore fails at
 * the worst moment, so this runs in `check:ci`.
 *
 * They are parsed with a YAML parser because that is what semantic-release does: cosmiconfig
 * loads an extension-less `.releaserc` as YAML, which is also why a trailing comma — which
 * JSON would reject — is fine there.
 *
 * Two layers are checked:
 *
 * 1. The shape each config depends on — which rules exist, which carry a scope, and which
 *    plugin creates the tags. This is what a hand edit breaks.
 * 2. What the rules actually do, by running the installed `@semantic-release/commit-analyzer`
 *    over a table of commit messages. The analyzer's ranking is not obvious from its docs: a
 *    matched `release: false` outranks anything matched before it but a matched `major` stops
 *    the analysis, and `scope: "!x"` does not match a commit that has no scope at all. The
 *    table pins the behaviour those rules produce, so a semantic-release upgrade that changes
 *    the ranking fails here rather than silently dropping a release.
 *
 * The analyzer is resolved through `semantic-release`'s own dependencies: it is not a direct
 * dependency of this repository, but it is the exact copy the release job will use.
 */

import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join, relative } from "node:path"
import { pathToFileURL } from "node:url"
import YAML from "yaml"

// Resolved from this file rather than the working directory: `check:ci` runs it from the
// repository root and the CLI's release job runs it through `--filter` from the same place, but a
// check that silently found nothing when run from elsewhere would be worse than no check.
const repoRoot = join(import.meta.dirname, "..")
const pathTo = (name) => join(repoRoot, name)
const shown = (path) => relative(repoRoot, path)

const failures = []

function load(path) {
  try {
    return YAML.parse(readFileSync(path, "utf8"))
  } catch (error) {
    failures.push(
      `${shown(path)}: semantic-release cannot load it — ${error.message}`,
    )
    return null
  }
}

function pluginConfig(config, name) {
  const plugin = (config.plugins ?? []).find(
    (entry) => (Array.isArray(entry) ? entry[0] : entry) === name,
  )
  return plugin ? (Array.isArray(plugin) ? plugin[1] : {}) : null
}

function pluginNames(config) {
  return (config.plugins ?? []).map((entry) =>
    Array.isArray(entry) ? entry[0] : entry,
  )
}

function releaseRules(config, path) {
  const plugin = pluginConfig(config, "@semantic-release/commit-analyzer")
  if (!plugin || !Array.isArray(plugin.releaseRules)) {
    failures.push(`${path}: no @semantic-release/commit-analyzer releaseRules`)
    return null
  }
  return plugin.releaseRules
}

function checkBranches(config, path) {
  const branches = config.branches ?? []
  const names = branches.map((branch) =>
    typeof branch === "string" ? branch : branch.name,
  )
  if (!names.includes("main"))
    failures.push(
      `${path}: does not release from \`main\` (${names.join(", ")})`,
    )
}

// A tag is what semantic-release reads to find the previous version, and it is what keeps the
// two packages' histories apart: `@semantic-release/github` creates the release, which creates
// the tag, from `tagFormat`. Without it the config publishes once and then recomputes the same
// version from the same stale tag on every later run.
const TAG_CREATING_PLUGINS = [
  "@semantic-release/github",
  "@semantic-release/gitlab",
  "@semantic-release/gitea",
]

function checkTagPlugin(config, path) {
  const names = pluginNames(config)
  if (!TAG_CREATING_PLUGINS.some((name) => names.includes(name))) {
    failures.push(
      `${path}: no tag-creating plugin (one of ${TAG_CREATING_PLUGINS.join(", ")}) — the release would never be tagged`,
    )
  }
  if (typeof config.tagFormat !== "string" || config.tagFormat.length === 0) {
    failures.push(`${path}: no tagFormat`)
  }
}

// `@appwarden/middleware` releases from `main` too, so every one of its rules has to ignore the
// CLI's scope. A rule without a scope still matching is why `patch`/`minor` carry a second,
// unscoped rule — see the ordering note below — and `major` cannot: an unscoped `major` rule
// would also match `major(appwarden-cli):` and stop the analysis before the suppression is read.
const UNSCOPED_SAFE_TYPES = ["patch", "minor"]

function checkMiddlewareRules(rules, path) {
  const last = rules[rules.length - 1]
  if (last?.scope !== "appwarden-cli" || last?.release !== false) {
    failures.push(
      `${path}: the last rule must suppress the CLI's scope ({ "scope": "appwarden-cli", "release": false })`,
    )
  }

  for (const rule of rules.slice(0, -1)) {
    if (rule.release === false) continue
    if (rule.scope === "!appwarden-cli") continue
    const isSafeUnscoped =
      rule.scope === undefined && UNSCOPED_SAFE_TYPES.includes(rule.type)
    if (!isSafeUnscoped) {
      failures.push(
        `${path}: rule ${JSON.stringify(rule)} must carry scope "!appwarden-cli" (or be an unscoped ${UNSCOPED_SAFE_TYPES.join("/")} rule)`,
      )
    }
  }
}

// The CLI's catch-all has to come first so an unrelated commit stops there instead of falling
// through to the default rules, which would release the CLI on a plain `fix:`.
function checkCliRules(rules, path) {
  if (rules[0]?.release !== false) {
    failures.push(
      `${path}: the catch-all \`{ "release": false }\` must be the first rule`,
    )
  }
  for (const rule of rules.slice(1)) {
    if (rule.scope !== "appwarden-cli") {
      failures.push(
        `${path}: rule ${JSON.stringify(rule)} must carry scope "appwarden-cli"`,
      )
    }
  }
}

// `@semantic-release/changelog` strips `changelogTitle` from the file only when the file *starts*
// with it; otherwise it prepends the new release above the whole file. A title that does not match
// therefore does not fail — it quietly leaves two top-level headings and drops the banner, which is
// exactly what a moved changelog inherits. Compared the same way the plugin compares it: trimmed.
function checkChangelogTitle(config, configPath) {
  const plugin = pluginConfig(config, "@semantic-release/changelog")
  if (!plugin) return

  const changelogFile = plugin.changelogFile ?? "CHANGELOG.md"
  const changelogPath = join(dirname(configPath), changelogFile)
  const changelogTitle = plugin.changelogTitle

  if (!changelogTitle) {
    failures.push(
      `${shown(configPath)}: no changelogTitle — the release would prepend above ${shown(changelogPath)} without a heading`,
    )
    return
  }

  let current
  try {
    current = readFileSync(changelogPath, "utf8").trim()
  } catch (error) {
    failures.push(`${shown(changelogPath)}: cannot be read — ${error.message}`)
    return
  }

  if (!current.startsWith(changelogTitle)) {
    failures.push(
      `${shown(configPath)}: changelogTitle does not match the start of ${shown(changelogPath)} — the release would add a second top-level heading instead of prepending under the existing one`,
    )
  }
}

const middlewarePath = pathTo(".releaserc")
const cliPath = pathTo("packages/appwarden-cli/.releaserc")

const middlewareName = shown(middlewarePath)
const middleware = load(middlewarePath)
const middlewareRules = middleware
  ? releaseRules(middleware, middlewareName)
  : null
if (middleware) {
  checkBranches(middleware, middlewareName)
  checkTagPlugin(middleware, middlewareName)
  checkChangelogTitle(middleware, middlewarePath)
  if (middlewareRules) checkMiddlewareRules(middlewareRules, middlewareName)
}

const cliName = shown(cliPath)
const cli = load(cliPath)
const cliRules = cli ? releaseRules(cli, cliName) : null
if (cli) {
  checkBranches(cli, cliName)
  checkTagPlugin(cli, cliName)
  checkChangelogTitle(cli, cliPath)
  if (cliRules) checkCliRules(cliRules, cliName)
}

if (
  middleware?.tagFormat &&
  cli?.tagFormat &&
  middleware.tagFormat === cli.tagFormat
) {
  failures.push(
    `both configs use the tagFormat ${JSON.stringify(cli.tagFormat)} — the two packages' version histories would collide`,
  )
}

// The table below is the review of these rules, expressed as expectations. Every row is a
// commit message and the release each package must derive from it: `null` means "no release".
const EXPECTED_RELEASES = [
  // Ordinary commits, no scope: the default rules cover feat/fix/perf, and the middleware's own
  // rules cover its patch/minor bump types. Neither may reach the CLI.
  { message: "fix: repair the CSP header", middleware: "patch", cli: null },
  { message: "feat: add a lock page", middleware: "minor", cli: null },
  { message: "perf: read DNS records once", middleware: "patch", cli: null },
  { message: "patch: force a patch release", middleware: "patch", cli: null },
  { message: "minor: force a minor release", middleware: "minor", cli: null },
  { message: "docs: reword the readme", middleware: null, cli: null },
  { message: "chore(deps): bump wrangler", middleware: null, cli: null },
  // Scoped middleware commits behave as the unscoped ones do. `major` needs the scope.
  {
    message: "fix(middleware): repair the CSP header",
    middleware: "patch",
    cli: null,
  },
  {
    message: "patch(middleware): force a patch release",
    middleware: "patch",
    cli: null,
  },
  {
    message: "minor(middleware): force a minor release",
    middleware: "minor",
    cli: null,
  },
  {
    message: "major(middleware): drop Node 18",
    middleware: "major",
    cli: null,
  },
  // The CLI's own commits: they release the CLI and never the middleware, including the
  // single highest-ranked case, which would otherwise stop the middleware's analysis early.
  {
    message: "feat(appwarden-cli): support wildcards",
    middleware: null,
    cli: "minor",
  },
  {
    message: "fix(appwarden-cli): compare DNS records by value",
    middleware: null,
    cli: "patch",
  },
  {
    message: "perf(appwarden-cli): read DNS records once",
    middleware: null,
    cli: "patch",
  },
  {
    message: "patch(appwarden-cli): force a patch release",
    middleware: null,
    cli: "patch",
  },
  {
    message: "minor(appwarden-cli): force a minor release",
    middleware: null,
    cli: "minor",
  },
  {
    message: "major(appwarden-cli): drop Node 18",
    middleware: null,
    cli: "major",
  },
  {
    message: "chore(appwarden-cli): tidy the build",
    middleware: null,
    cli: null,
  },
  {
    message: "docs(appwarden-cli): reword the readme",
    middleware: null,
    cli: null,
  },
]

async function checkReleases() {
  const require = createRequire(import.meta.url)
  const logger = { log() {}, debug() {} }

  let analyzeCommits
  try {
    // Resolved through semantic-release's own dependencies: the analyzer is not a dependency of
    // this repository, but this is the exact copy the release job will use.
    const analyzerEntry = createRequire(
      require.resolve("semantic-release"),
    ).resolve("@semantic-release/commit-analyzer")
    ;({ analyzeCommits } = await import(pathToFileURL(analyzerEntry).href))
  } catch (error) {
    failures.push(
      `could not load the commit analyzer semantic-release uses (${error.message}) — the release rules below are unverified`,
    )
    return
  }

  const releaseFor = (releaseRules, message) =>
    analyzeCommits(
      { releaseRules },
      {
        commits: [{ hash: "0".repeat(40), message }],
        cwd: repoRoot,
        logger,
      },
    )

  for (const row of EXPECTED_RELEASES) {
    for (const [name, releaseRules, expected] of [
      ["middleware", middlewareRules, row.middleware],
      ["appwarden", cliRules, row.cli],
    ]) {
      if (!releaseRules) continue
      const actual = (await releaseFor(releaseRules, row.message)) ?? null
      if (actual !== expected) {
        failures.push(
          `${JSON.stringify(row.message)}: ${name} releases ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`,
        )
      }
    }
  }
}

if (middlewareRules && cliRules) {
  await checkReleases()
}

if (failures.length > 0) {
  console.error("Release configuration is not loadable:\n")
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(
  `Release configuration loads, both packages are tagged separately, and ${EXPECTED_RELEASES.length} commit messages release each package exactly as expected.`,
)
