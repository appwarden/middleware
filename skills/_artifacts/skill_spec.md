# @appwarden/middleware — Skill Spec

@appwarden/middleware provides edge middleware for Cloudflare and Vercel that can instantly disable user interaction with a site by routing traffic to a lock page and enforcing CSP. It focuses on safe quarantine flows and configuration for Cloudflare adapters, standalone middleware, and Vercel Edge Middleware. This spec targets version 3.17.16 and incorporates setup notes, bug reports, source-level validation rules, and the official Appwarden integration, onboarding, notification, and incident guides.

## Domains

| Domain                                | Description                                           | Skills                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Middleware integration                | Wiring Appwarden into Cloudflare and Vercel runtimes. | Wire Appwarden into Cloudflare adapters; Standalone Cloudflare middleware with GitHub workflow; Wire Appwarden into Vercel Edge Middleware                                                     |
| Security & policy configuration       | Tokens, CSP, and lock page configuration.             | Manage Appwarden API token in dashboard; Configure nonce-based CSP on Cloudflare; Create and configure Appwarden lock page                                                                     |
| Operations, testing & troubleshooting | Operating, testing, and debugging Appwarden setups.   | Onboard your Appwarden organization; Get started with Appwarden middleware; Quarantine, unlock, and test a domain; Verify setup before production and debug issues; Manage incident lifecycles |
| Notifications & alerting              | Configuring what Appwarden reports and receiving it.  | Set up notification channels; Receive notification webhooks                                                                                                                                    |

## Skill Inventory

| Skill                                                 | Type      | Domain                                | What it covers                                                                                    | Failure modes |
| ----------------------------------------------------- | --------- | ------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------- |
| Onboard your Appwarden organization                   | lifecycle | Operations, testing & troubleshooting | Discord bot, GitHub App, domain configuration repo, terms and trial gates                         | 6             |
| Get started with Appwarden middleware                 | lifecycle | Operations, testing & troubleshooting | Install against a live subscription, minimal config, first heartbeat, domain verification         | 5             |
| Wire Appwarden into Cloudflare adapters               | framework | Middleware integration                | Astro, React Router, TanStack Start, Next.js/OpenNext adapter wiring, appwarden-link              | 10            |
| Standalone Cloudflare middleware with GitHub workflow | framework | Middleware integration                | Standalone Worker, deploy-appwarden.yml template, build and deploy steps, required secrets        | 8             |
| Wire Appwarden into Vercel Edge Middleware            | framework | Middleware integration                | Vercel Edge Middleware, matcher/runtime, Upstash KV and Edge Config, Deployment Protection bypass | 11            |
| Manage Appwarden API token in dashboard               | core      | Security & policy configuration       | Scopes, domain allowlist, expiry, ten-token cap, refusal codes, secret storage                    | 10            |
| Configure nonce-based CSP on Cloudflare               | core      | Security & policy configuration       | Nonce CSP config, domain configuration file, redeploy workflow                                    | 6             |
| Create and configure Appwarden lock page              | core      | Security & policy configuration       | Lock page route, UX, website.lockPageSlug validation                                              | 3             |
| Quarantine, unlock, and test a domain                 | lifecycle | Operations, testing & troubleshooting | Quarantine/test/unlock flows, heartbeat verification, grant bounds, dashboard UI path             | 6             |
| Verify setup before production and debug issues       | lifecycle | Operations, testing & troubleshooting | Pre-launch checklist, domain verification, monitor deployment states, 402 troubleshooting         | 7             |
| Set up notification channels                          | core      | Notifications & alerting              | Channels of both kinds, DNS host verification, event catalogue, delivery history, send limits     | 7             |
| Receive notification webhooks                         | framework | Notifications & alerting              | Signed envelope, signature verification, retries vs redelivery, key rotation                      | 7             |
| Manage incident lifecycles                            | lifecycle | Operations, testing & troubleshooting | Declared and detected incidents, configuration diffs, test incidents, PagerDuty paging            | 7             |

## Failure Mode Inventory

### Onboard your Appwarden organization (6 failure modes)

