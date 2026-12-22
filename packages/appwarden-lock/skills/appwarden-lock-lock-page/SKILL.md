---
name: appwarden-lock-lock-page
description: >
  Build a neutral maintenance-style lock page, route it in the target framework, and connect it to Appwarden via website.lockPageSlug. Provides a minimal HTML/JSX template that works on Cloudflare and Vercel. Load this skill when a user is setting up their first lock page.
metadata:
  type: core
  library: "@appwarden/lock"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/quarantine-your-domain.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/domain-configuration-management.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/knowledgebase/lock-page-setup-issues.mdx"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/helpers.ts"
  - "appwarden/middleware:packages/appwarden-lock/README.md"
---

# Appwarden Middleware — Create and Configure Lock Page

A lock page is the page users see when a domain is quarantined. It must exist as a real route and use neutral maintenance language. This skill provides a minimal template and shows how to wire it to `website.lockPageSlug` on Vercel and framework adapters, and to `website.lock-page-slug` in the domain configuration file on the universal Cloudflare middleware.

## Setup

1. Create a route in your framework at the path you want to use for the lock page (for example, `/maintenance`).
2. Add a page component that returns the lock page template below.
3. Set the lock page slug on whichever surface deploys your middleware — see [Wire the lock page slug](#wire-the-lock-page-slug).

## Core Patterns

### Minimal lock page template (HTML/JSX)

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Maintenance</title>
  </head>
  <body>
    <main>
      <h1>We’re doing maintenance</h1>
      <p>We’ll be back online soon.</p>
      <p><a href="/">Return to homepage</a></p>
    </main>
  </body>
</html>
```

### Next.js lock page example

```tsx
// app/maintenance/page.tsx
export default function MaintenancePage() {
  return (
    <main>
      <h1>We’re doing maintenance</h1>
      <p>We’ll be back online soon.</p>
      <p>
        <a href="/">Return to homepage</a>
      </p>
    </main>
  )
}
```

### Astro lock page example

```astro
---
// src/pages/maintenance.astro
---
<html lang="en">
  <head>
    <title>Maintenance</title>
  </head>
  <body>
    <main>
      <h1>We’re doing maintenance</h1>
      <p>We’ll be back online soon.</p>
      <p><a href="/">Return to homepage</a></p>
    </main>
  </body>
</html>
```

### Wire the lock page slug

The slug is set in one of two places, depending on how the middleware is deployed.

**Universal Cloudflare middleware** — in the domain configuration file, inside the `middleware` entry for that hostname:

```yaml
# .appwarden/domains/your-app.yml
hostname: your.app
version: 1
services:
  middleware:
    - url: your.app
      options:
        website:
          lock-page-slug: /maintenance
```

Merge the change, then redeploy the middleware (`deploy-appwarden-middleware.yml`) so the new slug is baked into the Worker.

**Vercel and Cloudflare framework adapters** — pass it in code, inside `website`:

```typescript
import {
  createAppwardenMiddleware,
  getAppwardenConfiguration,
} from "@appwarden/lock/cloudflare"
import appwardenConfig from "../.appwarden/linked/middleware.json"

export default createAppwardenMiddleware((cloudflare) =>
  getAppwardenConfiguration(appwardenConfig, {
    appwardenApiToken: cloudflare.env.APPWARDEN_API_TOKEN,
    website: {
      lockPageSlug: "/maintenance",
    },
  }),
)
```

`lockPageSlug` belongs inside `website`. A top-level `lockPageSlug` is not part of the schema and is dropped before validation. The Vercel form is the same object, without the Worker callback:

```typescript
createAppwardenMiddleware(
  getAppwardenConfiguration(
    {},
    {
      appwardenApiToken: process.env.APPWARDEN_API_TOKEN,
      cacheUrl: process.env.KV_URL,
      website: { lockPageSlug: "/maintenance" },
    },
  ),
)
```

When the slug is omitted, it defaults to `/maintenance`.

## Common Mistakes

### HIGH Configuring a website.lockPageSlug that does not exist as a route

Wrong:

```typescript
website: {
  lockPageSlug: "/lockdown"
}
// but /lockdown is not a real route in the app
```

Correct:

```typescript
website: {
  lockPageSlug: "/maintenance"
}
// with a real /maintenance page in the framework
```

If the lock page route is missing, quarantined visitors receive a 404 instead of the maintenance page.

### MEDIUM Using incident-specific or alarming messaging on the lock page

Wrong:

```html
<h1>Site compromised — emergency lockdown</h1>
```

Correct:

```html
<h1>We’re doing maintenance</h1>
<p>We’ll be back online soon. <a href="/">Return home</a></p>
```

Use neutral language. The lock page is served to every visitor, including an attacker, so alarming copy can panic users and leak incident details. A link back to the homepage is conventional but optional.

### MEDIUM Providing an absolute URL or protocol-relative website.lockPageSlug

Wrong:

```typescript
website: {
  lockPageSlug: "https://example.com/maintenance"
}
```

Correct:

```typescript
website: {
  lockPageSlug: "/maintenance"
}
```

`website.lockPageSlug` must be a relative path. The schema rejects values containing `://`, starting with `//`, or containing backslashes.

## Next Steps

After the lock page is wired, test quarantine behavior: see `appwarden-lock-quarantine`.
