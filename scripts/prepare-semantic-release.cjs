/**
 *  TODO: this whole patch can be removed when https://github.com/semantic-release/npm/pull/531 is fixed
 */

const fs = require("fs")
const path = require("path")
const { promisify } = require("util")

// Use promisified versions of fs functions to avoid race conditions
const readFile = promisify(fs.readFile)
const writeFile = promisify(fs.writeFile)
const access = promisify(fs.access)

const repoRoot = path.join(__dirname, "..")
const packageRoots = [
  repoRoot,
  path.join(repoRoot, "packages", "appwarden-lock"),
  path.join(repoRoot, "packages", "appwarden-cli"),
]

const patchPackage = async (packageRoot) => {
  let filePath
  try {
    const require_ = require("module").createRequire(
      path.join(packageRoot, "package.json"),
    )
    filePath = path.join(
      path.dirname(require_.resolve("@semantic-release/npm")),
      "/lib/publish.js",
    )
  } catch {
    return
  }

  try {
    await access(filePath, fs.constants.F_OK)
  } catch {
    console.error("error", "cannot patch @semantic-release/npm.")
    console.error(`"${filePath}" not found`)
    return
  }

  // Read the file content
  const data = await readFile(filePath, { encoding: "utf8" })

  // Check if the file already has the patch
  if (!data.match(/cwd: basePath/gm)) {
    // Apply the patch
    const patchedData = data
      .replace("'publish', basePath,", "'publish',")
      .replace("cwd, env,", "cwd: basePath, env,")

    // Write the patched content back to the file
    await writeFile(filePath, patchedData, { encoding: "utf8" })
    console.log("success", "@semantic-release/npm patched.")
  } else {
    console.log("success", "@semantic-release/npm already patched.")
  }
}

;(async () => {
  try {
    for (const packageRoot of packageRoots) {
      await patchPackage(packageRoot)
    }
  } catch (error) {
    console.error(
      "error",
      "Failed to patch @semantic-release/npm:",
      error.message,
    )
    process.exit(1)
  }
})().catch((error) => {
  console.error("Unhandled error:", error)
  process.exit(1)
})
