# @appwarden/middleware — Skill Spec

@appwarden/middleware provides edge middleware for Cloudflare and Vercel that can instantly disable user interaction with a site by routing traffic to a lock page and enforcing CSP. It focuses on safe quarantine flows and configuration for Cloudflare adapters, standalone middleware, and Vercel Routing Middleware. This spec targets version 3.17.16 and incorporates setup notes, bug reports, source-level validation rules, and the official Appwarden integration and onboarding guides.

## Domains

| Domain                                | Description                                           | Skills                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Middleware integration                | Wiring Appwarden into Cloudflare and Vercel runtimes. | Get started with Appwarden middleware; Wire Appwarden into Cloudflare adapters; Standalone Cloudflare middleware with GitHub workflow; Wire Appwarden into Vercel Routing Middleware           |
| Security & policy configuration       | Tokens, CSP, and lock page configuration.             | Manage Appwarden API token in dashboard; Configure nonce-based CSP on Cloudflare; Create and configure Appwarden lock page                                                                     |
| Operations, testing & troubleshooting | Operating, testing, and debugging Appwarden setups.   | Onboard your Appwarden organization; Get started with Appwarden middleware; Quarantine, unlock, and test a domain; Verify setup before production and debug issues; Manage incident lifecycles |
| Notifications & alerting              | What Appwarden reports and how it is delivered.       | Set up notification channels; Receive notification webhooks                                                                                                                                    |

## Skill Inventory

| Skill                                                 | Type      | Domain                                | What it covers                                                                                                                                            | Failure modes |
| ----------------------------------------------------- | --------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Onboard your Appwarden organization                   | lifecycle | Operations, testing & troubleshooting | Terms and trial gates, Discord or Slack setup, GitHub App, domain configuration repo, dashboard onboarding                                                | 7             |
| Get started with Appwarden middleware                 | lifecycle | Operations, testing & troubleshooting | Install concurrently with onboarding, minimal config, first heartbeat, domain verification                                                                | 4             |
| Wire Appwarden into Cloudflare adapters               | framework | Middleware integration                | Astro, React Router, TanStack Start, Next.js/OpenNext adapter wiring, appwarden-link, cloudflare:workers env access                                       | 13            |
| Standalone Cloudflare middleware with GitHub workflow | framework | Middleware integration                | Standalone Worker, deploy-appwarden-middleware.yml template, build and deploy steps, required secrets                                                     | 10            |
| Wire Appwarden into Vercel Routing Middleware         | framework | Middleware integration                | Vercel Routing Middleware, matcher/runtime, Upstash KV and Edge Config cache provider selection, Edge Config endpoint/reads, Deployment Protection bypass | 12            |
| Manage Appwarden API token in dashboard               | core      | Security & policy configuration       | Scoped token creation (scopes/domains/expiry), create-first rotation, deletion, refusal codes (Settings > Security)                                       | 9             |
| Configure nonce-based CSP on Cloudflare               | core      | Security & policy configuration       | Nonce CSP config in services.middleware options, automatic nonce injection, redeploy workflow                                                             | 7             |
| Create and configure Appwarden lock page              | core      | Security & policy configuration       | Lock page route, UX, website.lockPageSlug validation                                                                                                      | 3             |
| Quarantine, unlock, and test a domain                 | lifecycle | Operations, testing & troubleshooting | Lock/unlock commands and domain picker, dashboard Test control, incident simulation, heartbeat verification, permissions                                  | 7             |
| Verify setup before production and debug issues       | lifecycle | Operations, testing & troubleshooting | Pre-launch checklist, domain verification, Monitors page deployment states, lock/test/incident checks, debug cleanup                                      | 8             |
| Set up notification channels                          | core      | Notifications & alerting              | Channels of both kinds, DNS host verification, event catalogue, delivery history, security notices, send limits and retention                             | 7             |
| Receive notification webhooks                         | framework | Notifications & alerting              | Signed envelope, signature verification, response codes, retries vs redelivery, key rotation                                                              | 7             |
| Manage incident lifecycles                            | lifecycle | Operations, testing & troubleshooting | Declared and detected incidents, configuration diffs, test incidents, PagerDuty paging                                                                    | 7             |

## Failure Mode Inventory

### Onboard your Appwarden organization (7 failure modes)

