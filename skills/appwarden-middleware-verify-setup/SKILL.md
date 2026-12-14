---
name: appwarden-middleware-verify-setup
description: >
  Run pre-launch verification, domain verification, monitor deployment review, incident simulation, and troubleshooting steps for Appwarden middleware on Cloudflare or Vercel. Covers the heartbeat endpoint, dashboard domain verification, the Monitors page and its deployment states, lock/unlock and dashboard Test checks, platform logs, and debug cleanup. Load this skill before taking a domain to production with Appwarden.
metadata:
  type: lifecycle
  library: "@appwarden/middleware"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/getting-started/verify-setup.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/knowledgebase/verifying-your-domain.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/knowledgebase/testing-before-launch.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/quarantine-your-domain.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/monitor-deployments.mdx"
---

# Appwarden Middleware — Verify Setup Before Production

Run this checklist in staging before enabling Appwarden in production. A clean verification confirms the middleware runs on every relevant route, the lock page works, and the API token is correctly scoped.

## Setup

1. Deploy the middleware with `debug: true`.
2. Ensure the Appwarden dashboard shows the domain as verified.
3. Have the Discord bot or Slack app connected with command permissions configured, or know the dashboard URL for manual lock and unlock.

## Core Patterns

### Pre-launch checklist

- [ ] Heartbeat endpoint returns no `configErrors`:

```bash
curl https://example.com/_appwarden/heartbeat
```

- [ ] Dashboard shows the domain as verified:
  - Open `https://use.appwarden.io/?to=/settings/security`.
  - Find the Domain Verification card.
  - Confirm the domain shows a green checkmark rather than an orange pulsing pending indicator.

- [ ] Locking with `/quarantine lock` (Discord) or `/appwarden-quarantine lock` (Slack) serves the lock page at the configured slug.
- [ ] Unlocking restores normal traffic.
- [ ] The dashboard **Test** control serves the lock page at `https://example.com/_appwarden/test` while the rest of the site keeps serving.
- [ ] Incident simulation posts an incident message and thread to your Discord or Slack channel.
- [ ] The **Monitors** page shows the hostname **Healthy**, or **Alerting** while an incident is open — not **Failed** or **Verification Required**.
- [ ] Middleware runs on every relevant HTML route (not just the homepage).
- [ ] Requests under any configured `api.basePaths` return the API lock response while the domain is locked.
- [ ] Platform logs show no Appwarden errors.
- [ ] Switch `debug` to `false` after the checklist is clean.

### Verify a lock and unlock

```text
Discord: /quarantine lock        then select the domain from the picker
Slack:   /appwarden-quarantine lock example.com
```

Confirm the lock page appears, then unlock:

```text
Discord: /quarantine unlock      then select the domain from the picker
Slack:   /appwarden-quarantine unlock example.com
```

Changes may take up to 30 seconds to propagate. Both commands refuse a domain that is not yet verified.

### Verify a lock without taking the site down

Testing is a dashboard control. Open the domain card at `https://use.appwarden.io`, open the dropdown next to the lock/unlock button, and choose **Test**. Only `/_appwarden/test` shows the lock page, and the test expires on its own after 5 minutes.

### Simulate an incident

Open the **Incidents** page in the dashboard, choose the test domain `https://test.appwarden.io`, and click **Run test incident**. A message and thread appear in your Discord or Slack channel within a few moments.

### Review the monitors behind the checks

Appwarden deploys one monitor per hostname in the domain configuration: a Cloudflare Worker that reports changes to that hostname's DNS records and website responses. The **Monitors** page at `https://use.appwarden.io/?to=/monitors` shows one card per deployment, and it is the only place a deployment that never completed becomes visible, because a hostname with no successful deploy is not monitored and no incident can be raised against it.

Each card shows the hostname, the deployed version, a link to the domain configuration file at the commit that last deployed it, the active incidents, and a **Last attempt** timestamp that appears only on failures.

| Status                    | Meaning                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------- |
| **Healthy**               | Deployed, no check failing                                                         |
| **Alerting**              | Deployed, at least one incident active                                             |
| **Deploying**             | A deployment is in progress, including a retry                                     |
| **Failed**                | The deployment did not complete; Appwarden retries it and updates **Last attempt** |
| **Pending deletion**      | The hostname left the configuration; the deletion is queued                        |
| **Deleted**               | The deletion completed and the Worker is gone. Final state, not a failure          |
| **Deletion failed**       | The deletion did not complete; the deletion job retries it                         |
| **Verification Required** | A button, not a badge: the domain is unverified, so the monitor cannot check it    |

