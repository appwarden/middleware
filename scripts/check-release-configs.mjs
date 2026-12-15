#!/usr/bin/env node

/**
 * Fails the build when a semantic-release config cannot be loaded.
 *
 * Both `.releaserc` files here are hand-edited — they carry scope rules whose
 * ordering decides which package releases — and nothing else in the pipeline
 * reads them: `check:types` does not, `check:prettier` formats but does not
 * parse, and `semantic-release` only loads them inside the release job, after
 * the tag has been pushed. A trailing comma is therefore invisible until a
 * release fails, which is the worst moment to find out.
 *
 * The checks below are the invariants a release depends on, not a schema: a
 * config that parses, releases from `main`, and scopes each package's commits
 * away from the other's version bump.
 */

import { readFileSync } from "node:fs"

const failures = []

function load(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"))
  } catch (error) {
    failures.push(`${path}: does not parse as JSON — ${error.message}`)
    return null
  }
}

function releaseRules(config, path) {
  const plugin = (config.plugins ?? []).find(
    (entry) =>
      (Array.isArray(entry) ? entry[0] : entry) ===
      "@semantic-release/commit-analyzer",
  )
  if (!plugin || !Array.isArray(plugin[1]?.releaseRules)) {
    failures.push(`${path}: no @semantic-release/commit-analyzer releaseRules`)
    return null
  }
  return plugin[1].releaseRules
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

// `@appwarden/middleware` releases from `main` too, so every one of its rules must ignore the
// CLI's scope; a rule that matches nothing falls through to the defaults, which would bump the
// middleware on a CLI commit.
const middlewarePath = ".releaserc"
const middleware = load(middlewarePath)
if (middleware) {
  checkBranches(middleware, middlewarePath)
  const rules = releaseRules(middleware, middlewarePath)
  if (rules) {
    const ownRules = rules.filter((rule) => rule.release !== false)
    for (const rule of ownRules) {
      if (rule.scope !== "!appwarden-cli") {
        failures.push(
          `${middlewarePath}: rule ${JSON.stringify(rule)} must carry scope "!appwarden-cli"`,
        )
      }
    }
    if (
      !rules.some(
        (rule) => rule.scope === "appwarden-cli" && rule.release === false,
      )
    ) {
      failures.push(
        `${middlewarePath}: missing the scoped \`release: false\` rule for appwarden-cli`,
      )
    }
  }
}

// The CLI's catch-all has to come first: the analyzer ranks `false` above `major`, so the same
// rule placed last would suppress every release instead of only unrelated ones.
const cliPath = "packages/appwarden-cli/.releaserc"
const cli = load(cliPath)
if (cli) {
  checkBranches(cli, cliPath)
  const rules = releaseRules(cli, cliPath)
  if (rules) {
    if (rules[0]?.release !== false) {
      failures.push(
        `${cliPath}: the catch-all \`{ "release": false }\` must be the first rule`,
      )
    }
    for (const rule of rules.slice(1)) {
      if (rule.scope !== "appwarden-cli") {
        failures.push(
          `${cliPath}: rule ${JSON.stringify(rule)} must carry scope "appwarden-cli"`,
        )
      }
    }
  }
}

if (failures.length > 0) {
  console.error("Release configuration is not loadable:\n")
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(
  "Release configuration loads, and both packages are scoped away from each other.",
)