| #   | Mistake                                                                                   | Priority | Source                                                                                                   | Cross-skill? |
| --- | ----------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | Waiting on a closed dashboard because no owner or admin started the subscription          | HIGH     | organization-onboarding.mdx Before the dashboard opens and billing-and-subscription.mdx Start your trial | —            |
| 2   | Installing the GitHub App directly from GitHub instead of through the Appwarden dashboard | HIGH     | organization-onboarding.mdx Install the GitHub App                                                       | —            |
| 3   | Installing the GitHub App with access to all repositories                                 | HIGH     | organization-onboarding.mdx Step 3: Install the GitHub App                                               | —            |
| 4   | Not configuring Discord command permissions for security staff                            | HIGH     | organization-onboarding.mdx Step 1: Set up Discord integration                                           | —            |
| 5   | Creating the domain configuration repository without using the template                   | MEDIUM   | organization-onboarding.mdx Step 2: Create your domain configuration repository                          | —            |
| 6   | Skipping the repository selection step in the Appwarden dashboard                         | MEDIUM   | organization-onboarding.mdx Step 4: Select your domain configuration repository                          | —            |

### Get started with Appwarden middleware (5 failure modes)

| #   | Mistake                                                           | Priority | Source                                                                                      | Cross-skill? |
| --- | ----------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------- | ------------ |
| 1   | Forgetting to provide APPWARDEN_API_TOKEN as a secret             | CRITICAL | src/schemas/helpers.ts AppwardenApiTokenSchema and README Configuration > appwardenApiToken | —            |
| 2   | Setting APPWARDEN_API_TOKEN as a Wrangler var instead of a secret | HIGH     | README Configuration > appwardenApiToken                                                    | —            |
| 3   | Passing appwardenApiHostname to getAppwardenConfiguration         | HIGH     | src/schemas/helpers.ts AppwardenApiHostnameSchema                                           | —            |
| 4   | Assuming setup is broken when the site stops honouring quarantine | HIGH     | billing-and-subscription.mdx What requires a subscription                                   | —            |
| 5   | Leaving debug disabled during initial setup                       | MEDIUM   | src/schemas/use-appwarden.ts BooleanSchema default false                                    | —            |

### Wire Appwarden into Cloudflare adapters (10 failure modes)

| #   | Mistake                                                                         | Priority | Source                                                                                                              | Cross-skill?                      |
| --- | ------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | Forgetting the appwarden-link prebuild step for framework adapters              | CRITICAL | cloudflare-middleware-integration.mdx Shared setup for framework adapters                                           | —                                 |
| 2   | Lifecycle scripts disabled in npm or pnpm                                       | HIGH     | npm/pnpm ignore-scripts behavior and cloudflare-middleware-integration.mdx prebuild guidance                        | —                                 |
| 3   | Committing .appwarden/linked/ to source control                                 | MEDIUM   | cloudflare-middleware-integration.mdx Shared setup for framework adapters                                           | —                                 |
| 4   | Using nonce-based CSP on the Next.js Cloudflare adapter                         | HIGH     | README Feature Compatibility and src/schemas/nextjs-cloudflare.ts NextJsCloudflareCSPInputSchema                    | configure-nonce-csp-on-cloudflare |
| 5   | Placing Next.js middleware.ts at the project root when the app uses src/ layout | HIGH     | cloudflare-middleware-integration.mdx Next.js on Cloudflare Workers                                                 | —                                 |
| 6   | Using middleware.ts instead of proxy.ts for Next.js 16+                         | HIGH     | cloudflare-middleware-integration.mdx Next.js on Cloudflare Workers > Create Next.js middleware                     | —                                 |
| 7   | Forgetting the v8_middleware flag in React Router config                        | HIGH     | cloudflare-middleware-integration.mdx React Router on Cloudflare Workers > Enable middleware in React Router config | —                                 |
| 8   | Serving the lock page without the configured CSP headers                        | MEDIUM   | examples/bug-reports-nextjs-cloudflare.md and examples/bug-reports-vercel.md                                        | —                                 |
| 9   | Using an invalid path pattern                                                   | HIGH     | src/utils/route-matching.ts and src/schemas/middleware-options.ts PathPatternSchema                                 | —                                 |
| 10  | Using multidomainConfig in a framework adapter                                  | MEDIUM   | src/schemas/use-appwarden.ts UseAppwardenInputSchema                                                                | —                                 |

### Standalone Cloudflare middleware with GitHub workflow (8 failure modes)

