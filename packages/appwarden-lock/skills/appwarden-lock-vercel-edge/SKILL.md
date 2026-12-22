---
name: appwarden-lock-vercel-edge
description: >
  Integrate @appwarden/lock with Vercel Routing Middleware. Choose and configure Upstash KV or Vercel Edge Config as the cache provider, set the matcher and runtime, and use headers-only CSP. Load this skill when a user is deploying on Vercel.
metadata:
  type: framework
  library: "@appwarden/lock"
  library_version: "3.17.16"
requires:
  - "appwarden-lock-get-started"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/vercel-middleware-integration.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/reference/appwarden-middleware.mdx"
  - "https://vercel.com/docs/routing-middleware"
  - "appwarden/middleware:packages/appwarden-lock/README.md"
  - "appwarden/middleware:packages/appwarden-lock/src/runners/appwarden-on-vercel.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/vercel.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/middleware-options.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/utils/route-matching.ts"
---

# Appwarden Middleware — Wire into Vercel Routing Middleware

Vercel Routing Middleware runs before your routes and can redirect HTML traffic to a lock page. On Vercel, Appwarden does not support nonce-based CSP because HTML rewriting is not available. Use a headers-only CSP if you need CSP at all.

## Setup

1. Install the package:

```bash
npm install @appwarden/lock
```

2. Create or update `middleware.ts` in the project root or `src/` (if using a `src/` layout).
3. Export `config` with a `runtime` and a `matcher`.
4. Choose a cache provider: Upstash KV or Vercel Edge Config.
5. Set the environment variables and deploy.

## Core Patterns

### Minimal middleware.ts

```typescript
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/vercel"

export const config = {
  // Choose your runtime: 'nodejs' or 'edge' (default)
  runtime: "edge",
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}

export default createAppwardenMiddleware(
  getAppwardenConfiguration(
    {},
    {
      appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
      website: {
        lockPageSlug: "/maintenance",
      },
      bypassPaths: ["/health"],
      api: {
        basePaths: ["/api"],
      },
      cacheUrl: process.env.KV_URL,
      debug: true,
    },
  ),
)
```

`getAppwardenConfiguration(generatedConfig, overrides)` returns the config object the middleware expects. On Vercel there is no `appwarden-link`-generated file, so the generated argument is an empty object.

The options are nested, not flat. `lockPageSlug` and the CSP fields belong inside `website`. A top-level `lockPageSlug` or `contentSecurityPolicy` is dropped before validation, and a config with no `website`, `api`, or `multidomainConfig` is rejected outright.

### Runtime configuration

Vercel Routing Middleware supports Node.js, Bun, and Edge runtimes; the default is Edge. Set it explicitly so a later Vercel default change cannot move the middleware:

```typescript
export const config = {
  runtime: "edge",
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
```

`"nodejs"` is available when the project needs Node APIs elsewhere in the request path.

### Matcher configuration

Exclude static assets, API routes, and image optimization from the middleware to avoid unnecessary edge usage:

```typescript
export const config = {
  runtime: "edge",
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
```

### Upstash KV cache provider

Add the Upstash KV integration from the Vercel Marketplace. It populates the `KV_URL` environment variable:

```text
KV_URL=rediss://:password@hostname.upstash.io:6379
```

If `KV_URL` is already set in the project, the integration may populate `UPSTASH_KV_URL` instead. Pass whichever variable is populated to `cacheUrl`. No Vercel API token is needed for this provider.

### Vercel Edge Config cache provider

Create an Edge Config in the Vercel dashboard and connect it to the project. Vercel populates `EDGE_CONFIG` automatically. You also need a Vercel API token with Edge Config management permissions:

```typescript
export default createAppwardenMiddleware(
  getAppwardenConfiguration(
    {},
    {
      appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
      website: {
        lockPageSlug: "/maintenance",
      },
      cacheUrl: process.env.EDGE_CONFIG,
      vercelApiToken: process.env.VERCEL_API_TOKEN,
      debug: true,
    },
  ),
)
```

### Headers-only CSP on Vercel

```typescript
const website = {
  lockPageSlug: "/maintenance",
  cspMode: "enforced",
  cspDirectives: {
    "default-src": ["self"],
  },
}
```

Do not use `{{nonce}}` on Vercel. The schema rejects it: the platform cannot rewrite HTML to inject nonces.

## Common Mistakes

### CRITICAL Using Edge Config without providing vercelApiToken

Wrong:

```typescript
getAppwardenConfiguration(
  {},
  {
    cacheUrl: process.env.EDGE_CONFIG,
    appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
  },
)
```

Correct:

```typescript
getAppwardenConfiguration(
  {},
  {
    cacheUrl: process.env.EDGE_CONFIG,
    vercelApiToken: process.env.VERCEL_API_TOKEN,
    appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
    website: { lockPageSlug: "/maintenance" },
  },
)
```

Edge Config requires a Vercel API token to manage the quarantine status. Without it, the schema rejects the configuration.

### CRITICAL Omitting website, api, and multidomainConfig

Wrong:

```typescript
getAppwardenConfiguration(
  {},
  {
    appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
    cacheUrl: process.env.KV_URL,
  },
)
```

