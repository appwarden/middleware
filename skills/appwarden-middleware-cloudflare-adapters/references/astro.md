# Appwarden on Astro Cloudflare Adapter

Use this reference when wiring Appwarden into an Astro site deployed with the `@astrojs/cloudflare` adapter.

## Prerequisites

- SSR Astro project (`output: "server"` or `"hybrid"`) with the `@astrojs/cloudflare` adapter installed.
- `appwarden-link --fqdn=your.app` configured as a prebuild script.
- `.appwarden/linked/` added to `.gitignore`.

## Middleware file

Create `src/middleware.ts`:

```typescript
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/middleware/cloudflare/astro"
import { sequence } from "astro:middleware"
import { env } from "cloudflare:workers"
import appwardenConfig from "../.appwarden/linked/middleware.json"

const appwarden = createAppwardenMiddleware(() =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: env.APPWARDEN_API_TOKEN,
    debug: true,
  }),
)

export const onRequest = sequence(appwarden)
```

## Environment access

Import the Worker environment from the `cloudflare:workers` module and read `APPWARDEN_API_TOKEN` from it:

```typescript
import { env } from "cloudflare:workers"
```

The config callback also receives the runtime (`{ env, caches, ctx }`), so `(runtime) => runtime.env.APPWARDEN_API_TOKEN` works too. `context.locals.runtime` is the retired shape and no longer exists in current `@astrojs/cloudflare` runtimes.

## CSP notes

The Astro Cloudflare adapter supports HTML rewriting, so `{{nonce}}` CSP directives work. The middleware adds the `nonce` attribute to `<script>` and `<style>` tags itself — do not hand-write `nonce` attributes in your templates.

## Common gotchas

- Make sure the `prebuild` script runs before `astro build`. If lifecycle scripts are disabled (`ignore-scripts=true`), invoke `appwarden-link` explicitly.
- Export the middleware through `sequence(appwarden)`. `defineMiddleware` wrapping a bare `(context, next)` handler is the pre-`sequence` pattern and no longer applies.
- The middleware file must be named `src/middleware.ts` (or `middleware.ts` if no `src/` layout).
