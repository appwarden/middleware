---
name: appwarden-middleware-api-token
description: >
  Create, scope, rotate, and revoke Appwarden API tokens in the dashboard at Settings > Security, and branch on the refusal codes the API returns. Covers the View/Manage scope families, the domain allowlist, the expiry choices, the ten-token cap, and both places a token authenticates. Store the token as a secret in Cloudflare, Vercel, or GitHub Actions, and map it to the APPWARDEN_API_TOKEN environment variable used by @appwarden/middleware. Load this skill when a user needs an API token or is troubleshooting token-related errors.
metadata:
  type: core
  library: "@appwarden/middleware"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core-b:websites/appwarden-io/docs/src/content/docs/docs/guides/api-token-management.mdx"
  - "appwarden/middleware:src/schemas/helpers.ts"
---

# Appwarden Middleware — Manage API Token in Dashboard

The Appwarden API token is required by `@appwarden/middleware` to check lock status. Create it in the dashboard, copy it immediately, and store it as a secret in the platform where the middleware runs.

## Setup

1. Open the Appwarden dashboard at `https://use.appwarden.io/?to=/settings/security` (Settings > Security).
2. Under the API Token section, click **Create API Token**.
3. Choose the token's **scopes**, **domains** and **expiry** — see [Scope the token](#scope-the-token).
4. Copy the token immediately. It is shown only once. The token is a dual-token in the format `aw_<publicId>_<secret>`.
5. Store it in the target platform as `APPWARDEN_API_TOKEN`.
6. Return to the dashboard and trigger a quarantine test to confirm the token is reachable.

An organization can hold **up to 10 active tokens**. An expired token stops counting against the limit, so a replacement can be created before the old token is deleted.

## Core Patterns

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

### Scope the token

A token carries the **View** or **Manage** level of five scope families, and nothing else:

| Family        | View               | Manage               |
| ------------- | ------------------ | -------------------- |
| Domains       | View Domains       | Manage Domains       |
| Incidents     | View Incidents     | Manage Incidents     |
| Settings      | View Settings      | Manage Settings      |
| Integrations  | View Integrations  | Manage Integrations  |
| Notifications | View Notifications | Manage Notifications |

Manage implies View. A token can never administer a family, and never manages team members, billing, or other API tokens — those stay with signed-in users. Scope each token to exactly the job it performs: a CI job that only checks status can hold a read-only token restricted to a single domain.

**Domains** default to every domain in the organization. Clearing **All domains** restricts the token to the ones selected, and the last selected domain cannot be cleared — an empty selection would read as "no domains", which no token may hold.

**Expiry** is 30, 60, 90, 180 or 365 days, or **Never**. The default is 90 days, and the token stops authenticating at that instant.

**Scopes, domains and expiry are fixed at creation.** Changing any of them means deleting the token and creating another.

### Check the token's status badges

The dashboard's token table flags a token that needs attention:

- **Expired** — the expiry date has passed.
- **Expires soon** — it expires within 7 days.
- **Refused** — the API has actually turned the token away for being expired, which separates a token nobody uses from one a caller is still trying.

### Authenticate on the right surface

Where the token goes depends on which API is called.

- **Middleware routes** (`/v1/appwarden/*`): send the token as the whole `Authorization` value — it is **not** bearer-prefixed — or in the `appwardenApiToken` field of a JSON body.
- **Management API** (the dashboard-facing routes): send it as `Authorization: Bearer <token>`. The route's declared permission is checked against the token's own scopes rather than its creator's. A token is refused with `401` on a route that declares no permission, and with `403` on any organization other than its own.

A token acting on the management API runs as the member who created it, so when that member leaves the organization the token stops working.

### Refusal codes

Every API refusal carries a machine-readable `error.code`, so automation can branch on the cause instead of the message text.

| Code                    | Status | Meaning                                                                                     |
| ----------------------- | ------ | ------------------------------------------------------------------------------------------- |
| `TOKEN_EXPIRED`         | `401`  | The token's expiry has passed. Replace it.                                                  |
| `INSUFFICIENT_SCOPE`    | `403`  | The token lacks the permission the route requires, e.g. `read:domains`.                     |
| `DOMAIN_REQUIRED`       | `403`  | The call named no domain and the token is restricted to a list, so the API cannot pick one. |
| `DOMAIN_NOT_PERMITTED`  | `403`  | The call named a domain outside the token's selection.                                      |
| `SUBSCRIPTION_REQUIRED` | `402`  | The organization has no live subscription. The token is fine.                               |

The two domain codes are distinct on purpose: `DOMAIN_REQUIRED` is a gap in the request, and `DOMAIN_NOT_PERMITTED` means the credential does not reach that domain. Only the second needs a dashboard change.

