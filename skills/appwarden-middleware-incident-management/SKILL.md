---
name: appwarden-middleware-incident-management
description: >
  Work the Appwarden incident lifecycle: declare a planned or suspected incident, resolve it, read the configuration diff a detected incident carries, run a rehearsal on the test domain, and page on-call with PagerDuty. Load this skill when a user asks how to open, resolve, or rehearse an incident, or when a detected incident needs its mismatch traced and fixed.
metadata:
  type: lifecycle
  library: "@appwarden/middleware"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/incident-management.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/integrations/pagerduty-integration.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/notifications.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/roles-and-permissions.mdx"
---

# Appwarden Middleware — Manage Incident Lifecycles

An incident is any situation that needs the team's attention, assessment, and possibly a quarantine. Appwarden has two kinds:

- A **declared incident** is opened by your team from the dashboard, for a planned change, a code bug, a maintenance window, or anything Appwarden cannot detect.
- A **detected incident** is opened by Appwarden when the deployed infrastructure or response headers stop matching the domain configuration.

Both create an incident message and thread in the organization's Discord or Slack channel, and both can optionally page on-call through PagerDuty. To route them anywhere else, see `appwarden-middleware-notification-channels`.

## Setup

1. Open the **Incidents** page: `https://use.appwarden.io/?to=/incidents`.
2. Confirm the actor holds `write:incidents`.
3. Make sure at least one monitor is deployed if the team wants to rehearse; a test incident needs one.

## Core Patterns

### Declare an incident

1. Open the **Incidents** page and click **Declare incident**.
2. Describe the situation. Appwarden opens the incident, writes the message and thread in the chat channel, and pages PagerDuty if the integration is configured.

**Only one declared incident can be active at a time.** Resolve the open one before declaring another.

### Resolve a declared incident

1. Open the **Incidents** page.
2. Click **Resolve incident** on the active declared incident card.

The thread stays in the chat channel for historical reference, and another incident can be declared immediately.

### Read a detected incident

A detected incident carries a **configuration diff** between the expected value in the domain configuration and the value detected on the deployed infrastructure, plus a link to the domain configuration file and line that hold the expectation.

```text
Detected on July 30, 2024 9:05 PM UTC

- Expected Value
+ Detected Value

  Array [
    Object {
      "name": "appwarden.party",
      "type": "TXT",
      "content": Array [
        Object {
-         "content": "v=spf1 include:_spf.google.com ~all",
+         "content": "include:_spf.google.com ~all",
        },
      ],
    },
  ]
```

Lines prefixed with `-` are the expected value; lines prefixed with `+` are what was detected. The diff is regenerated whenever either side changes without a match, so an incident that keeps updating is telling you the drift moved, not that Appwarden forgot it.

### Resolve a detected incident

A detected incident resolves when expected and detected match again, so the fix is one of two changes:

1. Find the source of the mismatch. Was a security policy modified or removed? Was a critical DNS record changed? Was the change made by a team member or a trusted third party?
2. If the change looks malicious or harmful, consider quarantining the domain first — see `appwarden-middleware-quarantine`.
3. Synchronize the two sides: update the domain configuration if the new value is the intended one, or restore the deployed infrastructure if the configuration is right.
4. If you changed a configuration file, merge it to the configuration repository's default branch. It normally takes 2-3 minutes for Appwarden to reflect it.

When the detected diff is resolved, Appwarden marks the incident resolved automatically. The thread stays visible for historical reference.

### Rehearse with a test incident

1. Open the **Incidents** page and click **Run test incident**.
2. Appwarden fires an incident against `test.appwarden.io`, detects a missing `content-security-policy` header, creates the message and thread, and resolves it after a couple of minutes.

This exercises the whole lifecycle — detection, chat message, resolution — without touching your domains. It needs at least one deployed monitor.

### Page on-call

With the PagerDuty integration configured, page from chat:

```text
# Discord
/incident page

# Slack
/appwarden-incident <description>
```

In Discord, `/incident page` triggers a PagerDuty alert directly. In Slack, `/appwarden-incident <description>` declares an incident, and the declared incident also pages when PagerDuty is configured. Paging needs the PagerDuty integration: **Settings > Integrations** holds the service name, the Events API V2 integration key, and an API key created without the read-only option.

## Common Mistakes

### HIGH Declaring a second incident while one is still open

Wrong:

```text
// Declare incident while an active declared incident is on the page
```

Correct:

```text
// Resolve the active declared incident first, then declare the new one
```

Only one declared incident can be active at a time. Detected incidents are separate and are opened by Appwarden, not by this control.

### HIGH Reading the configuration diff backwards

Wrong:

```text
// "The configuration expects the missing v=spf1 prefix"
```

Correct:

```text
// "-" is the expected value from the domain configuration
// "+" is the detected value on the deployed infrastructure
```

Reversing the two sends the fix to the wrong file: the operator either weakens the configuration or edits the infrastructure that was already correct.

### HIGH Editing a domain configuration file without merging to the default branch

Wrong:

```text
// Commit the corrected .appwarden/domains/example-com.yml to a feature branch and stop
```

Correct:

```text
// Merge the change to the configuration repository's default branch
// Appwarden reflects it in about 2-3 minutes
```

Appwarden reads the default branch. A change sitting on a feature branch changes nothing, and the incident stays open with the same diff.

### HIGH Treating a manual resolve as the fix for a detected incident

Wrong:

```text
// Resolve the detected incident and leave the drift in place
```

Correct:

```text
// Sync expected and detected: that is what resolves it
// A manual resolve leaves the mismatch, so the next check detects it again
```

A detected incident exists because the two sides disagree. The resolution signal is a passing check, so the fix is the change, not the status.

### MEDIUM Expecting the chat thread to disappear after resolution

Wrong:

```text
// Wait for the incident thread to be deleted from Discord or Slack
```

Correct:

```text
// The thread stays for historical reference; a resolved card is the current state
```

Threads are the incident's history. The dashboard card, not the thread's absence, is what says an incident is closed.

### MEDIUM Running a test incident with no deployed monitor

Wrong:

```text
// Run test incident straight after setting up the organization
```

Correct:

```text
// Merge a domain configuration so at least one monitor deploys, then run the test
```

The rehearsal needs a deployed monitor. With none, there is nothing to run the test against, and the failure looks like a broken test rather than a missing prerequisite.

### MEDIUM Treating a PagerDuty page as an incident record

Wrong:

```text
// /incident page counts as declaring the incident, so nothing else is needed
```

Correct:

```text
// /incident page pages on-call directly and opens no incident
// Declare the incident when you want the record, the diff and the chat thread
```

A page is a notification. The incident record, its thread and its resolution state come from declaring it in the dashboard.

## Next Steps

To route incidents to a webhook or email, see `appwarden-middleware-notification-channels`. To lock a domain while an incident is being resolved, see `appwarden-middleware-quarantine`. To confirm a monitor is deployed and healthy, see `appwarden-middleware-verify-setup`.