**Healthy** and **Alerting** are both deployed states; which one a card shows depends on whether an incident is open against that hostname. Deleting a monitor is a configuration change rather than a dashboard action: remove the hostname, or its `monitors` entries, and merge to the default branch, and the card moves through **Pending deletion** to **Deleted** on its own. Neither state needs anything from you. A **Failed** card that keeps reappearing with a fresher **Last attempt** is a configuration or build problem — start with the pull request that deployed it and its workflow run.

### Inspect platform logs

**Cloudflare:**

```bash
wrangler tail appwarden-production
```

Use the project's own Worker name when verifying a framework adapter rather than the universal middleware. Or in the dashboard: Workers & Pages > `appwarden-production` > Logs.

**Vercel:**

Project dashboard > Functions / Edge Middleware logs.

### Switch debug off after validation

```typescript
debug: false
```

Only disable debug after the heartbeat is clean and all tests pass. Debug logs are the primary signal for config errors during first setup.

### Understand what quarantine covers

Quarantine acts on the route groups you configure:

- HTML requests outside `bypassPaths` are redirected or rewritten to the lock page.
- Requests under `api.basePaths` return the configured API lock response — by default `503` with `{"error":"Service unavailable"}`.
- Requests matching `bypassPaths`, and non-HTML assets such as `_next/static` and images, pass through untouched.

To block API traffic during an incident, add the paths to `api.basePaths`; to keep an endpoint reachable while the site is locked, add it to `bypassPaths`.

## Common Mistakes

### CRITICAL Expecting /quarantine test to exist

Wrong:

```text
Discord: /quarantine test domain:example.com
```

Correct:

```text
Dashboard > domain card > dropdown > Test
Then open https://example.com/_appwarden/test
```

`/quarantine` has two subcommands, `lock` and `unlock`. Testing is a dashboard control, and it only locks the `/_appwarden/test` route.

### CRITICAL Expecting /incident test to exist

Wrong:

```text
Discord: /incident test domain:example.com
```

Correct:

```text
Dashboard > Incidents > test.appwarden.io > Run test incident
```

Incident simulation runs against the Appwarden test domain from the dashboard. `/incident` exposes `declare`, `resolve`, and `page` only.

### MEDIUM Switching debug to false before confirming the heartbeat is clean

Wrong:

```typescript
debug: false
```

Correct:

```typescript
debug: true
// Check /_appwarden/heartbeat for configErrors, then set debug: false
```

Debug logs expose config errors and lock-status checks. Disabling them too early hides problems.

### MEDIUM Not inspecting build and deploy logs for appwarden-link errors

Wrong:

```text
// Deploy and hope the link step worked
```

Correct:

```text
// Review build logs for appwarden-link output
// Verify .appwarden/linked/middleware.json is generated
```

For Cloudflare framework adapters, `appwarden-link` syncs the dashboard configuration and is fail-closed: a refused or unreachable API fails the build rather than shipping without its remote config. If the build was allowed to degrade, the generated config is incomplete by design.

### MEDIUM Not checking the correct platform logs for middleware errors

Wrong:

```text
// Only look at application logs
```

Correct:

```text
// Cloudflare: Workers & Pages > appwarden-production > Logs, or wrangler tail
// Vercel: Project dashboard > Functions/Edge Middleware logs
```

### MEDIUM Assuming the domain is verified without checking the dashboard

Wrong:

```text
// Deploy the middleware and assume the domain is verified
```

Correct:

```text
// Open https://use.appwarden.io/?to=/settings/security
// Wait for the green checkmark
```

Domain verification is automatic only after a successful heartbeat. The dashboard must be checked to confirm the status changed from pending to verified.

### MEDIUM Treating a Deleted monitor as a failed deployment

Wrong:

```text
// The Monitors card says Deleted, so that hostname's deploy failed
```

Correct:

```text
// Deleted is the end of a removal: the hostname left the domain configuration
// A deployment that never completed shows Failed with a Last attempt timestamp
```

**Deleted** is the removal job finishing, not an error, and it needs no action. **Failed** and **Deletion failed** are the states that retry, and **Last attempt** is what tells a monitor that failed once from one that has been failing for hours.

### MEDIUM Assuming non-HTML requests are covered without configuring them

Wrong:

```text
// Expect API routes to be blocked during quarantine without an api block
```

Correct:

```typescript
const api = {
  basePaths: ["/api"],
}
```

Only HTML traffic is redirected by `website`. API paths return the API lock response, and only for the paths listed in `api.basePaths`.

## Next Steps

After verification, the domain is ready for production use. Keep the API token secure and rehearse the quarantine flow regularly.

- For quarantine commands: see `appwarden-middleware-quarantine`.
- For token management: see `appwarden-middleware-api-token`.