| #   | Mistake                                                                     | Priority | Source                                          | Cross-skill? |
| --- | --------------------------------------------------------------------------- | -------- | ----------------------------------------------- | ------------ |
| 1   | Skipping the terms and trial gates and expecting an open dashboard          | CRITICAL | organization-onboarding.mdx                     | —            |
| 2   | Installing the GitHub App directly from GitHub instead of through dashboard | HIGH     | organization-onboarding.mdx                     | —            |
| 3   | Installing the GitHub App with access to all repositories                   | HIGH     | organization-onboarding.mdx                     | —            |
| 4   | Not configuring Discord command permissions for security staff              | HIGH     | organization-onboarding.mdx                     | —            |
| 5   | Running the Slack setup with Discord syntax                                 | HIGH     | organization-onboarding.mdx, slack-commands.mdx | —            |
| 6   | Creating the domain configuration repository without using the template     | MEDIUM   | organization-onboarding.mdx                     | —            |
| 7   | Skipping the repository selection step in the Appwarden dashboard           | MEDIUM   | organization-onboarding.mdx                     | —            |

### Get started with Appwarden middleware (4 failure modes)

| #   | Mistake                                                           | Priority | Source                         | Cross-skill? |
| --- | ----------------------------------------------------------------- | -------- | ------------------------------ | ------------ |
| 1   | Forgetting to provide APPWARDEN_API_TOKEN as a secret             | CRITICAL | src/schemas/helpers.ts, README | —            |
| 2   | Setting APPWARDEN_API_TOKEN as a Wrangler var instead of a secret | HIGH     | README                         | —            |
| 3   | Leaving debug disabled during initial setup                       | MEDIUM   | src/schemas/use-appwarden.ts   | —            |
| 4   | Hardcoding appwardenApiHostname instead of leaving it unset       | MEDIUM   | src/schemas/helpers.ts, README | —            |

### Wire Appwarden into Cloudflare adapters (13 failure modes)

| #   | Mistake                                                                         | Priority | Source                                                                     | Cross-skill?                      |
| --- | ------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------- | --------------------------------- |
| 1   | Forgetting the appwarden-link prebuild step for framework adapters              | CRITICAL | cloudflare-middleware-integration.mdx                                      | —                                 |
| 2   | Lifecycle scripts disabled in npm or pnpm                                       | HIGH     | npm/pnpm ignore-scripts behavior and cloudflare-middleware-integration.mdx | —                                 |
| 3   | Reading bindings from the framework context instead of cloudflare:workers       | HIGH     | src/adapters/, README                                                      | —                                 |
| 4   | Omitting the React Router catch-all route                                       | HIGH     | cloudflare-middleware-integration.mdx                                      | —                                 |
| 5   | Placing React Router middleware anywhere but the root route                     | HIGH     | cloudflare-middleware-integration.mdx                                      | —                                 |
| 6   | Committing .appwarden/linked/ to source control                                 | MEDIUM   | cloudflare-middleware-integration.mdx                                      | —                                 |
| 7   | Using nonce-based CSP on the Next.js Cloudflare adapter                         | HIGH     | README, src/schemas/nextjs-cloudflare.ts                                   | configure-nonce-csp-on-cloudflare |
| 8   | Placing Next.js middleware.ts at the project root when the app uses src/ layout | HIGH     | Next.js middleware resolution                                              | —                                 |
| 9   | Using middleware.ts instead of proxy.ts for Next.js 16+                         | HIGH     | cloudflare-middleware-integration.mdx                                      | —                                 |
| 10  | Forgetting the v8_middleware flag in React Router config                        | HIGH     | cloudflare-middleware-integration.mdx                                      | —                                 |
| 11  | Serving the lock page without the configured CSP headers                        | MEDIUM   | src/adapters/nextjs-cloudflare.ts, src/runners/appwarden-on-vercel.ts      | —                                 |
| 12  | Using an invalid path pattern                                                   | HIGH     | src/utils/route-matching.ts                                                | —                                 |
| 13  | Using multidomainConfig in a framework adapter                                  | MEDIUM   | src/schemas/use-appwarden.ts                                               | —                                 |

### Standalone Cloudflare middleware with GitHub workflow (10 failure modes)