| #   | Mistake                                                                                              | Priority | Source                                                                               | Cross-skill? |
| --- | ---------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ | ------------ |
| 1   | Forgetting the build step before deploying                                                           | CRITICAL | TEMPLATE--deploy-appwarden.yml build step                                            | —            |
| 2   | Setting CLOUDFLARE_ACCOUNT_ID as a secret instead of a repository variable                           | MEDIUM   | TEMPLATE--deploy-appwarden.yml env section                                           | —            |
| 3   | Using the wrong packageManager in the deploy step                                                    | MEDIUM   | TEMPLATE--deploy-appwarden.yml deploy step                                           | —            |
| 4   | Deploying from the wrong workingDirectory                                                            | CRITICAL | TEMPLATE--deploy-appwarden.yml deploy step                                           | —            |
| 5   | Missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID                                                | CRITICAL | TEMPLATE--deploy-appwarden.yml env section and cloudflare-middleware-integration.mdx | —            |
| 6   | Passing APPWARDEN_API_TOKEN to the build step but not uploading it to the Worker via wrangler-action | HIGH     | TEMPLATE--deploy-appwarden.yml deploy step                                           | —            |
| 7   | Expecting CSP changes to apply without redeploying the workflow                                      | MEDIUM   | TEMPLATE--deploy-appwarden.yml triggers and cloudflare-middleware-integration.mdx    | —            |
| 8   | Forgetting to provide at least one of website, api, or multidomainConfig                             | CRITICAL | src/schemas/use-appwarden.ts and src/schemas/middleware-options.ts                   | —            |

### Wire Appwarden into Vercel Edge Middleware (11 failure modes)

| #   | Mistake                                                                                                  | Priority | Source                                                                                                                             | Cross-skill?                      |
| --- | -------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | Using Edge Config without providing vercelApiToken                                                       | CRITICAL | src/schemas/vercel.ts AppwardenConfigSchema, README Configuration > cacheUrl/vercelApiToken, and vercel-middleware-integration.mdx | —                                 |
| 2   | Using an unrecognized cacheUrl format or wrong env var name                                              | HIGH     | src/schemas/vercel.ts AppwardenConfigSchema and vercel-middleware-integration.mdx Configure a cache provider                       | —                                 |
| 3   | Using Upstash KV but not assigning KV_URL correctly                                                      | MEDIUM   | vercel-middleware-integration.mdx Configure a cache provider > Upstash KV                                                          | —                                 |
| 4   | Using Edge Config without a Vercel API token that can manage Edge Config                                 | HIGH     | vercel-middleware-integration.mdx Configure a cache provider > Vercel Edge Config                                                  | —                                 |
| 5   | Configuring Appwarden to read quarantine status through api.vercel.com instead of edge-config.vercel.com | HIGH     | https://vercel.com/docs/edge-config/using-edge-config Understanding Edge Config endpoints                                          | —                                 |
| 6   | Losing the Edge Config read access token and not creating a new one                                      | MEDIUM   | https://vercel.com/docs/edge-config/using-edge-config Creating a read access token                                                 | —                                 |
| 7   | Including {{nonce}} in CSP directives for Vercel                                                         | HIGH     | src/schemas/vercel.ts VercelCSPSchema, README Feature Compatibility, and vercel-middleware-integration.mdx                         | configure-nonce-csp-on-cloudflare |
| 8   | Matching static assets and API routes in the middleware matcher                                          | MEDIUM   | vercel-middleware-integration.mdx Installation > Add Appwarden to your Vercel project                                              | —                                 |
| 9   | Relying on the module-level memory cache for multi-tenant Vercel deployments                             | MEDIUM   | examples/bug-reports-vercel.md finding 2 and src/runners/appwarden-on-vercel.ts                                                    | —                                 |
| 10  | Enabling Vercel Deployment Protection without a bypass secret for automated verification                 | MEDIUM   | https://upstash.com/docs/workflow/troubleshooting/vercel Preview Deployment Protection                                             | —                                 |
| 11  | Providing an invalid bypassPaths or api.basePaths pattern                                                | MEDIUM   | src/schemas/middleware-options.ts PathPatternSchema and src/utils/route-matching.ts                                                | —                                 |

### Manage Appwarden API token in dashboard (10 failure modes)