Correct:

```typescript
getAppwardenConfiguration(
  {},
  {
    appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
    cacheUrl: process.env.KV_URL,
    website: { lockPageSlug: "/maintenance" },
  },
)
```

Source: `src/schemas/use-appwarden.ts`.

At least one of `website`, `api`, or `multidomainConfig` must be present so Appwarden knows which requests to protect. `multidomainConfig` is Cloudflare-universal only, so on Vercel it is `website` and/or `api`.

### HIGH Using an unrecognized cacheUrl format or wrong env var name

Wrong:

```typescript
cacheUrl: process.env.REDIS_URL
```

Correct:

```typescript
cacheUrl: process.env.KV_URL // Upstash KV
// or cacheUrl: process.env.EDGE_CONFIG // Vercel Edge Config
```

The schema only recognizes Upstash KV or Vercel Edge Config URLs. Upstash integration sets `KV_URL` (or `UPSTASH_KV_URL` if `KV_URL` is already taken), and Edge Config sets `EDGE_CONFIG`.

### MEDIUM Using Upstash KV but not assigning KV_URL correctly

Wrong:

```typescript
cacheUrl: process.env.KV_URL
// but UPSTASH_KV_URL is the actual populated variable
```

Correct:

```typescript
// Verify which env var the Upstash integration populated and pass that to cacheUrl
cacheUrl: process.env.KV_URL ?? process.env.UPSTASH_KV_URL
```

### HIGH Using Edge Config without a Vercel API token that can manage Edge Config

Wrong:

```typescript
const overrides = {
  cacheUrl: process.env.EDGE_CONFIG,
  vercelApiToken: process.env.VERCEL_API_TOKEN, // token lacks Edge Config scope
}
```

Correct:

```typescript
// Create a Vercel API token with the Edge Config scope
const overrides = {
  cacheUrl: process.env.EDGE_CONFIG,
  vercelApiToken: process.env.VERCEL_API_TOKEN,
}
```

The token must have permission to read and write Edge Config items for the project.

### HIGH Configuring Appwarden to read quarantine status through api.vercel.com

Wrong:

```typescript
cacheUrl: "https://api.vercel.com/v1/edge-config/ecfg_..."
```

Correct:

```typescript
cacheUrl: process.env.EDGE_CONFIG // https://edge-config.vercel.com/ecfg_...
```

`api.vercel.com` is for managing Edge Configs and is rate-limited to 20 reads per minute. Runtime reads must go through the Edge Config endpoint.

### MEDIUM Losing the Edge Config read access token and not creating a new one

Vercel shows the full Edge Config read token only once after creation. If it is lost, delete and recreate the token, then update `EDGE_CONFIG` in the project.

### HIGH Including {{nonce}} in CSP directives for Vercel

Wrong:

```typescript
const website = {
  lockPageSlug: "/maintenance",
  cspMode: "enforced",
  cspDirectives: { "script-src": ["self", "{{nonce}}"] },
}
```

Correct:

```typescript
const website = {
  lockPageSlug: "/maintenance",
  cspMode: "enforced",
  cspDirectives: { "default-src": ["self"] },
}
```

Vercel cannot rewrite HTML to inject nonces, and the schema rejects the placeholder rather than shipping it in the header.

### MEDIUM Matching static assets and API routes in the middleware matcher

Wrong:

```typescript
export const config = { runtime: "edge", matcher: ["/(.*)"] }
```

Correct:

```typescript
export const config = {
  runtime: "edge",
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
```

Matching static assets and API routes increases edge usage and can cause unnecessary overhead.

### MEDIUM Relying on the module-level memory cache for multi-tenant Vercel deployments

The Vercel runner uses a single module-level `MemoryCache` sized for one entry. If multiple logical hosts share the same runtime process, lock state can bleed across hosts. Keep `cacheUrl` and `appwardenApiToken` scoped per project.

### MEDIUM Enabling Vercel Deployment Protection without a bypass secret for automated verification

When Deployment Protection is enabled, automated requests to preview deployments can be blocked. Add a Protection Bypass for Automation secret in Vercel project settings and pass it as `x-vercel-protection-bypass` where required.

### MEDIUM Providing an invalid bypassPaths or api.basePaths pattern

Wrong:

```typescript
const overrides = {
  bypassPaths: ["health"],
  api: { basePaths: ["api"] },
}
```

Correct:

```typescript
const overrides = {
  bypassPaths: ["/health"],
  api: { basePaths: ["/api"] },
}
```

Source: `src/schemas/middleware-options.ts` and `src/utils/route-matching.ts`.

Vercel uses the same path-pattern schema as Cloudflare: patterns must start with `/` and use segment-boundary matching. `/api` matches `/api/users` but not `/api-docs`.

## References

- [upstash-kv](references/upstash-kv.md) — Upstash KV provider setup and env var names
- [vercel-edge-config](references/vercel-edge-config.md) — Edge Config provider, read vs management endpoints

## Next Steps

- For headers-only CSP patterns, see `appwarden-lock-csp`.
- For Cloudflare instead of Vercel, see `appwarden-lock-cloudflare-adapters`.
- To verify the setup, see `appwarden-lock-verify-setup`.
