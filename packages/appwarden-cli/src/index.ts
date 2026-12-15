#!/usr/bin/env node

import { Agent, setGlobalDispatcher } from "undici"
import { runner } from "./runner"
import { loadEnv } from "./utils/env"

// Enable HTTP/2 globally for all fetch requests in this process
setGlobalDispatcher(
  new Agent({
    allowH2: true, // Enable HTTP/2 over TLS (via ALPN negotiation)
    connections: 1, // Use single multiplexed connection (required for HTTP/2 with Agent)
  }),
)

// Imports are hoisted, so this runs after `./runner` and its dependencies have been
// evaluated, not before. Anything that reads the environment has to do it inside a
// function, not at module scope.
loadEnv()

const run = async function () {
  await runner()
}

run().catch((error: unknown) => {
  // Commands report their own progress; this is the single place an unreported
  // failure becomes a message and a non-zero exit code.
  console.error(
    `[@appwarden] ${error instanceof Error ? error.message : String(error)}`,
  )
  process.exitCode = 1
})
