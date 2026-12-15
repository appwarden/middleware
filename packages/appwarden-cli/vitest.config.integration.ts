import inspector from "inspector"
import { defaultExclude, defineProject } from "vitest/config"
import { loadEnv } from "./src/utils/env.ts"

loadEnv()

export default defineProject({
  test: {
    name: "appwarden-cli-integration",
    globals: true,
    pool: "threads", // Force serial execution for integration tests
    fileParallelism: false,
    testTimeout: inspector.url() ? 2 ** 30 : 15000,
    include: ["**/*.integration.test.{ts,tsx}"],
    exclude: [...defaultExclude, "./build/**"],
    setupFiles: [`${import.meta.dirname}/src/test/setup.ts`],
    globalSetup: [
      `${import.meta.dirname}/src/test/integration-global-setup.ts`,
    ],
  },
})
