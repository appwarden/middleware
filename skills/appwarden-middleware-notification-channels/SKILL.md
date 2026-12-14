---
name: appwarden-middleware-notification-channels
description: >
  Create and run Appwarden notification channels at Settings > Notifications: a webhook channel that posts to an HTTPS endpoint on a host you verify with a DNS TXT record, or an email channel that mails up to five organization members. Covers the event catalogue, send tests, the delivery history and its statuses, the send limits, retention, and the security notices owners always receive. Load this skill when a user wants Appwarden to tell them about incidents, domain and configuration changes, unreachable middleware, billing changes, or account changes.
metadata:
  type: core
  library: "@appwarden/middleware"
  library_version: "3.17.16"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/notifications.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/integrations/notification-webhooks.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/roles-and-permissions.mdx"
---

# Appwarden Middleware — Set Up Notification Channels

A notification channel sends Appwarden events to a place a team watches. Incidents, domain changes, configuration sync failures, middleware reachability and account changes can reach a channel as they happen.

There are two kinds of channel and an organization can run **two in any mix**:

- A **webhook channel** posts a signed JSON request to an HTTPS endpoint you own.
- An **email channel** mails members of your organization.

Everything about them lives at **Settings > Notifications** (`https://use.appwarden.io/?to=/settings/notifications`), in three tabs: **Channels**, **Deliveries**, and **Security**.

## Setup

1. Open the Appwarden dashboard at `https://use.appwarden.io/?to=/settings/notifications`.
2. If the page reads **Not yet available**, notifications are not switched on for this organization yet. Only Appwarden support can enable them; there is no self-serve switch.
3. Confirm the person acting holds the permission the step needs (see below).
4. On the **Channels** tab, click **Create channel** and choose **Webhook** or **Email**.
5. Confirm the channel's events, then create it.

| Action                                                                                                                        | Permission                   |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| View channels, events and delivery history                                                                                    | **View Notifications**       |
| Rename a channel, change its events, send a test, rotate a routine key                                                        | **Manage Notifications**     |
| Create a channel, change a destination or recipient set, enable or disable a channel, delete it, rotate a key in an emergency | **Administer Notifications** |
| Choose email recipients (the member list)                                                                                     | **View Users**               |

An API token can hold **View Notifications** and **Manage Notifications**. Creating a channel, changing where it sends, enabling it and deleting it are owner-level acts, so they need a signed-in session.

## Core Patterns

### Create a webhook channel

1. On the **Channels** tab, click **Create channel** and choose **Webhook**.
2. Enter a **Name** — it appears in the delivery history.
3. Choose the **Host** and **Path**. The host must already be verified by this organization, and each endpoint carries one channel.
4. Check the **Events** the channel starts with and change any you do not want.
5. Create the channel. If the host had no signing key, Appwarden returns one **now and only now** — copy it into the receiver before closing the dialog.

Only `https` destinations are accepted. The path and query are stored configuration, visible to anyone who can read notifications, so do not put a credential there.

### Verify the host before a webhook can use it

Appwarden only posts to a host this organization has proven it controls, and the proof must be published at the **exact hostname** it posts to.

1. In the channel dialog, click **Add and verify a host**.
2. Enter the hostname the receiver answers on, such as `hooks.example.com`.
3. Publish the record Appwarden shows at your DNS provider:

   | Field     | Value                                       |
   | --------- | ------------------------------------------- |
   | **Name**  | your hostname, such as `hooks.example.com`  |
   | **Type**  | `TXT`                                       |
   | **Value** | `appwarden-domain-verification=<challenge>` |
   | **TTL**   | advisory; your DNS provider may use its own |

4. Click **Check now**.

Appwarden also checks automatically about every five minutes for up to 24 hours, in batches, so a single automatic check can take longer. **Check now** is the immediate answer.

Four rules decide whether a hostname can be a destination at all:

- **A verified parent does not cover its subdomains.** A verified `example.com` does not make `hooks.example.com` a destination; each hostname needs its own record.
- **Shared hosting suffixes are refused** — `github.io`, `vercel.app`, `web.app`, `s3.amazonaws.com` and the like are shared by many customers, so they cannot prove control.
- **Appwarden's own hostnames are refused.** They prove nothing about you.
- **Verification is checked at verification time, not at every delivery.** Appwarden resolves the host before posting, but deleting the DNS record later does not by itself stop deliveries. Delete the channel when you stop using a host.

### Create an email channel

1. On the **Channels** tab, choose **Email** and enter a **Name**.
2. Choose **Recipients**: up to five members of this organization. A channel needs at least one to be created.
3. Check the **Events** the channel starts with, then create it.

Recipients are memberships, not typed addresses. Appwarden reads each member's own account address at send time, so an address that is not a member cannot be added, a member who changes their address is mailed at the new one, an unconfirmed address is left out until it is confirmed, and a member who leaves the organization stops being a recipient.

Mail comes from `notifications@appwarden.io` and replies go to `support@appwarden.io`. Each event sends one mail addressed so recipients do not see one another, written in the organization's language and fixed at the moment the event was accepted.

