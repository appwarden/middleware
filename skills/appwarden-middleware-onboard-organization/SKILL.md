---
name: appwarden-middleware-onboard-organization
description: >
  Onboard an organization to Appwarden: accept the terms and start the trial, sign in via Discord, connect Discord or Slack, configure command permissions, create a domain configuration repository from the template, install the Appwarden GitHub App with least privilege, and select the repository in the dashboard. Load this skill when a user is setting up Appwarden for the first time; middleware can be installed before or during onboarding, but onboarding must be completed to finish installation because the API token is created in the dashboard.
metadata:
  type: lifecycle
  library: "@appwarden/middleware"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/getting-started/organization-onboarding.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/roles-and-permissions.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/billing-and-subscription.mdx"
---

# Appwarden Middleware — Onboard Your Organization

Connect a chat platform (Discord or Slack), your GitHub organization, and a domain configuration repository to Appwarden. You can install `@appwarden/middleware` before or during this onboarding flow, but you must complete onboarding before you can create a valid API token in the dashboard and finish the installation.

## Setup

A new organization meets two gates before any of the steps below. Both appear on first sign-in and neither can be skipped.

1. **Accept the Terms of Service.** The page links the Terms of Service and Privacy Policy. Tick the agreement checkbox and click **Continue**; Appwarden returns you to whatever you were opening. It asks again only when those documents change.
2. **Start the trial.** Appwarden is a paid subscription with a 14-day free trial, and the rest of the dashboard stays closed until an owner or admin starts it. Other members see **Waiting for an admin** until then.

Then complete the four onboarding steps:

3. Sign in to the Appwarden dashboard at `https://use.appwarden.io` with your Discord account.
4. Connect Discord or Slack as the chat integration.
5. Create the domain configuration repository from the Appwarden template.
6. Install the Appwarden GitHub App with least privilege, then select the repository in the dashboard.

## Core Patterns

### Step 1: Connect Discord or Slack

Pick one platform. Both receive incident alerts and accept quarantine commands; the command syntax differs.

Add the bot from your organization's **Settings → Integrations** in the Appwarden dashboard, not from the Discord or Slack app directory.

### Discord

After adding the bot, run the setup command in the channel where you want Appwarden notifications. The dashboard displays a unique setup code during onboarding:

```text
/settings setup code:ABC123DEF
```

This links the Discord server to your Appwarden organization.

The setup command can also be re-run later to move Appwarden to a different channel.

#### Configure Discord command permissions for non-administrators

By default only Server Administrators can use Appwarden commands. To let a security team run `/quarantine` commands:

1. In Discord, open Server Settings > Integrations > Appwarden.
2. For each Appwarden command, add the `@security` role (or equivalent) under "Roles and Members".

```text
/quarantine lock
/quarantine unlock
```

Neither command takes a domain argument — each answers with a domain picker. Only these two subcommands exist.

### Slack

After adding the Appwarden app, run the setup command in the channel where you want Appwarden notifications. The setup code comes from the dashboard:

```text
/appwarden-setup ABC123DEF
```

This sets the current channel as the default Appwarden channel for your organization.

Slack permissions work differently: by default only workspace owners and admins can install apps, and after installation any member can run commands in a channel where the app has been added. Manage installation and channel access from your Slack workspace settings.

Either way, dashboard roles and permissions decide what a member can actually do. See `appwarden-middleware-quarantine` for the permission each command requires.

### Step 2: Create the domain configuration repository from the template

Create the repository using the Appwarden template URL. The template ships with the required Appwarden folder structure, a CLI for generating domain configuration files, and a GitHub Actions workflow for deploying the middleware to Cloudflare.

```text
https://github.com/new?template_name=domain-configuration-template-repository&template_owner=appwarden&name=appwarden-domain-configuration&description=Repository%20for%20managing%20Appwarden%20domain%20configurations&visibility=private
```

Keep the repository private and grant access only to the team that manages domain configuration.

### Step 3: Install the Appwarden GitHub App with least privilege

The installation flow must be started from the Appwarden dashboard. Installing directly from GitHub creates an installation the dashboard cannot associate with your organization.

1. Go to the GitHub App installation URL provided in the dashboard.
2. Choose **Only select repositories** and select **only** the domain configuration repository you just created.
3. Do not grant access to all repositories.

### Step 4: Select the repository in the Appwarden dashboard

Return to `https://use.appwarden.io`. In the onboarding flow, select the domain configuration repository from the list of repositories the GitHub App can reach. The dashboard is not fully functional until this step is completed.

## Common Mistakes

### CRITICAL Skipping the terms and trial gates and expecting an open dashboard

Wrong:

```text
// Sign in, then look for the domain list or the API token settings
```

Correct:

```text
// Sign in, accept the terms, click through to start the 14-day trial, then continue onboarding
```

The dashboard stays closed until both gates are passed. Only an owner or admin can start the trial; other members see **Waiting for an admin** and cannot reach the token settings at all.

### HIGH Installing the GitHub App directly from GitHub instead of through the Appwarden dashboard

Wrong:

```text
// Browse to the Appwarden GitHub App in the GitHub Marketplace and install it directly
```

Correct:

```text
// Use the GitHub App installation URL provided in the Appwarden dashboard onboarding flow
```

The dashboard link is the only way to associate the GitHub App installation with your Appwarden organization. Installing directly from GitHub creates an orphaned installation that the dashboard cannot use to sync domain configuration.

### HIGH Installing the GitHub App with access to all repositories

Wrong:

```text
GitHub App installation > "All repositories"
```

Correct:

```text
GitHub App installation > "Only select repositories" > select my-org/appwarden-domains
```

Appwarden only needs to read and write the domain configuration repository. Granting access to all repositories violates least privilege and increases blast radius if the integration is compromised.

### HIGH Not configuring Discord command permissions for security staff

Wrong:

```text
// Only Server Administrators can run /quarantine
```

Correct:

```text
Discord Server Settings > Integrations > Appwarden > /quarantine > add @security role
```

If the incident-response team does not have Administrator privileges, they cannot lock or unlock domains until the command permissions are explicitly granted.

### HIGH Running the Slack setup with Discord syntax

Wrong:

```text
// In Slack
/settings setup code:ABC123DEF
```

Correct:

```text
// In Slack
/appwarden-setup ABC123DEF
```

`/settings setup` is the Discord command and does not exist in Slack. Slack uses a top-level `/appwarden-setup` slash command and takes the code as a plain argument.

### MEDIUM Creating the domain configuration repository without using the template

Wrong:

```text
// Create a blank repository and manually add .appwarden/ folders
```

Correct:

```text
// Use the Appwarden template URL to create the repository
```

The template provides the required folder structure, the middleware deploy workflow, and CLI helpers. Starting from scratch requires re-creating these files manually and is error-prone.

### MEDIUM Skipping the repository selection step in the Appwarden dashboard

Wrong:

```text
// Install the GitHub App and assume onboarding is complete
```

Correct:

```text
// Return to https://use.appwarden.io and select the repository from the list
```

The Appwarden dashboard does not know which repository to sync until it is explicitly selected. Skipping this step leaves the organization in a partially onboarded state.

## Next Steps

Onboarding can be completed before, during, or after installing `@appwarden/middleware`. To finish the installation, create an API token at `https://use.appwarden.io/?to=/settings/security` once onboarding is complete.

See also: `appwarden-middleware-get-started` — install and configure middleware.
See also: `appwarden-middleware-api-token` — create and manage API tokens.
