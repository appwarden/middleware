const fs = require("fs")
const path = require("path")

function removeBuildPrefix(exports) {
  if (typeof exports === "string") {
    return exports.replace("/build/", "/")
  }

  if (Array.isArray(exports)) {
    return exports.map(removeBuildPrefix)
  }

  if (typeof exports === "object" && exports !== null) {
    const result = {}
    for (const [key, value] of Object.entries(exports)) {
      result[key] = removeBuildPrefix(value)
    }
    return result
  }

  return exports
}

// read the package.json file
// copy it to build/package.json
// on the copied file, remove the `/build` substring from the from the main field
// on the copied file, remove the `/build` substring from the from the types field
const main = () => {
  // Load the package.json file
  const packageJsonPath = path.join(__dirname, "../package.json")
  const packageJsonContent = fs.readFileSync(packageJsonPath, "utf8")
  const packageJson = JSON.parse(packageJsonContent)

  // Fix main and types fields
  packageJson.main = packageJson.main.replace("/build", "")
  packageJson.types = packageJson.types.replace("/build", "")

  // Fix exports field recursively
  if (packageJson.exports) {
    packageJson.exports = removeBuildPrefix(packageJson.exports)
  }

  // Remove the files field to avoid confusion
  // When publishing from the build directory, we want to include all files in that directory
  delete packageJson.files

  // Remove unnecessary fields
  delete packageJson.scripts
  delete packageJson.private
  delete packageJson.sideEffects
  delete packageJson.devDependencies
  // Write the modified package.json to the build directory
  fs.writeFileSync(
    path.join(__dirname, "../build/package.json"),
    JSON.stringify(packageJson, null, 2),
  )
  // Verify the changes
  console.log("Final package.json content:")
  console.log(
    fs.readFileSync(path.join(__dirname, "../build/package.json"), "utf8"),
  )
  // Copy README.md to the build directory
  fs.copyFileSync(
    path.join(__dirname, "../README.md"),
    path.join(__dirname, "../build/README.md"),
  )
  // Copy LICENSE to the build directory
  fs.copyFileSync(
    path.join(__dirname, "../../../LICENSE"),
    path.join(__dirname, "../build/LICENSE"),
  )
  // Copy appwarden-link script to the build directory
  fs.mkdirSync(path.join(__dirname, "../build/scripts"), { recursive: true })
  fs.copyFileSync(
    path.join(__dirname, "../scripts/appwarden-link.cjs"),
    path.join(__dirname, "../build/scripts/appwarden-link.cjs"),
  )
  // Copy skills directory to build directory so the TanStack Intent registry
  // can discover them in the published tarball. Exclude _artifacts because
  // this is a single-package repo and artifacts are only for local validation.
  // See: https://tanstack.com/intent/latest/docs/registry
  const skillsSrc = path.join(__dirname, "../skills")
  const skillsDest = path.join(__dirname, "../build/skills")
  if (fs.existsSync(skillsSrc)) {
    fs.cpSync(skillsSrc, skillsDest, { recursive: true })
    const artifactsDir = path.join(skillsDest, "_artifacts")
    if (fs.existsSync(artifactsDir)) {
      fs.rmSync(artifactsDir, { recursive: true, force: true })
    }
  }
}

main()
