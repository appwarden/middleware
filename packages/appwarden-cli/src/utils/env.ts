import dotenv from "dotenv"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

/**
 * Walk up for the nearest package.json. The entry point runs from `build/` and this
 * module is imported from `src/utils/`, so the package root sits a different number
 * of levels up depending on whether the bundle inlined it.
 */
const findPackageRoot = (start: string): string => {
  let current = start
  for (;;) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current
    }
    const parent = path.dirname(current)
    if (parent === current) {
      return start
    }
    current = parent
  }
}

const packageRoot = findPackageRoot(
  path.dirname(fileURLToPath(import.meta.url)),
)

/**
 * Prefer the shared config directory for secrets across worktrees, then fall back
 * to the project-level .env so existing setups keep working.
 */
export const resolveEnvPath = (): string => {
  const sharedEnv = path.join(
    os.homedir(),
    ".config",
    "appwarden",
    "appwarden-cli.env",
  )

  return fs.existsSync(sharedEnv) ? sharedEnv : path.join(packageRoot, ".env")
}

/**
 * `quiet` is not cosmetic: without it dotenv prints its own banner to stdout on
 * every run, ahead of `--version` and `domains view --json`.
 */
export const loadEnv = () =>
  dotenv.config({ path: resolveEnvPath(), quiet: true })