### Choose the events a channel receives

A channel subscribes to specific events and receives only those. The dashboard groups them as **Alerts**, **Domain protection**, **Configuration availability** and **Account security**.

| Event                         | What it means                                                                | On for a new channel |
| ----------------------------- | ---------------------------------------------------------------------------- | -------------------- |
| `incident.detected`           | An incident opened, including a declared one.                                | webhook + email      |
| `incident.updated`            | An open incident received a new exact version.                               | webhook              |
| `incident.resolved`           | An incident resolved by a passing check, a manual resolve or a sweep.        | webhook + email      |
| `domain.locked`               | A domain moved from unlocked to locked.                                      | webhook + email      |
| `domain.unlocked`             | A domain moved from locked to unlocked.                                      | webhook + email      |
| `domain.verified`             | A domain became verified, by the DNS routine, a manual check or a heartbeat. | webhook              |
| `domain.created`              | A domain was first inserted, or restored after a removal hid it.             | webhook              |
| `domain.deleted`              | A visible domain was hidden because its configuration stopped naming it.     | webhook              |
| `config.sync.failed`          | A configuration sync reached its terminal failed state.                      | webhook + email      |
| `middleware.unreachable`      | A probed target has not answered within its staleness threshold.             | webhook + email      |
| `middleware.reachable`        | A probed target answered again after an accepted outage.                     | webhook              |
| `subscription.status_changed` | The organization's billing status actually changed.                          | webhook + email      |
| `api_token.revoked`           | An API token was deleted.                                                    | webhook              |
| `member.added`                | A member joined the organization.                                            | webhook              |
| `member.removed`              | A member was removed from the organization.                                  | webhook              |

That is the whole list. **No events selected** is a valid state — the channel exists and receives nothing. Subscribing needs the permission that reads the event's source, so a member who cannot read incidents sees incident events unchecked with the permission they need explained. Removing a subscription never needs that permission.

### Send a test, then edit, disable or delete

Every channel has **Send test** on its row; the channel must be enabled for it to run. A test is a directed delivery to that one channel: it is not an event, no subscription includes it, and it does not appear in the event list. On a webhook channel it is signed exactly like a real delivery, so it proves the receiver's signature check before a real incident is the first thing the endpoint sees.

- Changing a destination or recipient set **cancels the deliveries still pending against the old one**; they are shown as cancelled rather than silently retried to the new place.
- Disabling stops deliveries without deleting anything, and re-enabling resumes them.
- Deleting asks you to type the channel's name, then removes the channel **together with its delivery history**. It cannot be undone.

### Read the delivery history

The **Deliveries** tab lists every send Appwarden attempted for the organization, newest first.

| Status       | What it means                                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `pending`    | Accepted and waiting for its first attempt.                                                                             |
| `delivering` | An attempt is in flight.                                                                                                |
| `succeeded`  | The receiver answered `2xx`, or the provider accepted the mail.                                                         |
| `failed`     | The attempt chain ended without acceptance. The detail names the reason.                                                |
| `cancelled`  | Pending work that will not run: the destination or recipients changed, or the channel was stopped, blocked or disabled. |
| `skipped`    | Nothing was sent, because no eligible recipient remained.                                                               |

Opening a delivery shows what was sent, every attempt, the outcome, and the budget decisions behind it. Only **webhook** deliveries can be resent; resending creates a new delivery with a new identifier and a link to the original.

### Security notices

Separately from channels, Appwarden sends **security notices** about a signing-key rotation and about changes to the list of security-notice recipients. **Every owner receives these notices — that is not a setting.** You can add up to five members with **Administer Notifications** on the **Security** tab.

Security notices ignore channel settings and event subscriptions, and they use a reserved share of sending capacity that ordinary channel traffic cannot spend, so a busy channel cannot crowd out the mail that says a key was rotated.

The **Security** tab's **Security notice delivery** card lists recent security actions with the counts each reached: `2 of 3 owners notified`, the additional recipients, and the removed recipients. An action that reached no owner carries a **No owner notified** badge; when every owner was unreachable, the count reads `0 of 0 owners notified` because no mail was ever addressed, and the audit records `security_notice_undelivered` with the state `no_owner_notified`. The action itself still succeeds.

### Know the send limits

Every limit covers a fixed UTC day unless it is stated per minute. The ordinary and reserved columns come out of the total, not on top of it.

**Email**

| Scope                                   | Total per day | Ordinary | Reserved for security notices |
| --------------------------------------- | ------------- | -------- | ----------------------------- |
| One organization                        | 1,000         | 1,000    | 0                             |
| One recipient address, per organization | 30            | 30       | 0                             |
| Every organization, whole account       | 20,000        | 18,000   | 2,000                         |

**Webhook**

