import { execSync } from "node:child_process"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const cliRoot = join(__dirname, "../..")

export default function buildCliBinary() {
  execSync("pnpm build", {
    cwd: cliRoot,
    stdio: "inherit",
  })
}
