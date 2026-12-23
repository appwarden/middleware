# @appwarden/lock

[![Docs](https://img.shields.io/badge/Documentation-blue)](https://appwarden.io/docs/reference/appwarden-middleware)
[![GitHub](https://img.shields.io/badge/GitHub-appwarden%2Fmiddleware-181717?logo=github&logoColor=white)](https://github.com/appwarden/middleware)
[![npm version](https://img.shields.io/npm/v/@appwarden/lock.svg)](https://www.npmjs.com/package/@appwarden/lock)
[![npm provenance](https://img.shields.io/badge/npm-provenance-green)](https://docs.npmjs.com/generating-provenance-statements)
![Test Coverage](https://img.shields.io/badge/coverage-93.53%25-brightgreen)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

`@appwarden/lock` is the renamed and maintained successor to the deprecated `@appwarden/middleware`
package. The middleware and adapter entrypoints below keep the same subpaths under the new package name.

## Packages in this repository

Two packages publish from here, and each npm page renders the README of the package it belongs to — this
file for `@appwarden/lock`, and
[`packages/appwarden-cli/README.md`](https://github.com/appwarden/middleware/blob/main/packages/appwarden-cli/README.md)
for the CLI.

| package           | what it is                                                                               | README                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `@appwarden/lock` | the middleware and adapter entrypoints documented below                                  | this file                                                                                                                           |
| `appwarden`       | the CLI that scaffolds and syncs the `.appwarden/domains/*.yml` files this package reads | [npm](https://www.npmjs.com/package/appwarden) · [source](https://github.com/appwarden/middleware/tree/main/packages/appwarden-cli) |

Both release from `main`, with tags (`@appwarden/lock@x.y.z`, `appwarden@x.y.z`) and commit scopes
that keep one package's commits from bumping the other. See
[Versioning & dependencies](#versioning--dependencies).

## Core Features

- **Discord Integration**: Quarantine your website via Discord commands (`/lock on` / `/lock off`)
- **Instant Quarantine**: Immediately redirects all visitors to a lock page when activated to stop in progress attacks.
- **Nonce-based Content Security Policy (See [Feature Compatibility](#feature-compatibility))**: Deploy a nonce-based Content Security Policy (CSP) using HTML rewriting on Cloudflare where supported.
- **Minimal Runtime Overhead**: Negligible performance impact by using `event.waitUntil` for status checks

### Feature Compatibility

The table below summarizes which Appwarden features are available on each platform, including quarantine enforcement and Content Security Policy (CSP) support (with or without nonces).

| Platform / Adapter                      | Package / entrypoint                        | Quarantine | CSP | CSP Nonce |
| --------------------------------------- | ------------------------------------------- | ---------- | --- | --------- |
| Cloudflare – Universal middleware       | `@appwarden/lock/cloudflare`                | ✅         | ✅  | ✅        |
| Cloudflare – Astro                      | `@appwarden/lock/cloudflare/astro`          | ✅         | ✅  | ✅        |
| Cloudflare – React Router               | `@appwarden/lock/cloudflare/react-router`   | ✅         | ✅  | ✅        |
| Cloudflare – TanStack Start             | `@appwarden/lock/cloudflare/tanstack-start` | ✅         | ✅  | ✅        |
| Cloudflare – Next.js (OpenNext adapter) | `@appwarden/lock/cloudflare/nextjs`         | ✅         | ✅  | ❌        |
| Vercel - Universal middleware           | `@appwarden/lock/vercel`                    | ✅         | ✅  | ❌        |

The table lists the adapter entrypoints. `@appwarden/lock/domain-configuration` is a
different kind of export: it carries the `zod` schema for a domain-configuration file rather than
middleware to run, so it has no platform behaviour to compare. It exists because the `appwarden` CLI
generates that file's JSON Schema at build time and `@appwarden/shared` validates the same file, and
both need one copy of the schema rather than two.

Nonce-based CSP requires HTML rewriting and is only available on Cloudflare. Next.js on Cloudflare (OpenNext) and Vercel Edge Middleware apply CSP headers only and do **not** support nonces. If you are using Next.js on Cloudflare, please use the Cloudflare Universal middleware for CSP nonce support.

## Configuration

The following options are shared across the Cloudflare and Vercel middleware bundles. You must
provide at least one of `website`, `api`, or `multidomainConfig` (Cloudflare universal only) so
Appwarden knows which requests to protect.

### `appwardenApiToken` (required)

The Appwarden API token used to authenticate requests to the Appwarden API. See the
[API token management guide](https://appwarden.io/docs/guides/api-token-management) for details on creating and
managing your token.

Treat this token as a secret (similar to a password): do not commit it to source control and store
it in environment variables or secret management where possible. Appwarden stores API tokens using
AES-GCM encryption and does not display them after creation.

### `debug` (optional)

Defaults to `false`. Set to `true` (or the string `"true"`) during initial setup to log lock checks
and configuration issues. Disable in production once the integration is stable.

### `appwardenApiHostname` (optional)

Reserved for internal testing. Leave unset to use the production Appwarden API.

### `bypassPaths` (optional)

An array of path patterns that should always pass through without a lock check. Patterns match
exact paths and subpaths at segment boundaries. A trailing `/*` is optional.

```ts
bypassPaths: ["/health", "/api/health"]
```

### `website` (optional)

Configure website quarantine and CSP.

- `lockPageSlug` – relative path to redirect to when the site is locked. Defaults to `/maintenance`.
- `cspMode` – optional CSP mode: `"disabled"`, `"report-only"`, or `"enforced"`. When omitted, no CSP
  header is applied.
- `cspDirectives` – optional CSP directives object, or a JSON string. For example:

  ```ts
  website: {
    lockPageSlug: "/maintenance",
    cspMode: "enforced",
    cspDirectives: {
      "script-src": ["'self'", "{{nonce}}"],
      "style-src": ["'self'", "{{nonce}}"],
    },
  }
  ```

To add a nonce to a directive (see [Feature Compatibility](#feature-compatibility)), include the
`"{{nonce}}"` placeholder in the list of sources.

### `api` (optional)

Configure API quarantine.

- `basePaths` – array of path patterns to treat as API routes. Defaults to `["/"]`.
- `response` – optional response to return when an API route is locked:
  - `status` – defaults to `503`
  - `body` – defaults to `{"error":"Service unavailable"}`
  - `headers` – optional array of `{ name, value }`

```ts
api: {
  basePaths: ["/api"],
  response: {
    status: 503,
    body: '{"error":"Service unavailable"}',
    headers: [{ name: "Content-Type", value: "application/json" }],
  },
}
```

### `multidomainConfig` (Cloudflare universal only, optional)

Per-hostname overrides. Each key is a hostname and each value can override `website`, `api`,
`bypassPaths`, and `debug`. Domain-specific values take precedence over top-level values.

```ts
multidomainConfig: {
  "app.example.com": {
    website: { lockPageSlug: "/maintenance-app" },
  },
  "api.example.com": {
    api: { basePaths: ["/api"] },
  },
}
```

### `cacheUrl` (Vercel only)

The URL or connection string of the cache provider (for example, Upstash or Vercel Edge Config)
that stores the quarantine status for your domain. See the
[Vercel integration guide](https://appwarden.io/docs/guides/vercel-middleware-integration#3-configure-a-cache-provider)
for cache provider configuration details.

### `vercelApiToken` (Vercel only)

A Vercel API token that Appwarden uses to manage the Vercel Edge Config cache provider that synchronizes the quarantine status of your domain.
See the [Vercel integration guide](https://appwarden.io/docs/guides/vercel-middleware-integration#3-configure-a-cache-provider)
for cache provider configuration details.

Appwarden never stores or logs your Vercel API token; it is used only to manage the quarantine status cache for your domain.

## Installation

Compatible with websites powered by [Cloudflare](https://developers.cloudflare.com/workers/static-assets/) or [Vercel](https://vercel.com).

For more background and advanced configuration, see the [Appwarden documentation](https://appwarden.io/docs).

### 1. Cloudflare

#### 1.1 Universal Middleware (direct Cloudflare Worker usage)

The **Universal Middleware** (`@appwarden/lock/cloudflare`) supports any website deployed on Cloudflare. It deploys as a standalone Cloudflare Worker and incurs additional usage-based charges. The easiest way to deploy this universal middleware is via our [build-cloudflare-action](https://github.com/appwarden/build-cloudflare-action); see the [Cloudflare integration guide](https://appwarden.io/docs/guides/cloudflare-middleware-integration#1-set-up-the-github-actions-workflow) for workflow details. If you prefer to manage your own Cloudflare Worker instead of using the GitHub Action, you can mount the universal Cloudflare middleware directly using the `@appwarden/lock/cloudflare` bundle:

```ts
// src/worker.ts
import { createAppwardenMiddleware } from "@appwarden/lock/cloudflare"

const appwardenHandler = createAppwardenMiddleware((cloudflare) => ({
  debug: cloudflare.env.DEBUG,
  appwardenApiToken: cloudflare.env.APPWARDEN_API_TOKEN,
  website: {
    lockPageSlug: cloudflare.env.APPWARDEN_LOCK_PAGE_SLUG,
    cspMode: cloudflare.env.CSP_MODE,
    cspDirectives: cloudflare.env.CSP_DIRECTIVES,
  },
  api: {
    basePaths: ["/api"],
  },
  bypassPaths: ["/health"],
}))

export default {
  fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext) {
    return appwardenHandler(request, env, ctx)
  },
}
```

See the Cloudflare integration docs on [appwarden.io](https://appwarden.io/docs) for environment variable setup and deployment details.

#### 1.2 Cloudflare framework adapters

If you are using a supported framework, you can mount Appwarden inside your application using framework-specific adapters. This approach incurs no additional cost.

Framework adapters can also sync Appwarden-managed lock page and CSP settings into your build:

1. Add a build hook such as `"prebuild": "appwarden-link --fqdn=your.app"`
2. Import `.appwarden/linked/middleware.json`
3. Merge that generated config with code-level overrides by calling
   `getAppwardenConfiguration(generatedConfig, overrides)`

Values passed in `overrides` take precedence over the generated config.

The step is fail-closed. If the Appwarden API refuses the request or cannot be reached, the
build fails rather than shipping without its remote configuration, because that configuration
carries `lockPageSlug`, the CSP mode and directives, and the api route config — losing it
would silently drop the remote-managed settings. The failure message names the fix: an
expired token is rotated, a token without the `read:domains` scope is granted it, a token
that is not permitted to read the domain has its allowlist widened, and an organization
without live billing restores it. An unset `APPWARDEN_API_TOKEN` is not a refusal: it still
warns and writes local headers and defaults, as before.

A transient refusal — a `503` (the API's store is momentarily unavailable) or a `429` (rate
limited) — is retried up to three times with exponential backoff, honouring `Retry-After`
when the API sends it, before the build fails. Every other refusal needs a config change, so
it is not retried.

If a degraded build is preferable to a failed one during an Appwarden outage, opt in
explicitly with `--allow-degraded` or `APPWARDEN_LINK_ALLOW_DEGRADED=1`, which restores the
warn-and-continue behaviour.

##### Astro on Cloudflare

```ts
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
  }),
)

export const onRequest = sequence(appwarden)
```

See the [Astro + Cloudflare guide](https://appwarden.io/docs/guides/astro-cloudflare) for more details.

##### React Router on Cloudflare

- Set `future.v8_middleware: true` in your `react-router.config.ts` file

```ts
// app/root.tsx
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare/react-router"
import { env } from "cloudflare:workers"
import appwardenConfig from "../.appwarden/linked/middleware.json"

export const middleware = [
  createAppwardenMiddleware(() =>
    getAppwardenConfiguration(appwardenConfig, {
      appwardenApiToken: env.APPWARDEN_API_TOKEN,
    }),
  ),
]
```

See the [React Router + Cloudflare guide](https://appwarden.io/docs/guides/react-router-cloudflare) for more details.

##### TanStack Start on Cloudflare

```ts
// start.ts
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
    }),
  ),
)

export const startInstance = createStart(() => ({
  requestMiddleware: [appwardenMiddleware],
}))
```

See the [TanStack Start + Cloudflare guide](https://appwarden.io/docs/guides/tanstack-start-cloudflare) for more details.

##### Next.js on Cloudflare (OpenNext)

```ts
// middleware.ts or proxy.ts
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
  }),
)
```

This adapter applies CSP **headers only** before origin (no HTML rewriting, no nonce injection). Nonce-based CSP (`{{nonce}}`) is **not supported** in this adapter; CSP directives must not include `{{nonce}}`.

### 2. Vercel

To use Appwarden as Vercel Edge Middleware, use the `@appwarden/lock/vercel` bundle:

```ts
// middleware.ts (Next.js app on Vercel)
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/vercel"

const appwardenMiddleware = createAppwardenMiddleware(
  getAppwardenConfiguration(
    {},
    {
      // Edge Config or Upstash KV URL
      cacheUrl: process.env.APPWARDEN_CACHE_URL!,
      // Required when using Vercel Edge Config
      vercelApiToken: process.env.APPWARDEN_VERCEL_API_TOKEN!,
      appwardenApiToken: process.env.APPWARDEN_API_TOKEN!,
      debug: true,
      website: {
        lockPageSlug: "/maintenance",
        cspMode: "report-only",
        cspDirectives: {
          "default-src": ["'self'"],
        },
      },
      api: {
        basePaths: ["/api"],
      },
      bypassPaths: ["/health"],
    },
  ),
)

export default appwardenMiddleware
```

Nonce-based CSP (`{{nonce}}`) is **not supported** in Vercel Edge Middleware; CSP directives must not include `{{nonce}}`.

## Supported platforms

- [All websites on Cloudflare](https://appwarden.io/docs/guides/cloudflare-middleware-integration)
  - [Astro on Cloudflare](https://appwarden.io/docs/guides/astro-cloudflare)
  - [React Router on Cloudflare](https://appwarden.io/docs/guides/react-router-cloudflare)
  - [TanStack Start on Cloudflare](https://appwarden.io/docs/guides/tanstack-start-cloudflare)
  - [Next.js on Cloudflare (OpenNext)](https://appwarden.io/docs/guides/nextjs-cloudflare)
- [All websites on Vercel](https://appwarden.io/docs/guides/vercel-integration)

## Agent skills

This repository ships [TanStack Intent](https://tanstack.com/intent) skills under `skills/` so coding agents can discover and apply Appwarden installation, configuration, and troubleshooting guidance.

After installing `@appwarden/lock`, configure your agent to use the skills:

```bash
npx @tanstack/intent@latest install
```

Optionally, install agent hooks so edits are gated until a skill is loaded (Claude Code and Codex):

```bash
npx @tanstack/intent@latest hooks install
```

Then load a specific skill when working on a task:

```bash
npx @tanstack/intent@latest load @appwarden/lock#appwarden-lock-get-started
```

List available skills:

```bash
npx @tanstack/intent@latest list
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes using the [Conventional Commits](https://www.conventionalcommits.org/) format
   - This project enforces commit message format with commitlint
   - Examples:
     - `feat: add new feature`
     - `fix: resolve issue with X`
     - `docs: update README`
     - `chore: update dependencies`
     - `test: add tests for feature X`
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Development

```bash
# Install dependencies
pnpm install

# Build the package
pnpm build

# Run tests
pnpm test
```

## Security

Please review our [security policy](https://github.com/appwarden/middleware/blob/main/SECURITY.md) for details on how we handle vulnerabilities and how to report a security issue.

This package is published with npm trusted publishers, to prevent npm token exfiltration, and provenance enabled, which provides a verifiable link between the published package and its source code. For more information, see [npm provenance documentation](https://docs.npmjs.com/generating-provenance-statements).

## Versioning & dependencies

- This project uses Conventional Commits and automated release tooling to keep versions and the changelog up to date.
- Patch releases may include bug fixes and internal maintenance or dependency updates (for example, Cloudflare Workers types, Wrangler, and GitHub Action tooling). New features are shipped in minor releases.
- `appwarden`, the CLI in `packages/appwarden-cli`, releases from this repository too. Both packages release from `main`, so the commit scope is what separates them: a commit scoped `(appwarden-cli)` releases the CLI and is ignored here, while `(middleware)` and unscoped commits are analysed by this package's rules (`docs:` and `chore:` included, though neither produces a release). The one exception is a bare `major:` — it would be indistinguishable from `major(appwarden-cli):` at analysis time, so `commitlint` and `checks.yml` both reject it. `scripts/check-release-configs.mjs` asserts both directions on every CI run.
- See `CHANGELOG.md` for the complete release history.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
