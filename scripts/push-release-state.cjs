/**
 * Commits the released version and the changelog section it generated to `main`,
 * once the release has finished.
 *
 * This runs as a `successCmd`, so it only executes after every publish step
 * succeeded: a failed npm publish leaves `main` untouched. Publishing first and
 * committing afterwards is what keeps the two orderings honest — the tag and the
 * published version exist before `main` claims them.
 *
 * `main` is protected. The release GitHub App is on the ruleset's bypass list,
 * which is what lets this push land without a pull request. Committing inside the
 * release run also shrinks the window in which `main` can move underneath the
 * version to seconds, instead of the hours a version-update PR used to wait.
 *
 * Usage: node scripts/push-release-state.cjs <version> [package-dir]
 * `package-dir` is relative to the repository root and defaults to it, so the
 * same script serves both `packages/appwarden-lock` and `packages/appwarden-cli`.
 */

const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")

const version = process.argv[2]
const repoRoot = path.join(__dirname, "..")
const packageRoot = path.resolve(repoRoot, process.argv[3] || ".")

if (!version) {
  console.error("Error: no version argument")
  process.exit(1)
}

const exec = (command, args, { allowFailure = false } = {}) => {
  try {
    return execFileSync(command, args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim()
  } catch (error) {
    if (allowFailure) return null
    const stderr = (error.stderr ?? "").toString().trim()
    throw new Error(
      `${command} ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`,
    )
  }
}

const main = () => {
  const packageJsonPath = path.join(packageRoot, "package.json")
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"))
  const packageName = packageJson.name

  packageJson.version = version
  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + "\n")
  exec("git", ["add", packageJsonPath])

  // `@semantic-release/changelog` writes the new section but nothing commits it.
  const changelogPath = path.join(packageRoot, "CHANGELOG.md")
  if (fs.existsSync(changelogPath)) {
    exec("git", ["add", changelogPath])
  }

  // `--no-verify` because husky's pre-commit runs lint-staged and the full test
  // suite: the release has already built and tested this exact tree.
  exec("git", [
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit",
    "--no-verify",
    "-m",
    `chore(release): update ${packageName} to ${version} [skip ci]`,
  ])

  exec("git", ["fetch", "origin", "main"])

  // A release takes long enough that `main` can move while it runs. Replay the
  // single commit on top of whatever landed rather than forcing the push.
  const behind = Number(
    exec("git", ["rev-list", "--count", "HEAD..origin/main"]),
  )
  if (behind > 0) {
    console.log(
      `main moved ${behind} commit(s) ahead; replaying the release commit`,
    )
    try {
      exec("git", ["rebase", "origin/main"])
    } catch (error) {
      exec("git", ["rebase", "--abort"], { allowFailure: true })
      console.error(
        `${packageName}@${version} is published and tagged, but its version commit could not be replayed onto main.`,
      )
      console.error(
        "The changelog sections conflict — run the catch-up by hand, as in #476.",
      )
      console.error(error.message)
      process.exit(1)
    }
  }

  exec("git", ["push", "origin", "HEAD:main"])
  console.log(
    `${packageName}@${version}: version and changelog committed to main`,
  )
}

try {
  main()
} catch (error) {
  console.error(`Error committing the release state: ${error.message}`)
  process.exit(1)
}
