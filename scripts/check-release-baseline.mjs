#!/usr/bin/env node

/**
 * Refuses to release a package whose semantic-release tag namespace has no
 * previous tag. In that state semantic-release starts a brand-new package at
 * 1.0.0 regardless of the bump type or `package.json` version, so a renamed
 * package needs its baseline tag pushed before the first release.
 *
 * Usage: node scripts/check-release-baseline.mjs <package-dir>
 */

import { join } from "node:path"
import {
  lastReleasedVersion,
  loadReleaseConfig,
  pathTo,
  shown,
  tagFormatOf,
} from "./lib/release-configs.mjs"

const packageDir = process.argv[2]
if (!packageDir) {
  console.error("usage: node scripts/check-release-baseline.mjs <package-dir>")
  process.exit(2)
}

const configPath = pathTo(join(packageDir, ".releaserc"))
const config = loadReleaseConfig(configPath)
const tagFormat = tagFormatOf(config)
if (!tagFormat) {
  console.error(`${shown(configPath)}: no tagFormat`)
  process.exit(1)
}

const lastVersion = lastReleasedVersion(tagFormat)
if (!lastVersion) {
  console.error(
    `No existing git tag matches ${tagFormat}. semantic-release would publish 1.0.0; push a seed tag for the previous release first.`,
  )
  process.exit(1)
}

console.log(
  `Release baseline for ${packageDir}: ${tagFormat.replace("${version}", lastVersion)}`,
)