| #   | Mistake                                                                                              | Priority | Source                                                                                                      | Cross-skill? |
| --- | ---------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | Naming the workflow file something other than deploy-appwarden-middleware.yml                        | CRITICAL | cloudflare-middleware-integration.mdx                                                                       | —            |
| 2   | Forgetting the build step before deploying                                                           | CRITICAL | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 3   | Setting CLOUDFLARE_ACCOUNT_ID as a secret instead of a repository variable                           | MEDIUM   | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 4   | Using the wrong packageManager in the deploy step                                                    | MEDIUM   | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 5   | Installing dependencies with lifecycle scripts enabled                                               | MEDIUM   | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 6   | Deploying from the wrong workingDirectory                                                            | CRITICAL | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 7   | Missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID                                                | CRITICAL | TEMPLATE--deploy-appwarden.yml, cloudflare-middleware-integration.mdx                                       | —            |
| 8   | Passing APPWARDEN_API_TOKEN to the build step but not uploading it to the Worker via wrangler-action | HIGH     | TEMPLATE--deploy-appwarden.yml                                                                              | —            |
| 9   | Expecting CSP changes to apply without redeploying the workflow                                      | MEDIUM   | TEMPLATE--deploy-appwarden.yml, cloudflare-middleware-integration.mdx, managing-content-security-policy.mdx | —            |
| 10  | Configuring no route at all (no website, api, or multidomainConfig)                                  | CRITICAL | src/schemas/use-appwarden.ts, src/schemas/middleware-options.ts                                             | —            |

### Wire Appwarden into Vercel Routing Middleware (12 failure modes)

| #   | Mistake                                                                                                  | Priority | Source                                                           | Cross-skill?                      |
| --- | -------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------- | --------------------------------- |
| 1   | Using Edge Config without providing vercelApiToken                                                       | CRITICAL | src/schemas/vercel.ts, README, vercel-middleware-integration.mdx | —                                 |
| 2   | Omitting website, api, and multidomainConfig so no route is protected                                    | CRITICAL | src/schemas/use-appwarden.ts, README                             | —                                 |
| 3   | Using an unrecognized cacheUrl format or wrong env var name                                              | HIGH     | src/schemas/vercel.ts, vercel-middleware-integration.mdx         | —                                 |
| 4   | Using Upstash KV but not assigning KV_URL correctly                                                      | MEDIUM   | vercel-middleware-integration.mdx                                | —                                 |
| 5   | Using Edge Config without a Vercel API token that can manage Edge Config                                 | HIGH     | vercel-middleware-integration.mdx                                | —                                 |
| 6   | Configuring Appwarden to read quarantine status through api.vercel.com instead of edge-config.vercel.com | HIGH     | https://vercel.com/docs/edge-config/using-edge-config            | —                                 |
| 7   | Losing the Edge Config read access token and not creating a new one                                      | MEDIUM   | https://vercel.com/docs/edge-config/using-edge-config            | —                                 |
| 8   | Including {{nonce}} in CSP directives for Vercel                                                         | HIGH     | src/schemas/vercel.ts, README, vercel-middleware-integration.mdx | configure-nonce-csp-on-cloudflare |
| 9   | Matching static assets and API routes in the middleware matcher                                          | MEDIUM   | vercel-middleware-integration.mdx                                | —                                 |
| 10  | Relying on the module-level memory cache for multi-tenant Vercel deployments                             | MEDIUM   | src/runners/appwarden-on-vercel.ts                               | —                                 |
| 11  | Enabling Vercel Deployment Protection without a bypass secret for automated verification                 | MEDIUM   | https://upstash.com/docs/workflow/troubleshooting/vercel         | —                                 |
| 12  | Providing an invalid bypassPaths or api.basePaths pattern                                                | MEDIUM   | src/schemas/middleware-options.ts, src/utils/route-matching.ts   | —                                 |

### Manage Appwarden API token in dashboard (9 failure modes)

