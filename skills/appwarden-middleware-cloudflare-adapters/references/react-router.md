# Appwarden on React Router Cloudflare Adapter

Use this reference when wiring Appwarden into a React Router v7 app deployed with the Cloudflare adapter.

## Prerequisites

- React Router v7 project configured for Cloudflare Workers.
- `appwarden-link --fqdn=your.app` configured as a prebuild script.
- `.appwarden/linked/` added to `.gitignore`.

## Enable middleware

Set `future.v8_middleware: true` in `react-router.config.ts`:

```typescript
import type { Config } from "@react-router/dev/config"

export default {
  ssr: true,
  future: {
    v8_middleware: true,
  },
} satisfies Config
```

## Middleware file

Export the middleware array from the root route, together with a `loader` so the middleware runs on every server request and client-side navigation:

```typescript
// app/root.tsx
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/middleware/cloudflare/react-router"
import { env } from "cloudflare:workers"
import appwardenConfig from "../.appwarden/linked/middleware.json"
import type { Route } from "./+types/root"

export const loader: Route.LoaderFunction = () => null

export const middleware = [
  createAppwardenMiddleware(() =>
    getAppwardenConfiguration(appwardenConfig, {
      appwardenApiToken: env.APPWARDEN_API_TOKEN,
      debug: true,
    }),
  ),
]
```

## Catch-all route

React Router middleware only runs on matched routes. Add a catch-all so `/_appwarden/heartbeat` and `/_appwarden/test` reach the root middleware:

```typescript
// app/routes.ts
import { type RouteConfig, index, route } from "@react-router/dev/routes"

export default [
  index("routes/home.tsx"),
  route("maintenance", "routes/maintenance.tsx"),
  route("*", "routes/catch-all.tsx"),
] satisfies RouteConfig
```

```tsx
// app/routes/catch-all.tsx
import { data } from "react-router"

export const loader = () => {
  throw data("Not Found", { status: 404 })
}

export default function CatchAll() {
  return <h1>404</h1>
}
```

## Environment access

Import the Worker environment from the `cloudflare:workers` module:

```typescript
import { env } from "cloudflare:workers"
```

The callback's optional argument is an unused runtime; bindings come from `cloudflare:workers`, not from it. `context.cloudflare.env` does not resolve, because `env` is not nested under `cloudflare`.

## Worker entry

With `future.v8_middleware` enabled, React Router creates the middleware context itself, so the worker entry needs no Appwarden-specific change beyond delegating to the request handler.

One constraint does matter: any custom `loadContext` must be a `RouterContextProvider` instance. Passing a plain object such as `{ cloudflare: { env, ctx } }` fails at runtime once `v8_middleware` is enabled.

## CSP notes

React Router Cloudflare supports HTML rewriting, so `{{nonce}}` CSP directives work. The middleware adds the `nonce` attribute itself.

## Common gotchas

- Without `future.v8_middleware: true`, the exported `middleware` array is ignored and Appwarden never runs.
- Without a catch-all route, Appwarden appears uninstalled: the heartbeat never reaches the middleware.
- The `appwarden-link` prebuild step is required to generate the linked config.
