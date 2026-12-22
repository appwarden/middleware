---
name: appwarden-lock-cloudflare-adapters
description: >
  Add @appwarden/lock to Cloudflare adapter projects: Astro, React Router, TanStack Start, and Next.js (OpenNext). Covers appwarden-link, middleware file placement, getAppwardenConfiguration, the environment-variable access each adapter uses, and the CSP/adapter capability matrix. Load this skill when a user is wiring Appwarden into a Cloudflare framework adapter.
metadata:
  type: framework
  library: "@appwarden/lock"
  library_version: "3.17.16"
requires:
  - "appwarden-lock-get-started"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/cloudflare-middleware-integration.mdx"
  - "appwarden/middleware:packages/appwarden-lock/README.md"
  - "appwarden/middleware:packages/appwarden-lock/src/adapters/"
  - "appwarden/middleware:packages/appwarden-lock/src/bundles/cloudflare.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/middleware-options.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/use-appwarden.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/utils/route-matching.ts"
---

# Appwarden Middleware — Wire into Cloudflare Adapters

Cloudflare framework adapters run middleware inside your application. Install `@appwarden/lock`, run `appwarden-link` at build time, and import the generated `.appwarden/linked/middleware.json` configuration.

## Setup

1. Add the package:

```bash
npm install @appwarden/lock
```

2. Add `appwarden-link` as a prebuild script:

```json
{
  "scripts": {
    "prebuild": "appwarden-link --fqdn=your.app"
  }
}
```

3. Add `.appwarden/linked/` to `.gitignore`.
4. Create the adapter-specific middleware file shown below for your framework.

`appwarden-link` reads `APPWARDEN_API_TOKEN` from the build environment and is fail-closed: a refused or unreachable Appwarden API fails the build rather than shipping without its remote config.

## Core Patterns

### New configuration format

The Cloudflare adapters use the flat `middleware.json` configuration. Runtime call-site values can override or extend the generated `middleware.json`:

```typescript
getAppwardenConfiguration(appwardenConfig, {
  appwardenApiToken: env.APPWARDEN_API_TOKEN,
  debug: true,
  bypassPaths: ["/health", "/api/health"],
  api: {
    basePaths: ["/api"],
  },
  website: {
    lockPageSlug: "/maintenance",
  },
})
```

- `website` contains the lock page and headers-only CSP for HTML traffic.
- `api` contains API base paths and the locked response to return for API traffic.
- `bypassPaths` are matched before `api` and pass through without a lock check.
- Paths in `api.basePaths` and `bypassPaths` use segment-boundary matching: `/api` matches `/api/users` but not `/api-docs`.

`lockPageSlug` and the CSP fields live inside `website`. A top-level `lockPageSlug` or `contentSecurityPolicy` is not part of the schema and is dropped before validation.

### Astro Cloudflare adapter

```typescript
// src/middleware.ts
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare/astro"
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

Requires an SSR Astro project (`output: "server"` or `"hybrid"`) with the `@astrojs/cloudflare` adapter.

### React Router Cloudflare adapter

Enable the middleware future flag:

```typescript
// react-router.config.ts
import type { Config } from "@react-router/dev/config"

export default {
  ssr: true,
  future: {
    v8_middleware: true,
  },
} satisfies Config
```

Add the middleware to the root route, together with a root `loader` so the middleware is invoked on every server request and client-side navigation:

```typescript
// app/root.tsx
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare/react-router"
import { env } from "cloudflare:workers"
import appwardenConfig from "../.appwarden/linked/middleware.json"
import type { Route } from "./+types/root"

export const loader: Route.LoaderFunction = () => null

export const middleware = [
  createAppwardenMiddleware(() =>
    getAppwardenConfiguration(appwardenConfig, {
      appwardenApiToken: env.APPWARDEN_API_TOKEN,
      website: {
        lockPageSlug: env.APPWARDEN_LOCK_PAGE_SLUG,
      },
    }),
  ),
]
```

Add a catch-all route so unmatched paths — including `/_appwarden/heartbeat` and `/_appwarden/test` — still run the root middleware:

```typescript
// app/routes.ts
import { type RouteConfig, index, route } from "@react-router/dev/routes"