| #   | Mistake                                                                 | Priority | Source                                                                                 | Cross-skill? |
| --- | ----------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------- | ------------ |
| 1   | Creating the API token from the wrong URL or Discord                    | HIGH     | intent-log.md Turn 17 and api-token-management.mdx                                     | —            |
| 2   | Storing the API token in plaintext in repo or Wrangler vars             | CRITICAL | README Configuration > appwardenApiToken and api-token-management.mdx                  | —            |
| 3   | Not copying the token before closing the creation modal                 | HIGH     | api-token-management.mdx Create an API token                                           | —            |
| 4   | Expecting a deleted token to keep working for a fixed grace window      | MEDIUM   | api-token-management.mdx Token expiry and Delete an API token                          | —            |
| 5   | Rotating by deleting the working token first                            | HIGH     | api-token-management.mdx Overview and Token expiry                                     | —            |
| 6   | Expecting a token's scopes, domains, or expiry to change after creation | MEDIUM   | api-token-management.mdx Create an API token                                           | —            |
| 7   | Reading a refused token as needing a check rather than a rotation       | HIGH     | api-token-management.mdx Token expiry                                                  | —            |
| 8   | Reading a scope or domain refusal as wait a few minutes                 | HIGH     | api-token-management.mdx Error codes                                                   | —            |
| 9   | Treating a subscription refusal as a token problem                      | HIGH     | api-token-management.mdx and billing-and-subscription.mdx What requires a subscription | —            |
| 10  | Expecting a build to continue after a refusal                           | MEDIUM   | appwarden-link and api-token-management.mdx Error codes                                | —            |

### Configure nonce-based CSP on Cloudflare (6 failure modes)

| #   | Mistake                                                                       | Priority | Source                                                                                                             | Cross-skill?                                                                        |
| --- | ----------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1   | Using {{nonce}} on a platform that does not support HTML rewriting            | CRITICAL | README Feature Compatibility and src/schemas/vercel.ts VercelCSPSchema                                             | wire-appwarden-into-vercel-edge-middleware, wire-appwarden-into-cloudflare-adapters |
| 2   | Trying to configure nonce-based CSP on Vercel                                 | CRITICAL | managing-content-security-policy.mdx Warning and README Feature Compatibility                                      | wire-appwarden-into-vercel-edge-middleware                                          |
| 3   | Starting CSP in enforced mode before validating directives                    | MEDIUM   | README Configuration > website.cspMode/cspDirectives and managing-content-security-policy.mdx Enablement           | —                                                                                   |
| 4   | Passing CSP_DIRECTIVES as a malformed JSON string                             | MEDIUM   | src/schemas/use-content-security-policy.ts CSPDirectivesSchema                                                     | —                                                                                   |
| 5   | Editing CSP only in middleware code without updating the domain configuration | MEDIUM   | managing-content-security-policy.mdx Enablement and cloudflare-middleware-integration.mdx Configuration management | —                                                                                   |
| 6   | Not redeploying the universal middleware after merging CSP changes            | MEDIUM   | managing-content-security-policy.mdx Deployment                                                                    | —                                                                                   |

### Create and configure Appwarden lock page (3 failure modes)

| #   | Mistake                                                             | Priority | Source                                         | Cross-skill? |
| --- | ------------------------------------------------------------------- | -------- | ---------------------------------------------- | ------------ |
| 1   | Configuring a website.lockPageSlug that does not exist as a route   | HIGH     | README Configuration > website.lockPageSlug    | —            |
| 2   | Using incident-specific or alarming messaging on the lock page      | MEDIUM   | intent-log.md Turn 17                          | —            |
| 3   | Providing an absolute URL or protocol-relative website.lockPageSlug | MEDIUM   | src/schemas/helpers.ts ValidLockPageSlugSchema | —            |

### Quarantine, unlock, and test a domain (6 failure modes)