| #   | Mistake                                                         | Priority | Source                                  | Cross-skill? |
| --- | --------------------------------------------------------------- | -------- | --------------------------------------- | ------------ |
| 1   | Deleting the old token before the replacement is deployed       | HIGH     | api-token-management.mdx                | —            |
| 2   | Storing the API token in plaintext in repo or Wrangler vars     | CRITICAL | README, api-token-management.mdx        | —            |
| 3   | Creating the API token from the wrong URL or Discord            | HIGH     | api-token-management.mdx                | —            |
| 4   | Not copying the token before closing the creation modal         | HIGH     | api-token-management.mdx                | —            |
| 5   | Assuming a token can be re-scoped after creation                | MEDIUM   | api-token-management.mdx                | —            |
| 6   | Reading TOKEN_EXPIRED as a token to check rather than to rotate | HIGH     | api-token-management.mdx, shared/effect | —            |
| 7   | Reading a scope or domain refusal as "wait a few minutes"       | HIGH     | api-token-management.mdx, shared/effect | —            |
| 8   | Treating SUBSCRIPTION_REQUIRED as a token problem               | HIGH     | api-token-management.mdx, shared/effect | —            |
| 9   | Expecting the build to continue after a refusal                 | MEDIUM   | README, scripts/appwarden-link.cjs      | —            |

### Configure nonce-based CSP on Cloudflare (7 failure modes)

| #   | Mistake                                                                       | Priority | Source                                                                               | Cross-skill?                                                                        |
| --- | ----------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1   | Putting csp-mode at the root of the domain configuration file                 | CRITICAL | managing-content-security-policy.mdx, domain-configuration-management.mdx            | —                                                                                   |
| 2   | Hand-writing nonce attributes in the app markup                               | CRITICAL | src/middlewares/use-content-security-policy.ts, managing-content-security-policy.mdx | —                                                                                   |
| 3   | Using {{nonce}} on a platform that does not support HTML rewriting            | CRITICAL | README, src/schemas/vercel.ts                                                        | wire-appwarden-into-vercel-edge-middleware, wire-appwarden-into-cloudflare-adapters |
| 4   | Starting CSP in enforced mode before validating directives                    | MEDIUM   | README, managing-content-security-policy.mdx                                         | —                                                                                   |
| 5   | Passing CSP_DIRECTIVES as a malformed JSON string                             | MEDIUM   | src/schemas/use-content-security-policy.ts                                           | —                                                                                   |
| 6   | Editing CSP only in middleware code without updating the domain configuration | MEDIUM   | managing-content-security-policy.mdx, cloudflare-middleware-integration.mdx          | —                                                                                   |
| 7   | Not redeploying the universal middleware after merging CSP changes            | MEDIUM   | managing-content-security-policy.mdx, cloudflare-middleware-integration.mdx          | —                                                                                   |

### Create and configure Appwarden lock page (3 failure modes)

| #   | Mistake                                                             | Priority | Source                             | Cross-skill? |
| --- | ------------------------------------------------------------------- | -------- | ---------------------------------- | ------------ |
| 1   | Configuring a website.lockPageSlug that does not exist as a route   | HIGH     | README, quarantine-your-domain.mdx | —            |
| 2   | Using incident-specific or alarming messaging on the lock page      | MEDIUM   | quarantine-your-domain.mdx         | —            |
| 3   | Providing an absolute URL or protocol-relative website.lockPageSlug | MEDIUM   | src/schemas/helpers.ts             | —            |

### Quarantine, unlock, and test a domain (7 failure modes)

| #   | Mistake                                                               | Priority | Source                                                | Cross-skill? |
| --- | --------------------------------------------------------------------- | -------- | ----------------------------------------------------- | ------------ |
| 1   | Running /quarantine test                                              | CRITICAL | discord-commands.mdx, slack-commands.mdx              | —            |
| 2   | Passing a domain argument to the Discord command                      | CRITICAL | discord-commands.mdx, quarantine-your-domain.mdx      | —            |
| 3   | Running /incident test                                                | CRITICAL | discord-commands.mdx, verify-setup.mdx                | —            |
| 4   | Forgetting to unlock after a staging test                             | HIGH     | quarantine-your-domain.mdx                            | —            |
| 5   | Using a permission level that does not exist                          | HIGH     | roles-and-permissions.mdx                             | —            |
| 6   | Testing quarantine only in the browser without checking the heartbeat | MEDIUM   | src/constants.ts, verify-setup.mdx                    | —            |
| 7   | Locking a domain that is not verified yet                             | MEDIUM   | quarantine-your-domain.mdx, verifying-your-domain.mdx | —            |

### Verify setup before production and debug issues (8 failure modes)