export default [
  index("routes/home.tsx"),
  route("*", "routes/catch-all.tsx"),
] satisfies RouteConfig
```

### TanStack Start Cloudflare adapter

Global request middleware is registered in `start.ts`, not in `app.config.ts`:

```typescript
// src/start.ts
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare/tanstack-start"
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

### Next.js Cloudflare (OpenNext) adapter

```typescript
// middleware.ts (Next.js 15 and earlier) — or proxy.ts (Next.js 16+)
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare/nextjs"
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

The body is identical in both filenames. The Next.js adapter applies CSP headers only; `{{nonce}}` is rejected.

## Common Mistakes

### CRITICAL Forgetting the appwarden-link prebuild step

Wrong:

```json
{
  "scripts": { "build": "astro build" }
}
```

Correct:

```json
{
  "scripts": {
    "prebuild": "appwarden-link --fqdn=your.app",
    "build": "astro build"
  }
}
```

Without `appwarden-link`, `.appwarden/linked/middleware.json` is missing or stale, and the adapter cannot read the lock page or CSP configuration from the dashboard.

### HIGH Lifecycle scripts disabled in npm or pnpm

Wrong:

```text
// .npmrc
ignore-scripts=true

// build command does not explicitly call appwarden-link
```

Correct:

```text
// .npmrc
ignore-scripts=false

// or invoke the script explicitly before the framework build
appwarden-link --fqdn=your.app && astro build
```

When `ignore-scripts` is set to `true`, `prebuild` scripts are skipped automatically. The framework build then runs without the generated `.appwarden/linked/middleware.json` file.

### HIGH Reading bindings from the framework context instead of cloudflare:workers

Wrong:

```typescript
// Astro
createAppwardenMiddleware((context) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: context.locals.runtime.env.APPWARDEN_API_TOKEN,
  }),
)

// Next.js
createAppwardenMiddleware((request) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: request.cloudflare.env.APPWARDEN_API_TOKEN,
  }),
)
```

Correct:

```typescript
import { env } from "cloudflare:workers"

// Astro and React Router
createAppwardenMiddleware(() =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: env.APPWARDEN_API_TOKEN,
  }),
)

// Next.js passes the runtime as the callback argument
createAppwardenMiddleware((runtime) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: runtime.env.APPWARDEN_API_TOKEN,
  }),
)
```

TanStack Start's config callback takes no arguments, so a `(context) => …` callback is a type error there, and React Router's optional argument is an unused runtime. Astro and Next.js pass a runtime object whose `env` is the Worker environment; it is not nested under `locals.runtime` or `cloudflare`.

### HIGH Omitting the React Router catch-all route

Wrong:

```typescript
// app/routes.ts — only the pages the app declares
export default [index("routes/home.tsx")] satisfies RouteConfig
```

Correct:

```typescript
export default [
  index("routes/home.tsx"),
  route("maintenance", "routes/maintenance.tsx"),
  route("*", "routes/catch-all.tsx"),
] satisfies RouteConfig
```

React Router middleware only runs on matched routes. Without a catch-all, `/_appwarden/heartbeat` and `/_appwarden/test` never reach the root middleware, and Appwarden reports the domain as uninstalled.

### HIGH Placing the React Router middleware anywhere but the root route

Wrong:

```typescript
// app/routes/dashboard.tsx
export const middleware = [createAppwardenMiddleware(buildConfigForThisRoute)]
```

Correct:

```typescript
// app/root.tsx
export const middleware = [createAppwardenMiddleware(buildConfig)]
export const loader: Route.LoaderFunction = () => null
```

Root middleware runs for every nested route. Middleware on a leaf route only protects that route.

### MEDIUM Committing .appwarden/linked/ to source control

Wrong:

```text
// .appwarden/linked/middleware.json tracked in git
```

Correct:

```text
// .gitignore
.appwarden/linked/
```

The generated file is produced at build time and must not be committed.

### HIGH Using nonce-based CSP on the Next.js Cloudflare adapter

Wrong:

```yaml
csp-mode: enforced
csp-directives:
  script-src:
    - "self"
    - "{{nonce}}"