`DOMAIN_REQUIRED` is reachable only on `GET /v1/appwarden/config`, whose `?fqdn` is optional. `/v1/appwarden/mode` and `/v1/appwarden/status` require the domain in the request body, so omitting it there is a validation error (`422`), not a `403`.

**View Domains** is forced on every token the dashboard creates and cannot be cleared, because the middleware polls `/v1/appwarden/status` with the token. A token minted through the API without `read:domains` is still valid, but it cannot call the status route itself — grant the scope if the token is meant to poll.

### Rotate or revoke a token

1. Go to Settings > Security > API Token.
2. Create the replacement token and copy it immediately.
3. Update the secret in every environment that uses the old token, and deploy.
4. Verify the middleware heartbeat is clean with the new token.
5. Delete the old token. Deletion clears the cached entry the middleware service holds for that token, so it normally stops working at once — the old token only outlives the deletion while that cache entry does.

Create before you delete: with up to 10 active tokens there is no reason to take the middleware's only credential offline between steps. Deletion is also what revokes a token that has leaked, so when the old token is compromised, delete it first and accept the interruption.

## Common Mistakes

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

### CRITICAL Storing the API token in plaintext in the repository or Wrangler vars

Wrong:

```typescript
const appwardenApiToken = "aw_..."
```

Correct:

```typescript
// Vercel
const appwardenApiToken = process.env.APPWARDEN_API_TOKEN
// Cloudflare
import { env } from "cloudflare:workers"
const appwardenApiToken = env.APPWARDEN_API_TOKEN
```

The API token is equivalent to a password. Exposing it in code, env files committed to version control, or Wrangler vars risks account compromise and forces an emergency rotation.

### HIGH Not copying the token before closing the creation modal

Wrong:

```text
// Create the token and close the modal without copying
```

Correct:

```text
// Copy the token to a password manager or secret store before closing the modal
```

The token is shown only once. If lost, the only recovery is to delete the old token and create a new one, then update every environment that uses it.

### HIGH Rotating by deleting the working token first

Wrong:

```text
// Delete the token, then create its replacement, then update every environment
```

Correct:

```text
// Create the replacement, update the secret everywhere and deploy, verify the heartbeat,
// then delete the old token
```

An organization can hold up to 10 active tokens, so the old one does not have to go first. Deleting first takes the middleware's only credential offline for the whole of the swap, and the old token stops working at once because deletion clears its cached entry.

### MEDIUM Expecting a token's scopes, domains, or expiry to change after creation

Wrong:

```text
// Edit the existing token to add read:incidents or extend its expiry
```

Correct:

```text
// Create a new token with the scopes, domains and expiry you need, deploy it, delete the old one
```

Scopes, domains and expiry are fixed at creation. There is no edit control, and the dashboard offers delete and create instead.

### MEDIUM Expecting a deleted token to keep working for a fixed grace window

Wrong:

```text
// Delete the old token and assume it keeps working for 5 minutes
```

Correct:

```text
// Deletion clears the middleware service's cache entry for the token, so it normally stops at once
// Only a failed cache clear leaves it working until that entry expires a few minutes later
```

There is no fixed grace period in the token's lifetime. The residual window is the cache TTL, not a property of the token, so a delete-then-deploy swap can take the middleware offline immediately.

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

A `403` with `error.code: "INSUFFICIENT_SCOPE"` means the token does not carry `read:domains` at all, so it can never read any domain. A `403` with `error.code: "DOMAIN_NOT_PERMITTED"` means the token's domain allowlist does not include this domain, and a `403` with `error.code: "DOMAIN_REQUIRED"` means the call named no domain at all. None of them resolves by waiting — only a change in the dashboard or the request does. Only an uncoded `403` is the unverified-domain state that resolves on its own ("Verifying domain ownership... this will only take a few minutes.").

Wrong:

```text
// 403 INSUFFICIENT_SCOPE: wait and retry the request
```

Correct:

```text
// 403 INSUFFICIENT_SCOPE: grant the token the read:domains scope at Settings > Security
// 403 DOMAIN_REQUIRED: name the domain in the request (?fqdn= for /v1/appwarden/config)
// 403 DOMAIN_NOT_PERMITTED: add this domain to the token's allowlist at Settings > Security
```

### HIGH Treating a subscription refusal as a token problem

A `402` with `error.code: "SUBSCRIPTION_REQUIRED"` means the organization's billing is not live. The token is fine. This refusal comes from every `/v1/appwarden/*` route, and while it lasts the deployed middleware stops enforcing lock and unlock.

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

A `503` (the API's store is momentarily unavailable) or a `429` (rate limited) is retried up to three times with exponential backoff before the build fails, so a transient stall does not break a build on its own. Every other refusal needs a config change and is not retried.

## Next Steps

After storing the token, wire it into the middleware: see `appwarden-middleware-get-started`.
