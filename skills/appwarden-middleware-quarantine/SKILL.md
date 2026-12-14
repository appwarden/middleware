---
name: appwarden-middleware-quarantine
description: >
  Quarantine, test, and unlock an Appwarden domain from Discord, Slack, or the dashboard, and validate the behavior end-to-end. Covers the required permissions, the /quarantine lock and unlock commands and their domain picker, the dashboard Test control and /_appwarden/test, incident simulation, /_appwarden/heartbeat, and safe unlock. Load this skill when a user is rehearsing or running a real quarantine flow.
metadata:
  type: lifecycle
  library: "@appwarden/middleware"
  library_version: "3.17.16"
requires: []
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/quarantine-your-domain.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/reference/discord-commands.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/reference/slack-commands.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/roles-and-permissions.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/getting-started/verify-setup.mdx"
  - "appwarden/middleware:src/constants.ts"
---

# Appwarden Middleware — Quarantine, Unlock, and Test a Domain

Use Appwarden to block all user interaction on a domain by serving the lock page. Issue the commands from Discord or Slack, or use the dashboard when chat is unavailable. Test the flow in staging before relying on it during an incident.

## Setup

Before running quarantine commands, confirm:

1. The middleware is deployed and the heartbeat endpoint is clean.
2. The domain is verified in the dashboard at `https://use.appwarden.io/?to=/settings/security` under Settings > Security. Lock and unlock both refuse an unverified domain.
3. The lock page exists and is reachable.
4. The user holds **Manage Domains** in the organization, and has chat-level access to the command (Discord command permissions, or a Slack channel where the Appwarden app is installed).

## Core Patterns

### Commands come in two formats

Every quarantine command exists in a Discord form and a Slack form. They are not interchangeable: a workspace connected through Slack does not answer Discord syntax, and the reverse.

| Action | Discord              | Slack                          |
| ------ | -------------------- | ------------------------------ |
| Lock   | `/quarantine lock`   | `/appwarden-quarantine lock`   |
| Unlock | `/quarantine unlock` | `/appwarden-quarantine unlock` |
| Help   | `/help`              | `/appwarden-help`              |

The two platforms also differ in how the domain is chosen. Discord always answers with a picker. Slack accepts the domain inline and falls back to a picker when it is omitted.

### Check required permissions

Dashboard permissions and chat permissions are two separate gates. Both must pass.

- **Lock, unlock, and test:** **Manage Domains**. There is no **Administer Domains** level — the Domains category stops at Manage.
- **Chat access:** configured separately. In Discord, open Server Settings > Integrations > Appwarden and grant the role per command. By default only Server Administrators can run commands. In Slack, members can run commands in any channel where the app has been added.

### Quarantine a domain

```text
Discord: /quarantine lock
Slack:   /appwarden-quarantine lock
```

Discord takes no `domain` argument: the command answers with a **domain picker**, and you select the domain from the menu that appears. Slack accepts the domain inline, and shows a select menu when it is omitted:

```text
Slack: /appwarden-quarantine lock example.com
```

Appwarden replies with a confirmation message, and the domain is quarantined a few seconds later. Changes may take up to 30 seconds to propagate, so refresh if the lock page does not appear immediately.

Confirm the lock page appears at `https://example.com`.

### Unlock a domain

```text
Discord: /quarantine unlock
Slack:   /appwarden-quarantine unlock
```

Select the domain from the picker (Discord), or name it inline (Slack: `/appwarden-quarantine unlock example.com`), then confirm normal traffic resumes.

### Test a lock without locking the site

Testing is a **dashboard** control, not a chat command.

1. Open `https://use.appwarden.io` and find the domain card.
2. Open the dropdown next to the lock/unlock button and choose **Test**.
3. Confirm the dialog.

Only `https://example.com/_appwarden/test` shows the lock page — the rest of the site keeps serving normally. The test ends on its own after 5 minutes, or choose **Test** again to end it early. No `/quarantine test` command exists.

### Simulate an incident

Incident rehearsal is also a dashboard control.

1. Open the **Incidents** page in the dashboard.
2. Choose the test domain `https://test.appwarden.io`.
3. Click **Run test incident**.

An incident message and thread appear in your Discord or Slack channel within a few moments. No `/incident test` command exists. The `/incident` subcommands are `declare`, `resolve` (run inside the incident thread), and `page`; Slack uses `/appwarden-incident <description>`.

### Use the dashboard instead of Discord

Open `https://use.appwarden.io` to see the domain list. Each domain card carries a lock/unlock button and a dropdown with **Test**, so quarantine stays available when chat is down.

### Verify the heartbeat endpoint

```bash
curl https://example.com/_appwarden/heartbeat
```

A healthy response carries `status: "ok"` and an empty `configErrors` array. The heartbeat answers even while the site is locked.

## Common Mistakes

### CRITICAL Running /quarantine test

Wrong:

```text
Discord: /quarantine test domain:example.com
```

Correct:

```text
Dashboard > domain card > dropdown > Test
Then open https://example.com/_appwarden/test
```

`/quarantine` has exactly two subcommands, `lock` and `unlock`. There is no `test` subcommand on Discord or Slack. The test lock is a dashboard action.

### CRITICAL Passing a domain argument to the Discord command

Wrong:

```text
Discord: /quarantine lock domain:example.com
```

Correct:

```text
Discord: /quarantine lock
Then select example.com from the domain picker
```

The Discord command declares no `domain` option. The domain is chosen from the select menu the command answers with, which also shows each domain's verification and lock state. Slack is the opposite: `/appwarden-quarantine lock example.com` is valid there, and omitting the domain opens the same kind of menu.

### HIGH Running /incident test

Wrong:

```text
Discord: /incident test domain:example.com
```

Correct:

```text
Dashboard > Incidents > test.appwarden.io > Run test incident
```

`/incident` exposes `declare`, `resolve`, and `page` only. Incident simulation runs against the Appwarden test domain from the dashboard, never against your own domain.

### HIGH Forgetting to unlock after a staging test

Wrong:

```text
// Run /quarantine lock, verify, then stop
```

Correct:

```text
// Run /quarantine lock, verify, then /quarantine unlock
```

A real lock stays in place until it is explicitly unlocked, blocking real users. Only the dashboard **Test** control expires on its own, after 5 minutes.

### HIGH Using a permission level that does not exist

Wrong:

```text
// Assign Administer Domains, or use View Domains to run a test
```

Correct:

```text
// Assign Manage Domains
```

The Domains category stops at **Manage**. View is read-only and cannot lock, unlock, or test.

### MEDIUM Testing quarantine only in the browser without checking the heartbeat endpoint

Wrong:

```text
// Only visually check the site
```

Correct:

```bash
curl https://example.com/_appwarden/heartbeat
```

The heartbeat endpoint exposes `configErrors` and confirms the middleware is running. A working lock page with a broken config is still a broken install.

### MEDIUM Locking a domain that is not verified yet

Wrong:

```text
// Issue /quarantine lock right after deploying, before the first heartbeat lands
```

Correct:

```text
// Confirm the Domain Verification card shows a green checkmark, then lock
```

Appwarden refuses lock and unlock on an unverified domain. Verification happens automatically once the middleware sends its first successful heartbeat, typically within minutes of deployment.

## Next Steps

After a successful test, run the full pre-launch verification checklist: see `appwarden-middleware-verify-setup`.

See also: `appwarden-middleware-lock-page` — create the page users see while quarantined.