```

Correct:

```yaml
csp-mode: enforced
csp-directives:
  script-src:
    - "self"
```

The OpenNext adapter applies CSP headers only before the origin; it does not rewrite HTML to inject nonces. The schema rejects `{{nonce}}` for this adapter. Use the universal middleware if you need nonces on Next.js.

### HIGH Placing Next.js middleware.ts at the project root when the app uses src/ layout

Wrong:

```text
// Next.js app with a src/ directory
middleware.ts
src/app/page.tsx
```

Correct:

```text
// Next.js app with a src/ directory
src/middleware.ts
src/app/page.tsx
```

Next.js resolves middleware from the project root or from `src/` depending on the layout, and never both. A misplaced file means the middleware never runs.

### HIGH Using middleware.ts instead of proxy.ts for Next.js 16+

Wrong:

```text
// middleware.ts in a Next.js 16+ project
```

Correct:

```text
// proxy.ts in a Next.js 16+ project
```

Next.js 16 renamed the convention to `proxy.ts`; `middleware.ts` is deprecated there.

### HIGH Forgetting the v8_middleware flag in React Router config

Wrong:

```typescript
export default { ssr: true }
```

Correct:

```typescript
export default {
  ssr: true,
  future: { v8_middleware: true },
}
```

React Router ignores middleware exports unless `future.v8_middleware: true` is set. Without it, Appwarden never runs.

### MEDIUM Serving the lock page without the configured CSP headers

Both the Vercel runner and the Next.js Cloudflare adapter short-circuit with `NextResponse.next()` when the request is already on the lock page, bypassing CSP header injection. Apply CSP at the page level for the lock page, or accept that it may not receive middleware CSP headers.

### HIGH Using an invalid path pattern

Wrong:

```typescript
getAppwardenConfiguration(appwardenConfig, {
  bypassPaths: ["health"],
})
```

Correct:

```typescript
getAppwardenConfiguration(appwardenConfig, {
  bypassPaths: ["/health"],
})
```

Source: `src/utils/route-matching.ts`.

Path patterns must start with `/`. Segment-boundary matching means `/api` matches `/api/users` but not `/api-docs`. Use `/*` to match a whole subtree, such as `/api/*` for `/api/v1/users`.

### MEDIUM Using multidomainConfig in a framework adapter

Wrong:

```typescript
getAppwardenConfiguration(appwardenConfig, {
  appwardenApiToken: env.APPWARDEN_API_TOKEN,
  website: { lockPageSlug: "/maintenance" },
  multidomainConfig: {
    "api.example.com": { api: { basePaths: ["/api"] } },
  },
})
```

Correct:

```typescript
getAppwardenConfiguration(appwardenConfig, {
  appwardenApiToken: env.APPWARDEN_API_TOKEN,
  website: { lockPageSlug: "/maintenance" },
})
```

Source: `src/schemas/use-appwarden.ts`.

`multidomainConfig` is only supported by the standalone Cloudflare universal workflow. Framework adapters should use top-level `website`, `api`, and `bypassPaths` only.

## References

- [astro](references/astro.md) — Astro Cloudflare adapter detail
- [react-router](references/react-router.md) — React Router adapter, catch-all route, worker entry
- [tanstack-start](references/tanstack-start.md) — TanStack Start `start.ts` registration
- [nextjs-cloudflare](references/nextjs-cloudflare.md) — Next.js/OpenNext middleware location and CSP limits

## Next Steps

- For CSP on Cloudflare, see `appwarden-lock-csp`.
- For Vercel instead of Cloudflare, see `appwarden-lock-vercel-edge`.
- For standalone Cloudflare Worker, see `appwarden-lock-cloudflare-workflow`.