| #   | Mistake                                                                        | Priority | Source                                                                                                | Cross-skill? |
| --- | ------------------------------------------------------------------------------ | -------- | ----------------------------------------------------------------------------------------------------- | ------------ |
| 1   | Testing quarantine only in the browser without checking the heartbeat endpoint | MEDIUM   | src/constants.ts APPWARDEN_HEARTBEAT_ROUTE                                                            | —            |
| 2   | Forgetting to unlock after a staging test                                      | HIGH     | README Core Features                                                                                  | —            |
| 3   | Running quarantine commands without the required dashboard permissions         | HIGH     | roles-and-permissions.mdx Discord Command Permissions                                                 | —            |
| 4   | Handing out a role the incident responder cannot grant                         | MEDIUM   | roles-and-permissions.mdx Grants you cannot hand out                                                  | —            |
| 5   | Using /quarantine test but not checking /_appwarden/test                       | MEDIUM   | vercel-middleware-integration.mdx Finishing up and cloudflare-middleware-integration.mdx Finishing up | —            |
| 6   | Not knowing the dashboard URL for lock/unlock when Discord is unavailable      | MEDIUM   | user-provided dashboard path and quarantine-unlock-and-test-domain gap                                | —            |

### Verify setup before production and debug issues (7 failure modes)

| #   | Mistake                                                                                           | Priority | Source                                                                                                             | Cross-skill? |
| --- | ------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ | ------------ |
| 1   | Switching debug to false before confirming the heartbeat is clean                                 | MEDIUM   | README Configuration > debug                                                                                       | —            |
| 2   | Not inspecting build and deploy logs for appwarden-link errors                                    | MEDIUM   | README Cloudflare framework adapters and cloudflare-middleware-integration.mdx Shared setup for framework adapters | —            |
| 3   | Not checking the correct platform logs for middleware errors                                      | MEDIUM   | cloudflare-middleware-integration.mdx Finishing up and vercel-middleware-integration.mdx Finishing up              | —            |
| 4   | Assuming non-HTML requests are quarantined like HTML requests                                     | MEDIUM   | src/runners/appwarden-on-vercel.ts and src/adapters/nextjs-cloudflare.ts isHTMLRequest checks                      | —            |
| 5   | Reading a failed monitor deployment as a transient blip, or waiting for one that will not recover | MEDIUM   | monitor-deployments.mdx What happens when a deployment fails                                                       | —            |
| 6   | Debugging lock and unlock behaviour while the subscription is not live                            | MEDIUM   | billing-and-subscription.mdx What requires a subscription                                                          | —            |
| 7   | Assuming the domain is verified without checking the dashboard                                    | MEDIUM   | verify-setup.mdx Verify your domain ownership                                                                      | —            |

### Set up notification channels (7 failure modes)

| #   | Mistake                                                                       | Priority | Source                                                                                           | Cross-skill? |
| --- | ----------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------ | ------------ |
| 1   | Putting a credential in the webhook destination URL                           | CRITICAL | notifications.mdx Create a webhook channel and notification-webhooks.mdx The URL is not a secret | —            |
| 2   | Treating a subdomain as verified because its parent is                        | HIGH     | notifications.mdx Verify the host you send to                                                    | —            |
| 3   | Deleting a channel to stop mail temporarily                                   | HIGH     | notifications.mdx Edit, disable, and delete a channel                                            | —            |
| 4   | Assuming a security notice was delivered because the action succeeded         | HIGH     | notifications.mdx Security notices                                                               | —            |
| 5   | Expecting an email channel to reach an address that is not a confirmed member | MEDIUM   | notifications.mdx Create an email channel                                                        | —            |
| 6   | Reading a skipped email delivery as a channel failure                         | MEDIUM   | notifications.mdx Review the delivery history                                                    | —            |
| 7   | Expecting a plan upgrade, or a third channel, to raise the send limits        | MEDIUM   | notifications.mdx Overview and Send limits                                                       | —            |

### Receive notification webhooks (7 failure modes)

| #   | Mistake                                           | Priority | Source                                                                                 | Cross-skill? |
| --- | ------------------------------------------------- | -------- | -------------------------------------------------------------------------------------- | ------------ |
| 1   | Parsing the body before verifying the signature   | CRITICAL | notification-webhooks.mdx Verify the signature                                         | —            |
| 2   | Deciding already-seen from the event id           | CRITICAL | notification-webhooks.mdx Retries, and the difference between a retry and a redelivery | —            |
| 3   | Answering 2xx before accepting the delivery       | HIGH     | notification-webhooks.mdx Respond to a delivery                                        | —            |
| 4   | Verifying only v1 and ignoring k0                 | HIGH     | notification-webhooks.mdx Rotate the signing secret                                    | —            |
| 5   | Rotating in routine mode against a leaked secret  | HIGH     | notification-webhooks.mdx Rotate the signing secret                                    | —            |
| 6   | Treating a 3xx from the endpoint as a success     | MEDIUM   | notification-webhooks.mdx Respond to a delivery                                        | —            |
| 7   | Assuming removing the DNS record stops deliveries | MEDIUM   | notifications.mdx Verify the host you send to                                          | —            |

