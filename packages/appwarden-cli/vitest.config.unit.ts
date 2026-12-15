import inspector from "inspector"
import { defaultExclude, defineProject } from "vitest/config"
import { loadEnv } from "./src/utils/env.ts"

loadEnv()

export default defineProject({
  test: {
    name: "appwarden-cli-unit",
    globals: true,
    pool: "threads", // Allow parallel execution for unit tests
    testTimeout: inspector.url() ? 2 ** 30 : 15000,
    include: ["**/*.test.{ts,tsx}"],
    exclude: [
      ...defaultExclude,
      "./build/**",
      "**/*.integration.test.{ts,tsx}",
    ],
    setupFiles: [`${import.meta.dirname}/src/test/setup.ts`], // CLI needs setup for DEBUG variable
  },
})