| Scope                                       | Per minute | Per day | Ordinary (minute / day) | Reserved (minute / day) |
| ------------------------------------------- | ---------- | ------- | ----------------------- | ----------------------- |
| One channel                                 | 30         | 10,000  | 24 / 8,000              | 6 / 2,000               |
| One organization                            | —          | 20,000  | — / 16,000              | — / 4,000               |
| One registered domain, across organizations | 30         | 20,000  | 24 / 16,000             | 6 / 4,000               |
| One resolved address, across organizations  | 30         | 20,000  | 24 / 16,000             | 6 / 4,000               |
| Every organization, whole account           | —          | 250,000 | — / 200,000             | — / 50,000              |

A single incident is admitted to notifications at most 60 times an hour, and an organization's `incident.updated` deliveries are capped at 300 webhook rows and 40 email rows an hour.

When a limit is reached, nothing is sent and the delivery fails with the reason:

- A **recipient** or **ordinary** allowance running out fails those deliveries with `ordinary_quota_exceeded` and leaves the channel on.
- A **channel's or organization's total** running out fails with `quota_exceeded`, stops the affected channels, and they resume after the UTC reset. Nothing already accepted is replayed.
- A **shared ceiling** that only one destination or address reached fails those sends and does not disable your other channels.

These are platform limits, not a plan tier. Notification delivery is included in the subscription and is not charged per message.

### Know what is kept

| Record                                           | Kept                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| Event content, delivery body and email rendering | 30 days from when the event was accepted                           |
| A delivery that succeeded                        | 7 days after it finished                                           |
| A delivery that failed                           | 30 days after it finished                                          |
| A delivery still pending                         | never longer than 24 hours; then it is failed and cannot be resent |
| A rate-limit receipt                             | 90 days for its count, 30 days for the incident it names           |
| The security audit in the **Security** tab       | 400 days                                                           |

Content is tied to the event, not to the delivery, so a retry, a manual resend and a redelivery all keep the original 30-day clock and content can expire while a delivery row is still listed.

## Common Mistakes

### CRITICAL Putting a credential in the webhook destination URL

Wrong:

```text
https://hooks.example.com/appwarden?token=4711c0de
```

Correct:

```text
https://hooks.example.com/appwarden
# Authenticate the request with the signed body, not with a secret in the URL
```

The path and query of a destination are stored as ordinary configuration. They are shown to anyone in the organization who can read notification settings and they appear in delivery history. The signing secret is the credential, and it is shown once.

### HIGH Treating a subdomain as verified because its parent is

Wrong:

```text
// example.com verifies, so create the channel at hooks.example.com
```

Correct:

```text
// Publish appwarden-domain-verification=<challenge> at hooks.example.com itself
// A verified parent does not cover its subdomains
```

Every destination hostname needs its own `TXT` record at that exact name. Shared hosting suffixes (`github.io`, `vercel.app`, `web.app`, `s3.amazonaws.com`) and Appwarden's own hostnames cannot be destinations at all.

### HIGH Deleting a channel to stop mail temporarily

Wrong:

```text
// Delete the channel, then create it again tomorrow with the same events and recipients
```

Correct:

```text
// Disable the channel; re-enabling resumes deliveries with its history intact
```

Deleting asks you to type the channel's name and removes the channel together with its delivery history. It cannot be undone, and it is not the way to pause.

### HIGH Assuming a security notice was delivered because the action succeeded

Wrong:

```text
// The key rotation returned successfully, so every owner was told
```

Correct:

```text
// Read Security > Security notice delivery: "2 of 3 owners notified"
// A "No owner notified" badge or "0 of 0 owners notified" means no mail was addressed
```

A rotation is not undone because its notice could not be sent. The audit row `security_notice_undelivered` with the state `no_owner_notified` is how a silent failure becomes visible.

### MEDIUM Expecting an email channel to reach an address that is not a confirmed member

Wrong:

```text
// Add oncall@example.com to the recipient picker
```

Correct:

```text
// Invite that address as a member, and have them confirm it
// Recipients are memberships, and an unconfirmed address is left out
```

The picker reads the organization's member list, and that needs **View Users**. A member without it sees the picker's refusal and can still use a webhook channel.

### MEDIUM Reading a skipped email delivery as a channel failure

Wrong:

```text
// Status "skipped": debug the channel and the mail provider
```

Correct:

```text
// Status "skipped": the audience was empty at that moment
// A recipient left, lost the event's permission, changed address or was suppressed
```

A `skipped` delivery means nothing was sent because no eligible recipient remained. A `failed` delivery is the one that names a reason worth chasing, and either way email mail is not resent.

### MEDIUM Expecting a plan upgrade, or a third channel, to raise the limits

Wrong:

```text
// Upgrade the plan to send more notifications, or add a second email channel
```

Correct:

```text
// The limits are platform limits: a larger plan does not raise them
// An organization may hold two channels, of either kind; a third is refused until one is deleted
```

Notification delivery is included in the subscription and is not charged per message, so there is no message tier to buy.

## Next Steps

If the channel is a webhook, write the receiver next: see `appwarden-middleware-notification-webhooks` for the signed body, retries, redelivery and key rotation. To understand the incidents a channel carries, see `appwarden-middleware-incident-management`.
