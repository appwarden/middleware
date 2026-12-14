# Appwarden on Next.js Cloudflare (OpenNext) Adapter

Use this reference when wiring Appwarden into a Next.js app deployed with the `@opennextjs/cloudflare` adapter.

## Prerequisites

- Next.js project with `@opennextjs/cloudflare` installed.
- `appwarden-link --fqdn=your.app` configured as a prebuild script.
- `.appwarden/linked/` added to `.gitignore`.

## Middleware file location

- Next.js 15 and earlier: `middleware.ts` (project root, or `src/` when the app uses a `src/` layout).
- Next.js 16+: `proxy.ts` at the same location. `middleware.ts` is deprecated in Next.js 16+.

Next.js never loads both. A file in the wrong location is simply not run.

## Example

```typescript
// middleware.ts (Next.js 15 and earlier) or proxy.ts (Next.js 16+)
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/middleware/cloudflare/nextjs"
import appwardenConfig from "./.appwarden/linked/middleware.json"

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}

export default createAppwardenMiddleware((runtime) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: runtime.env.APPWARDEN_API_TOKEN,
    debug: true,
  }),
)
```

Adjust the import path to the linked config when the middleware file sits in `src/`.

## Environment access

The config callback receives the Cloudflare runtime (`{ env, ctx }`). Read `APPWARDEN_API_TOKEN` from `runtime.env`:

```typescript
export default createAppwardenMiddleware((runtime) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: runtime.env.APPWARDEN_API_TOKEN,
  }),
)
```

`request.cloudflare.env` is not the runtime shape and does not resolve.

## CSP notes

**Important:** The OpenNext adapter applies CSP headers only before the origin. It does **not** rewrite HTML to inject nonces, and the schema rejects `{{nonce}}` for this adapter. Use headers-only CSP directives, or the universal middleware if you need nonces.

## Common gotchas

- Make sure `appwarden-link` runs before the build. The linked config is read at runtime from the bundled output.
- Place the file in the project root, or in `src/` when the app uses a `src/` layout.
- The lock page may not receive CSP headers injected by the middleware because the adapter short-circuits when the request is already on the lock page. Apply CSP at the page level if needed.
