# Appwarden on TanStack Start Cloudflare Adapter

Use this reference when wiring Appwarden into a TanStack Start app deployed with the Cloudflare adapter.

## Prerequisites

- TanStack Start project configured for Cloudflare Workers.
- `appwarden-link --fqdn=your.app` configured as a prebuild script.
- `.appwarden/linked/` added to `.gitignore`.

## Middleware file

TanStack Start registers global request middleware in `start.ts` — not in `app.config.ts` or `app/ssr.tsx`:

```typescript
// src/start.ts
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/middleware/cloudflare/tanstack-start"
import { createMiddleware, createStart } from "@tanstack/react-start"
import { env } from "cloudflare:workers"
import appwardenConfig from "../.appwarden/linked/middleware.json"

const appwardenMiddleware = createMiddleware().server(
  createAppwardenMiddleware(() =>
    getAppwardenConfiguration(appwardenConfig, {
      appwardenApiToken: env.APPWARDEN_API_TOKEN,
      debug: true,
    }),
  ),
)

export const startInstance = createStart(() => ({
  requestMiddleware: [appwardenMiddleware],
}))
```

The middleware reaches the app through `createStart(() => ({ requestMiddleware: [...] }))`. Exporting `createMiddleware().server(appwarden)` as the module default does not register it.

## Environment access

Import the Worker environment from the `cloudflare:workers` module:

```typescript
import { env } from "cloudflare:workers"
```

The config callback takes no arguments, so `(context) => context.cloudflare.env…` is both wrong and a type error.

## CSP notes

TanStack Start Cloudflare supports HTML rewriting, so `{{nonce}}` CSP directives work. The middleware adds the `nonce` attribute itself.

## Common gotchas

- Make sure `appwarden-link` runs before the build. The linked config is read at runtime from the bundled output.
- Keep `debug: true` during first setup until the heartbeat is clean.
