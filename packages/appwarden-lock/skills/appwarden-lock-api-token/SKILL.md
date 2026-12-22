---
name: appwarden-lock-api-token
description: >
  Create, scope, rotate, and delete Appwarden API tokens in the dashboard at Settings > Security. Store the token as a secret in Cloudflare, Vercel, or GitHub Actions, map it to the APPWARDEN_API_TOKEN environment variable used by @appwarden/lock, and branch on the API's machine-readable refusal codes. Load this skill when a user needs an API token or is troubleshooting token-related errors.
metadata:
  type: core
  library: "@appwarden/lock"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/api-token-management.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/roles-and-permissions.mdx"
  - "appwarden/middleware:packages/appwarden-lock/src/schemas/helpers.ts"
  - "appwarden/middleware:packages/appwarden-lock/scripts/appwarden-link.cjs"
---

# Appwarden Middleware — Manage API Token in Dashboard

The Appwarden API token is required by `@appwarden/lock` to check lock status. Create it in the dashboard, copy it immediately, and store it as a secret in the platform where the middleware runs.

## Setup

1. Open the Appwarden dashboard at `https://use.appwarden.io/?to=/settings/security` (Settings > Security). Viewing tokens needs **View API Tokens**; creating and deleting them needs **Manage API Tokens**.
2. Under the API Tokens card, click **Create API Token**.
3. Enter a name (default `appwarden-api-token`), then choose the token's **scopes**, **domains**, and **expiry** — see below. The dashboard forces **View Domains** on every token, because the middleware uses the token to poll its own status route.
4. Click **Create**, then copy the token from the modal. It is shown only once, in the dual-token format `aw_<publicId>_<secret>`. Tick the confirmation checkbox and close the modal.
5. Store it in the target platform as `APPWARDEN_API_TOKEN`.

Scopes, domains, and expiry are fixed at creation. To change any of them, create a replacement token.

## Core Patterns

### Choose scopes, domains, and expiry

A token carries the **View** or **Manage** level of five categories — Domains, Settings, Incidents, Integrations, and Notifications — and nothing else. A token never administers a category, and never manages users, billing, or other API tokens. The scope strings are the permission ids, so the Domains pair is `read:domains` and `write:domains`.

Domains default to **All domains**. Clear **All domains** to restrict the token to a list; a call naming a domain outside that list is refused. The last selected domain cannot be cleared — check **All domains** to widen the token again.

Expiry is 30, 60, 90, 180, or 365 days, or **Never**. The default is 90 days. At expiry the token stops authenticating immediately and the dashboard marks it **Expired**, adding **Refused** once the API has actually turned it away.

An organization may hold up to **10 active tokens**. Expired tokens do not count toward the limit, which is what makes create-first rotation possible.

### Store in Cloudflare secrets

```bash
wrangler secret put APPWARDEN_API_TOKEN
```

Set `--env` if using [Cloudflare wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)

For CI/CD, use `cloudflare/wrangler-action` with the `secrets` input:

```yaml
- uses: cloudflare/wrangler-action@v4.0.0
  with:
    apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
    environment: production
    secrets: |
      APPWARDEN_API_TOKEN
```

Set `environment` if using [Cloudflare wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)
Do not store the token in `wrangler.json` under `vars`. Vars are plain text and visible in the dashboard.

### Store in Vercel environment variables

Add `APPWARDEN_API_TOKEN` in Project Settings > Environment Variables. Mark it as a secret (encrypts the value) and deploy to all affected environments.

### Store in GitHub Actions secrets

Add `APPWARDEN_API_TOKEN` to the repository secrets under Settings > Secrets and Variables > Actions. Reference it in workflows:

```yaml
env:
  APPWARDEN_API_TOKEN: ${{ secrets.APPWARDEN_API_TOKEN }}
```

### How the middleware sends the token

Two different contracts, and mixing them up produces refusals that look like token faults:

- **Middleware routes** — `/v1/appwarden/status`, `/v1/appwarden/config`, `/v1/appwarden/mode`. The token is never bearer-prefixed: it goes either in the JSON body's `appwardenApiToken` field or as the whole `Authorization` value. `@appwarden/lock` posts it in the body to `/v1/appwarden/status`; `appwarden-link` sends it as `Authorization` on `GET /v1/appwarden/config`.
- **Management API** — the dashboard-facing routes. Send it as `Authorization: Bearer <token>`. A token is refused on any route that declares no permission, and on any organization other than its own. A token acts as the member who created it, so it stops working when that member leaves.

### Rotate a token

Rotate without a gap: create first, deploy, then delete.

1. Create the replacement token in Settings > Security and copy it.
2. Update `APPWARDEN_API_TOKEN` in every environment and redeploy.
3. Confirm the middleware heartbeat is clean.
4. Delete the old token.

An expired token does not count toward the 10-token limit, so an expired token can be replaced before anything is deleted.

### Delete a token

1. Go to Settings > Security > API Tokens.
2. Click the trash icon in the Actions column for the token.
3. Review the warning and confirm.

Deleting a token clears the entry the middleware service cached for it, so the old token normally stops working at once. The remaining window is the cache, not the token: if the clear fails, the entry expires within a few minutes.

