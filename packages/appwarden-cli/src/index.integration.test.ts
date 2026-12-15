import { execSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const __dirname = dirname(fileURLToPath(import.meta.url))
const cliRoot = join(__dirname, "..")
const packageVersion = JSON.parse(
  readFileSync(join(cliRoot, "package.json"), "utf-8"),
).version

describe("CLI binary", () => {
  it("renders the help menu", () => {
    const output = execSync("node build/index.js --help", {
      cwd: cliRoot,
      encoding: "utf-8",
      env: { ...process.env, FORCE_COLOR: "0" },
    })

    expect(output).toContain("appwarden")
    expect(output).toContain("sync")
    expect(output).toContain("domains")
    expect(output).toContain("--debug")
    expect(output).toContain("--help")
    expect(output).toContain("--version")
  })

  it("renders `domains view` as a subcommand, not as a `view` argument", () => {
    // `NO_COLOR` is what this CLI honours (not `FORCE_COLOR`), so the assertions below see plain
    // text rather than escape-wrapped terms.
    const env = { ...process.env, NO_COLOR: "1" }
    const domainsHelp = execSync("node build/index.js domains --help", {
      cwd: cliRoot,
      encoding: "utf-8",
      env,
    })

    expect(domainsHelp).toContain("view [options] [hostname]")
    // A multi-word `program.command()` string would put the literal in the usage line, e.g.
    // `appwarden domains <view> [hostname]`.
    expect(
      execSync("node build/index.js domains view --help", {
        cwd: cliRoot,
        encoding: "utf-8",
        env,
      }),
    ).toContain("Usage: appwarden domains view [options] [hostname]")
  })

  it("renders the version and nothing else", () => {
    const output = execSync("node build/index.js --version", {
      cwd: cliRoot,
      encoding: "utf-8",
      env: { ...process.env },
    })

    // Exact equality on purpose: anything dotenv prints ahead of the version would
    // break `$(appwarden --version)` for consumers.
    expect(output.trim()).toBe(packageVersion)
  })

  it("prints parseable JSON for `domains view --json`", () => {
    // `domains view [hostname]` registers a literal `view` argument, so this also
    // covers the runner handing the action its options rather than that argument.
    const output = execSync("node build/index.js domains view --json", {
      cwd: cliRoot,
      encoding: "utf-8",
      env: { ...process.env },
    })

    expect(Array.isArray(JSON.parse(output))).toBe(true)
  })
})