### Manage incident lifecycles (7 failure modes)

| #   | Mistake                                                                   | Priority | Source                                               | Cross-skill? |
| --- | ------------------------------------------------------------------------- | -------- | ---------------------------------------------------- | ------------ |
| 1   | Declaring a second incident while one is still open                       | HIGH     | incident-management.mdx Declare a declared incident  | —            |
| 2   | Reading the configuration diff backwards                                  | HIGH     | incident-management.mdx Configuration diffs          | —            |
| 3   | Editing a domain configuration file without merging to the default branch | HIGH     | incident-management.mdx Resolve a detected incident  | —            |
| 4   | Treating a manual resolve as the fix for a detected incident              | HIGH     | incident-management.mdx Resolve a detected incident  | —            |
| 5   | Expecting the chat thread to disappear after resolution                   | MEDIUM   | incident-management.mdx Declare a declared incident  | —            |
| 6   | Running a test incident with no deployed monitor                          | MEDIUM   | incident-management.mdx Test incident functionality  | —            |
| 7   | Treating a PagerDuty page as an incident record                           | MEDIUM   | incident-management.mdx Page your team via PagerDuty | —            |

## Tensions

| Tension                                         | Skills                                                                           | Agent implication                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fast setup vs production-safe configuration     | get-started-with-appwarden-middleware ↔ verify-setup-before-production-and-debug | Agents may stop at minimal wiring examples and skip critical production checks unless explicitly guided.                                                                                       |
| Debug visibility vs log noise                   | get-started-with-appwarden-middleware ↔ verify-setup-before-production-and-debug | Agents may leave debug: true in production or disable it before validating the heartbeat, both of which cause operational problems.                                                            |
| Adapter convenience vs platform capability gaps | wire-appwarden-into-cloudflare-adapters ↔ configure-nonce-csp-on-cloudflare      | Agents may copy nonce-based CSP config from one Cloudflare adapter to another, silently breaking CSP on Next.js/OpenNext.                                                                      |
| Onboarding and installation ordering            | onboard-your-appwarden-organization ↔ get-started-with-appwarden-middleware      | Agents may try to fully verify and deploy middleware before completing onboarding or starting the trial, leaving the setup blocked at the API-token step or silently not enforcing quarantine. |
| Broad subscription vs alert fatigue             | set-up-notification-channels ↔ receive-notification-webhooks                     | Agents may copy the webhook default set onto an email channel, or subscribe a webhook to everything, and bury the events the team actually has to act on.                                      |

## Cross-References