| #   | Mistake                                                           | Priority | Source                                                                   | Cross-skill? |
| --- | ----------------------------------------------------------------- | -------- | ------------------------------------------------------------------------ | ------------ |
| 1   | Expecting /quarantine test to exist                               | CRITICAL | verify-setup.mdx, discord-commands.mdx                                   | —            |
| 2   | Expecting /incident test to exist                                 | CRITICAL | verify-setup.mdx, incident-management.mdx                                | —            |
| 3   | Switching debug to false before confirming the heartbeat is clean | MEDIUM   | README                                                                   | —            |
| 4   | Not inspecting build and deploy logs for appwarden-link errors    | MEDIUM   | README, cloudflare-middleware-integration.mdx                            | —            |
| 5   | Not checking the correct platform logs for middleware errors      | MEDIUM   | cloudflare-middleware-integration.mdx, vercel-middleware-integration.mdx | —            |
| 6   | Assuming the domain is verified without checking the dashboard    | MEDIUM   | verify-setup.mdx                                                         | —            |
| 7   | Treating a Deleted monitor as a failed deployment                 | MEDIUM   | monitor-deployments.mdx                                                  | —            |
| 8   | Assuming non-HTML requests are covered without configuring them   | MEDIUM   | src/schemas/middleware-options.ts, domain-configuration-management.mdx   | —            |

### Set up notification channels (7 failure modes)

| #   | Mistake                                                                       | Priority | Source                                       | Cross-skill? |
| --- | ----------------------------------------------------------------------------- | -------- | -------------------------------------------- | ------------ |
| 1   | Putting a credential in the webhook destination URL                           | CRITICAL | notifications.mdx, notification-webhooks.mdx | —            |
| 2   | Treating a subdomain as verified because its parent is                        | HIGH     | notifications.mdx                            | —            |
| 3   | Deleting a channel to stop mail temporarily                                   | HIGH     | notifications.mdx                            | —            |
| 4   | Assuming a security notice was delivered because the action succeeded         | HIGH     | notifications.mdx                            | —            |
| 5   | Expecting an email channel to reach an address that is not a confirmed member | MEDIUM   | notifications.mdx                            | —            |
| 6   | Reading a skipped email delivery as a channel failure                         | MEDIUM   | notifications.mdx                            | —            |
| 7   | Expecting a plan upgrade, or a third channel, to raise the send limits        | MEDIUM   | notifications.mdx                            | —            |

### Receive notification webhooks (7 failure modes)

| #   | Mistake                                           | Priority | Source                    | Cross-skill? |
| --- | ------------------------------------------------- | -------- | ------------------------- | ------------ |
| 1   | Parsing the body before verifying the signature   | CRITICAL | notification-webhooks.mdx | —            |
| 2   | Deciding already-seen from the event id           | CRITICAL | notification-webhooks.mdx | —            |
| 3   | Answering 2xx before accepting the delivery       | HIGH     | notification-webhooks.mdx | —            |
| 4   | Verifying only v1 and ignoring k0                 | HIGH     | notification-webhooks.mdx | —            |
| 5   | Rotating in routine mode against a leaked secret  | HIGH     | notification-webhooks.mdx | —            |
| 6   | Treating a 3xx from the endpoint as a success     | MEDIUM   | notification-webhooks.mdx | —            |
| 7   | Assuming removing the DNS record stops deliveries | MEDIUM   | notifications.mdx         | —            |

### Manage incident lifecycles (7 failure modes)

| #   | Mistake                                                                   | Priority | Source                  | Cross-skill?                             |
| --- | ------------------------------------------------------------------------- | -------- | ----------------------- | ---------------------------------------- |
| 1   | Declaring a second incident while one is still open                       | HIGH     | incident-management.mdx | —                                        |
| 2   | Reading the configuration diff backwards                                  | HIGH     | incident-management.mdx | —                                        |
| 3   | Editing a domain configuration file without merging to the default branch | HIGH     | incident-management.mdx | —                                        |
| 4   | Treating a manual resolve as the fix for a detected incident              | HIGH     | incident-management.mdx | —                                        |
| 5   | Expecting the chat thread to disappear after resolution                   | MEDIUM   | incident-management.mdx | —                                        |
| 6   | Running a test incident with no deployed monitor                          | MEDIUM   | incident-management.mdx | verify-setup-before-production-and-debug |
| 7   | Treating a PagerDuty page as an incident record                           | MEDIUM   | incident-management.mdx | —                                        |