## Common Mistakes

### HIGH Deleting the old token before the replacement is deployed

Wrong:

```text
// Delete the token, then create a new one, then update every environment
```

Correct:

```text
// Create the replacement, deploy it everywhere, verify the heartbeat, then delete the old token
```

Up to 10 tokens may be active at once, so there is no reason to take the availability hit. Deleting first leaves every environment on a dead credential until the last one is redeployed.

### CRITICAL Storing the API token in plaintext in the repository or Wrangler vars

Wrong:

```typescript
const appwardenApiToken = "aw_..."
```

Correct:

```typescript
// Vercel
const appwardenApiToken = process.env.APPWARDEN_API_TOKEN
```

```typescript
// Cloudflare
import { env } from "cloudflare:workers"
const appwardenApiToken = env.APPWARDEN_API_TOKEN
```

The API token is equivalent to a password. Exposing it in code, env files committed to version control, or Wrangler vars risks account compromise and forces an emergency rotation.

### HIGH Creating the API token from the wrong URL or Discord

Wrong:

```text
// Looking for a Discord slash command like /token
```

Correct:

```text
https://use.appwarden.io/?to=/settings/security
```

There is no Discord command to create API tokens. Tokens are created only in the Appwarden dashboard at Settings > Security.

### HIGH Not copying the token before closing the creation modal

Wrong:

```text
// Create the token and close the modal without copying
```

Correct:

```text
// Copy the token to a password manager or secret store before closing the modal
```

The token is shown only once. If lost, the only recovery is to delete it and create a new one, then update every environment that uses it.

### MEDIUM Assuming a token can be re-scoped after creation

Wrong:

```text
// Create a token, then widen its scopes, domains, or expiry in place
```

Correct:

```text
// Create a replacement with the right scopes, domains, and expiry, deploy it, then delete the old token
```

Scopes, domain allowlist, and expiry are fixed at creation. The dashboard cannot edit them.

### HIGH Reading a refusal as a token that needs checking when it needs rotating

The Appwarden API answers an expired token with `401` and `error.code: "TOKEN_EXPIRED"`, and a missing, malformed, or unknown token with an uncoded `401`. The two have different fixes.

Wrong:

```text
// 401 TOKEN_EXPIRED: re-copy the same token into every environment
```

Correct:

```text
// 401 TOKEN_EXPIRED: rotate the token in Settings > Security, then update every environment
```

An expired token is simply old; checking it against the dashboard confirms nothing. Rotate it.

### HIGH Reading a scope or domain refusal as "wait a few minutes"

A `403` with `error.code: "INSUFFICIENT_SCOPE"` means the token does not carry `read:domains` at all, so it can never read any domain. A `403` with `error.code: "DOMAIN_NOT_PERMITTED"` means the token's domain allowlist does not include this domain. A `403` with `error.code: "DOMAIN_REQUIRED"` means the call named no domain while the token is restricted to a list, so the API cannot tell which domain to read — reachable only on `GET /v1/appwarden/config`, whose `?fqdn` is optional.

None of these resolves by waiting — only a change in the dashboard, or a `?fqdn` in the request, does. Only an uncoded `403` is the unverified-domain state that resolves on its own ("Verifying domain ownership... this will only take a few minutes.").

Wrong:

```text
// 403 INSUFFICIENT_SCOPE: wait and retry the request
```

Correct:

```text
// 403 INSUFFICIENT_SCOPE: grant the token read:domains at Settings > Security
// 403 DOMAIN_NOT_PERMITTED: add this domain to the token's allowlist at Settings > Security
// 403 DOMAIN_REQUIRED: pass ?fqdn=example.com on GET /v1/appwarden/config
```

### HIGH Treating a subscription refusal as a token problem

A `402` with `error.code: "SUBSCRIPTION_REQUIRED"` means the organization's billing is not live. The token is fine.

Wrong:

```text
// 402 SUBSCRIPTION_REQUIRED: recreate the API token
```

Correct:

```text
// 402 SUBSCRIPTION_REQUIRED: restore the organization's subscription at Settings > Billing
```

### MEDIUM Expecting the build to continue after a refusal

`appwarden-link` is fail-closed: a refused or unreachable Appwarden API ends the build rather than shipping without its remote configuration, because that configuration carries `lockPageSlug`, the CSP mode and directives, and the api route config. If a build must continue during an Appwarden outage, opt in to a degraded build explicitly.

Wrong:

```text
// A refused build silently continues and ships without its remote config
```

Correct:

```text
# Only when a degraded build is preferable to a failed one:
APPWARDEN_LINK_ALLOW_DEGRADED=1 appwarden-link --fqdn=your.app
# or: appwarden-link --fqdn=your.app --allow-degraded
```

Degraded mode warns and continues with local headers and defaults. It does not apply the remote configuration.

A `503` (the API's store is momentarily unavailable) or a `429` (rate limited) is attempted up to three times — the first call plus two retries, with exponential backoff — before the build fails, so a transient stall does not break a build on its own. Every other refusal needs a config change and is not retried.

## Next Steps

After storing the token, wire it into the middleware: see `appwarden-lock-get-started`.
