---
name: appwarden-lock-csp
description: >
  Configure nonce-based Content Security Policy for Appwarden on Cloudflare. Edit the domain configuration file's middleware options, start in report-only mode, redeploy the universal middleware, and switch to enforced after validation. This skill is Cloudflare-only; Vercel does not support nonce-based CSP rewriting.
metadata:
  type: core
  library: "@appwarden/lock"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/managing-content-security-policy.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/domain-configuration-management.mdx"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/use-content-security-policy.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/middlewares/use-content-security-policy.ts"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/cloudflare.ts"
---

# Appwarden Middleware — Configure Nonce-Based CSP on Cloudflare

Nonce-based CSP is supported on Cloudflare Workers and Cloudflare framework adapters that rewrite HTML. It is not supported on Vercel or on the Next.js Cloudflare (OpenNext) adapter because those platforms cannot inject nonces into HTML.

## Setup

1. Locate your domain configuration file in the domain configuration repository, typically `.appwarden/domains/your-app.yml`.
2. Add or extend the `middleware` entry under `services` with `lock-page-slug`, `csp-mode`, and `csp-directives` inside that entry's `options.website`.
3. Open a pull request to `main` so Appwarden validates the change, merge it, and redeploy:
   - For the universal Cloudflare middleware: redeploy via `deploy-appwarden-middleware.yml`.
   - For Cloudflare framework adapters: redeploy the website itself so the updated middleware runs in the new build.

## Core Patterns

### Domain configuration file

The CSP lives inside the `middleware` entry, under `options.website`. It is not a root-level key, and the file is scoped by `hostname`, not `domain`.

```yaml
# .appwarden/domains/your-app.yml
hostname: your-app.example.com
version: 1
services:
  middleware:
    - url: your-app.example.com
      options:
        website:
          lock-page-slug: /maintenance
          csp-mode: report-only
          csp-directives:
            default-src:
              - "self"
            script-src:
              - "self"
              - "{{nonce}}"
            style-src:
              - "self"
              - "{{nonce}}"
            object-src:
              - "none"
```

Valid `csp-mode` values are `report-only`, `disabled`, or `enforced`. The `url` of each `middleware` entry is the hostname the options apply to, and it must be a subdomain of the file's `hostname`.

When `services` also carries `monitors`, keep both: `npx appwarden sync` preserves existing middleware configuration while refreshing monitors.

### Roll out from report-only to enforced

Start with `csp-mode: report-only` to collect violations without blocking anything. Open the site, watch the browser console for `[Report Only] Refused to load…` warnings, add the legitimate sources, and only then change to `csp-mode: enforced` and redeploy.

### Nonces are injected automatically

The middleware generates a per-request nonce and rewrites the HTML: it adds a `nonce` attribute to every `<script>` and `<style>` element it encounters, and replaces `{{nonce}}` in the header with that value. Do not hand-author `nonce="{{nonce}}"` attributes in your markup — there is nothing to wire up. Check the rendered page source for a real nonce value instead:

```html
<script nonce="a1b2c3…" src="/app.js"></script>
```

Use `{{nonce}}` only in `csp-directives`, in the directives that should accept the generated nonce.

### Verify with browser DevTools

After deploying:

1. Open DevTools > Network.
2. Select a document request.
3. Check the response headers for `Content-Security-Policy` (or `Content-Security-Policy-Report-Only` in report-only mode).
4. Open View Source and confirm the `nonce` attribute is present on `<script>` and `<style>` tags with a generated value.

## Common Mistakes

### CRITICAL Putting csp-mode at the root of the domain configuration file

Wrong:

```yaml
domain: your-app.example.com
csp-mode: enforced
csp-directives:
  script-src:
    - "self"
```

Correct:

```yaml
hostname: your-app.example.com
version: 1
services:
  middleware:
    - url: your-app.example.com
      options:
        website:
          lock-page-slug: /maintenance
          csp-mode: enforced
          csp-directives:
            script-src:
              - "self"
```

The file is keyed by `hostname` and versioned. CSP belongs to a `middleware` entry under `services`, inside that entry's `options.website`, next to `lock-page-slug`. A root-level `domain:` or `csp-mode:` is not part of the schema.

A `csp-mode` or `csp-directives` placed directly under `options`, beside `website`, is also ignored: the deploy workflow reads `options.website.lock-page-slug`, `options.website.csp-mode`, and `options.website.csp-directives` and nothing else, so a flat entry deploys a Worker with no CSP at all.

### CRITICAL Hand-writing nonce attributes in the app markup

Wrong:

```html
<script nonce="{{nonce}}" src="/app.js"></script>
<link rel="stylesheet" nonce="{{nonce}}" href="/styles.css" />
```

Correct:

```html
<script src="/app.js"></script>
<link rel="stylesheet" href="/styles.css" />
```

The middleware adds the `nonce` attribute itself during HTML rewriting. Leaving the literal placeholder in your markup ships a broken attribute to the browser and leaves the served nonce unused.

### CRITICAL Using {{nonce}} on a platform that does not support HTML rewriting

Wrong:

```typescript
// Vercel middleware config
const website = {
  lockPageSlug: "/maintenance",
  cspMode: "enforced",
  cspDirectives: { "script-src": ["self", "{{nonce}}"] },
}
```

Correct:

```typescript
// Use headers-only CSP on Vercel; use {{nonce}} only on Cloudflare Workers / adapters
const website = {
  lockPageSlug: "/maintenance",
  cspMode: "enforced",
  cspDirectives: { "default-src": ["self"] },
}
```

Nonce placeholders are only rewritten on Cloudflare platforms that rewrite HTML. Vercel and the Next.js Cloudflare (OpenNext) adapter reject a directive set containing `{{nonce}}` rather than silently leaving the placeholder in the header.

### MEDIUM Starting CSP in enforced mode before validating directives

Wrong:

```yaml
csp-mode: enforced
```

Correct:

```yaml
csp-mode: report-only
```

Start in report-only mode to collect violations. Switch to enforced only after no violations are reported.

### MEDIUM Passing CSP_DIRECTIVES as a malformed JSON string

Wrong:

```bash
CSP_DIRECTIVES="{ 'script-src': ['self'] }"
```

Correct:

```bash
CSP_DIRECTIVES='{"script-src": ["self"]}'
```

The schema parses string directives with `JSON.parse`. Malformed JSON causes a validation error surfaced in the heartbeat response.

### MEDIUM Editing CSP only in middleware code without updating the domain configuration

Wrong:

```typescript
// Only editing CSP in the worker code, ignoring .appwarden/domains/your-app.yml
```

Correct:

```yaml
# Update the middleware entry's options.website in .appwarden/domains/your-app.yml, merge, and redeploy
```

For the universal Cloudflare middleware, CSP is sourced from the domain configuration file, which the deploy workflow reads at deploy time. Code-level overrides only apply to framework adapters.

### MEDIUM Not redeploying the universal middleware after merging CSP changes

Wrong:

```text
// Merge the PR and expect CSP to apply immediately
```

Correct:

```text
// Merge the PR, then trigger deploy-appwarden-middleware.yml
```

Changes to the domain configuration file only take effect after the deploy workflow runs and deploys the updated Worker. For framework adapters, the website itself must also be redeployed because the middleware is bundled into the application build.

## Next Steps

- For framework-specific CSP behavior, see `appwarden-lock-cloudflare-adapters`.
- For Vercel headers-only CSP, see `appwarden-lock-vercel-edge`.
- For the full domain configuration schema, see `https://appwarden.io/docs/guides/domain-configuration-management`.