## Tensions

| Tension                                         | Skills                                                                           | Agent implication                                                                                                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fast setup vs production safety                 | get-started-with-appwarden-middleware ↔ verify-setup-before-production-and-debug | Agents may stop at minimal examples and skip hardening steps                                                                                                                        |
| Debug visibility vs log noise                   | get-started-with-appwarden-middleware ↔ verify-setup-before-production-and-debug | Agents may leave debug: true in production or disable it before validating the heartbeat                                                                                            |
| Adapter convenience vs platform capability gaps | wire-appwarden-into-cloudflare-adapters ↔ configure-nonce-csp-on-cloudflare      | Agents may copy nonce-based CSP config across Cloudflare adapters, silently breaking CSP on Next.js/OpenNext                                                                        |
| Onboarding and installation ordering            | onboard-your-appwarden-organization ↔ get-started-with-appwarden-middleware      | Middleware can be installed before or during onboarding, but onboarding must be completed to finish installation because a valid API token is required                              |
| Broad subscription vs alert fatigue             | set-up-notification-channels ↔ receive-notification-webhooks                     | A webhook channel starts on the chattier events and an email channel only on the ones that need attention, so copying one default set onto the other buries what a team must act on |

## Cross-References

| From                                       | To                                       | Reason                                                                                                                                              |
| ------------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| onboard-your-appwarden-organization        | get-started-with-appwarden-middleware    | Onboarding must be completed before middleware installation can be finished, because a valid API token is only available after onboarding           |
| get-started-with-appwarden-middleware      | onboard-your-appwarden-organization      | Middleware can be installed before or during onboarding, but the agent must complete onboarding to obtain the API token and finish the installation |
| get-started-with-appwarden-middleware      | configure-nonce-csp-on-cloudflare        | Quickstart flows should point to CSP hardening                                                                                                      |
| get-started-with-appwarden-middleware      | create-and-configure-lock-page           | Quickstart flows should ensure a correct lock page                                                                                                  |
| get-started-with-appwarden-middleware      | verify-setup-before-production-and-debug | Initial setup should be followed by heartbeat verification and debug cleanup                                                                        |
| wire-appwarden-into-cloudflare-adapters    | configure-nonce-csp-on-cloudflare        | CSP behavior differs between Cloudflare adapters; the correct adapter must be matched to the CSP mode                                               |
| wire-appwarden-into-vercel-edge-middleware | configure-nonce-csp-on-cloudflare        | Vercel cannot use nonce-based CSP, so agents need the correct headers-only guidance                                                                 |
| wire-appwarden-into-vercel-edge-middleware | wire-appwarden-into-cloudflare-adapters  | Sharing integration patterns across Cloudflare and Vercel helps avoid duplicated mistakes                                                           |
| quarantine-unlock-and-test-domain          | verify-setup-before-production-and-debug | End-to-end quarantine tests should be preceded by the pre-launch verification checklist                                                             |
| quarantine-unlock-and-test-domain          | onboard-your-appwarden-organization      | Discord command permissions configured during onboarding determine who can run quarantine commands                                                  |
| verify-setup-before-production-and-debug   | manage-appwarden-api-token               | Production verification must include confirming the API token is stored as a secret, not a plain var                                                |
| set-up-notification-channels               | receive-notification-webhooks            | A webhook channel is only useful once its endpoint verifies the signature and answers with the right status                                         |
| receive-notification-webhooks              | set-up-notification-channels             | The receiver's host must be verified and its channel created before a single delivery can arrive                                                    |
| manage-incident-lifecycles                 | set-up-notification-channels             | Incident events reach a channel only when the channel subscribes to them; the chat thread is separate from a notification channel                   |
| manage-incident-lifecycles                 | quarantine-unlock-and-test-domain        | A detected change that looks malicious should be quarantined while it is being resolved                                                             |
| manage-incident-lifecycles                 | verify-setup-before-production-and-debug | A test incident needs a deployed monitor, and the Monitors page is where a missing or failed one is visible                                         |

## Subsystems & Reference Candidates