| From                                       | To                                       | Reason                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| onboard-your-appwarden-organization        | get-started-with-appwarden-middleware    | Onboarding must be completed before middleware installation can be finished, because a valid API token is only available after onboarding.           |
| get-started-with-appwarden-middleware      | onboard-your-appwarden-organization      | Middleware can be installed before or during onboarding, but the agent must complete onboarding to obtain the API token and finish the installation. |
| get-started-with-appwarden-middleware      | configure-nonce-csp-on-cloudflare        | After initial wiring, developers should harden CSP before going live.                                                                                |
| get-started-with-appwarden-middleware      | create-and-configure-lock-page           | A working lock page is required for safe quarantine flows.                                                                                           |
| get-started-with-appwarden-middleware      | verify-setup-before-production-and-debug | Initial setup should be followed by heartbeat verification and debug cleanup.                                                                        |
| wire-appwarden-into-cloudflare-adapters    | configure-nonce-csp-on-cloudflare        | CSP behavior differs between Cloudflare adapters; the correct adapter must be matched to the CSP mode.                                               |
| wire-appwarden-into-vercel-edge-middleware | configure-nonce-csp-on-cloudflare        | Vercel cannot use nonce-based CSP, so agents need the correct headers-only guidance.                                                                 |
| wire-appwarden-into-vercel-edge-middleware | wire-appwarden-into-cloudflare-adapters  | Sharing integration patterns across Cloudflare and Vercel helps avoid duplicated mistakes.                                                           |
| quarantine-unlock-and-test-domain          | verify-setup-before-production-and-debug | End-to-end quarantine tests should be preceded by the pre-launch verification checklist.                                                             |
| quarantine-unlock-and-test-domain          | onboard-your-appwarden-organization      | Discord command permissions configured during onboarding determine who can run quarantine commands.                                                  |
| verify-setup-before-production-and-debug   | manage-appwarden-api-token               | Production verification must include confirming the API token is stored as a secret, not a plain var.                                                |
| set-up-notification-channels               | receive-notification-webhooks            | A webhook channel is only useful once its endpoint verifies the signature and answers with the right status.                                         |
| receive-notification-webhooks              | set-up-notification-channels             | The receiver's host must be verified and its channel created before a single delivery can arrive.                                                    |
| manage-incident-lifecycles                 | set-up-notification-channels             | Incident events reach a channel only when the channel subscribes to them; the chat thread is separate from a notification channel.                   |
| manage-incident-lifecycles                 | quarantine-unlock-and-test-domain        | A detected change that looks malicious should be quarantined while it is being resolved.                                                             |
| manage-incident-lifecycles                 | verify-setup-before-production-and-debug | A test incident needs a deployed monitor, and the Monitors page is where a missing or failed one is visible.                                         |

## Subsystems & Reference Candidates

| Skill                                            | Subsystems                                                                     | Reference candidates                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| onboard-your-appwarden-organization              | Discord bot, Appwarden GitHub App, domain configuration template               | Onboarding checklist and permission matrix                     |
| wire-appwarden-into-cloudflare-adapters          | Astro, React Router, TanStack Start, Next.js/OpenNext adapters; appwarden-link | Adapter-specific middleware patterns and CSP capability matrix |
| standalone-cloudflare-middleware-github-workflow | Standalone Cloudflare worker, deploy-appwarden-middleware.yml                  | Wrangler secret/environment alignment, workflow triggers       |
| wire-appwarden-into-vercel-edge-middleware       | Vercel edge-config, Upstash Redis cache providers; matcher/runtime             | Cache provider selection & configuration                       |
| configure-nonce-csp-on-cloudflare                | Domain configuration file                                                      | CSP directive and nonce patterns, platform capability matrix   |
| set-up-notification-channels                     | Webhook and email channels, DNS TXT host verification, delivery history        | Channel and event catalogue checklist, send-limit table        |
| receive-notification-webhooks                    | Signed envelope, HMAC signature slots (v1/k0), retry ladder, rotation modes    | Receiver skeleton, signature-verification snippets             |
| manage-incident-lifecycles                       | Declared and detected incidents, configuration diff, PagerDuty paging          | Incident lifecycle checklist, diff-reading guide               |

## Remaining Gaps

| Skill                                            | Question                                                                                                                                  | Status   |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| configure-nonce-csp-on-cloudflare                | Enumerate common CSP violation patterns and recommended fixes from production incidents beyond the generic report-only/enforced guidance. | open     |
| standalone-cloudflare-middleware-github-workflow | Capture the exact contents of the TEMPLATE--deploy-appwarden.yml workflow file and any environment-specific variations.                   | resolved |
| quarantine-unlock-and-test-domain                | Document the exact dashboard UI paths for quarantine lock/unlock/test when Discord is not available.                                      | resolved |
| wire-appwarden-into-vercel-edge-middleware       | Add real-world Upstash KV and Edge Config setup gotchas and error messages from Vercel dashboard logs.                                    | resolved |
| set-up-notification-channels                     | Describe what an agent can do when Settings > Notifications reads Not yet available, beyond asking Appwarden support to enable it.        | open     |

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

| Library                | Integration points                           | Composition skill needed?                            |
| ---------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Cloudflare adapters    | Astro, Next.js, React Router, TanStack Start | no — covered by framework skills above               |
| Vercel Edge Middleware | Cache providers (edge-config, Upstash Redis) | maybe — could become a separate cache-provider skill |
| Appwarden core config  | Organization/domain configuration repos      | no — managed by `appwarden` CLI and config repos     |