| Skill                                            | Subsystems                                                                     | Reference candidates                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| onboard-your-appwarden-organization              | Discord bot, Appwarden GitHub App, domain configuration template               | Onboarding checklist and permission matrix                     |
| wire-appwarden-into-cloudflare-adapters          | Astro, React Router, TanStack Start, Next.js/OpenNext adapters; appwarden-link | Adapter-specific middleware patterns and CSP capability matrix |
| standalone-cloudflare-middleware-github-workflow | Standalone Cloudflare worker, deploy-appwarden-middleware.yml                  | Wrangler secret/environment alignment, workflow triggers       |
| wire-appwarden-into-vercel-edge-middleware       | Vercel edge-config, Upstash Redis cache providers; matcher/runtime             | Cache provider selection & configuration                       |
| configure-nonce-csp-on-cloudflare                | Domain configuration file                                                      | CSP directive and nonce patterns, platform capability matrix   |
| set-up-notification-channels                     | Channels, host verification, event subscriptions, delivery history             | Event catalogue and send-limit matrix                          |
| receive-notification-webhooks                    | Signed envelope, signature slots, retry ladder, rotation modes                 | Receiver checklist and verification snippet                    |

## Remaining Gaps

| Skill                                            | Question                                                                                                                                  | Status   |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| set-up-notification-channels                     | Describe what an agent can do when Settings > Notifications reads Not yet available, beyond asking Appwarden support to enable it.        | open     |
| configure-nonce-csp-on-cloudflare                | Enumerate common CSP violation patterns and recommended fixes from production incidents beyond the generic report-only/enforced guidance. | open     |
| standalone-cloudflare-middleware-github-workflow | Capture the exact contents of the TEMPLATE--deploy-appwarden.yml workflow file and any environment-specific variations.                   | resolved |
| quarantine-unlock-and-test-domain                | Document the exact dashboard UI paths for quarantine lock/unlock/test when Discord is not available.                                      | resolved |
| wire-appwarden-into-vercel-edge-middleware       | Add real-world Upstash KV and Edge Config setup gotchas and error messages from Vercel dashboard logs.                                    | resolved |

## Recommended Skill File Structure

Flat layout under `skills/`:

- **Core skills:**
  - `appwarden-middleware-api-token/SKILL.md`
  - `appwarden-middleware-csp/SKILL.md`
  - `appwarden-middleware-lock-page/SKILL.md`
  - `appwarden-middleware-notification-channels/SKILL.md`
- **Framework skills:**
  - `appwarden-middleware-cloudflare-adapters/SKILL.md` (+ references for Astro, React Router, TanStack Start, Next.js Cloudflare)
  - `appwarden-middleware-cloudflare-workflow/SKILL.md`
  - `appwarden-middleware-vercel-edge/SKILL.md` (+ references for Edge Config and Upstash KV)
  - `appwarden-middleware-notification-webhooks/SKILL.md`
- **Lifecycle skills:**
  - `appwarden-middleware-onboard-organization/SKILL.md`
  - `appwarden-middleware-get-started/SKILL.md`
  - `appwarden-middleware-quarantine/SKILL.md`
  - `appwarden-middleware-verify-setup/SKILL.md`
  - `appwarden-middleware-incident-management/SKILL.md`
- **Composition skills:** None yet; may be added later for specific ecosystem pairings.
- **Reference files:**
  - `appwarden-middleware-cloudflare-adapters/references/astro.md`
  - `appwarden-middleware-cloudflare-adapters/references/react-router.md`
  - `appwarden-middleware-cloudflare-adapters/references/tanstack-start.md`
  - `appwarden-middleware-cloudflare-adapters/references/nextjs-cloudflare.md`
  - `appwarden-middleware-vercel-edge/references/vercel-edge-config.md`
  - `appwarden-middleware-vercel-edge/references/upstash-kv.md`

## Composition Opportunities

| Library                   | Integration points                           | Composition skill needed?                            |
| ------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Cloudflare adapters       | Astro, Next.js, React Router, TanStack Start | no — covered by framework skills above               |
| Vercel Routing Middleware | Cache providers (edge-config, Upstash Redis) | maybe — could become a separate cache-provider skill |
| Appwarden core config     | Organization/domain configuration repos      | no — managed by `appwarden` CLI and config repos     |
