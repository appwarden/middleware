---
name: appwarden-middleware-notification-webhooks
description: >
  Receive Appwarden notification webhooks: read the signed envelope, verify the X-Appwarden-Signature HMAC in constant time, answer with the right status, tell an automatic retry from a manual redelivery, and rotate the signing secret in routine or compromise mode. Load this skill when a user is building or debugging the endpoint that receives Appwarden events.
metadata:
  type: framework
  library: "@appwarden/middleware"
  library_version: "3.17.16"
requires:
  - "appwarden-middleware-notification-channels"
sources:
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/integrations/notification-webhooks.mdx"
  - "appwarden/appwarden-core:websites/appwarden-io/docs/src/content/docs/docs/guides/notifications.mdx"
---

# Appwarden Middleware — Receive Notification Webhooks

A webhook channel posts one signed JSON request per event to an HTTPS endpoint you own. This skill is the receiver's side: what arrives, how to prove it came from Appwarden, and what to do about retries and rotation.

The setting-up side — creating the channel, verifying the host with a DNS `TXT` record, choosing events — is `appwarden-middleware-notification-channels`.

## Setup

1. A channel must exist. Create one with `POST /v1/notifications/:organizationId/channels`; read it back with `GET /v1/notifications/:organizationId/channels`. Both need `admin:notifications`.
2. The destination host must be verified by the organization. A verified `example.com` does **not** cover `hooks.example.com`: the record goes at the exact hostname Appwarden posts to.
3. Store the signing secret when the channel is created or a key is rotated. It is shown once and Appwarden never displays it again — not in the channel list, not in delivery history, not in the audit trail.
4. Send a test with `POST /v1/notifications/:organizationId/channels/:channelId/test` before a real incident is the first thing the endpoint ever sees.

| Action                                              | Permission            |
| --------------------------------------------------- | --------------------- |
| Create a channel, change its destination, enable it | `admin:notifications` |
| Rename a channel, edit its events                   | `write:notifications` |
| Rotate a key, routine mode                          | `write:notifications` |
| Rotate a key, compromise mode                       | `admin:notifications` |

Both rotation modes need a signed-in session; an API token cannot rotate a signing secret.

## Core Patterns

### What arrives

Each delivery is one `POST` with `Content-Type: application/json` and a `User-Agent` of `Appwarden-Webhooks/1`.

```json title="Request body"
{
  "id": "evt_2f1c1f7e-3a8e-4c31-9d0f-6f3f3f8c9a11",
  "type": "incident.detected",
  "api_version": "2026-11-01",
  "occurred_at": "2026-12-09T10:15:00.000Z",
  "organization_id": "3b2f…",
  "channel_id": "9a71…",
  "delivery_id": "5c4e…",
  "redelivery_of_delivery_id": null,
  "data": { "…": "…" }
}
```

Some values are also copied into request headers as a convenience, but **the body is the authority**: if a header and the body disagree, the body wins, because the body is what the signature covers. `channel_id` is stable per channel, so a receiver that serves more than one organization can pick the right signing secret without trying every key it holds.

### Verify the signature

Every request carries `X-Appwarden-Signature`, shaped `t=1765274100,v1=<hex>`. The value is an HMAC-SHA256 of `<t>.<raw body>` — the timestamp, a literal `.`, then the exact bytes sent — keyed with the secret's decoded bytes.

1. Read the **raw** request body as bytes. Do not parse and re-serialize it: key order and whitespace change, and the signature covers what was sent.
2. Compute `HMAC-SHA256(secret, "<t>.<raw body>")` and compare to the `v1` value in constant time.
3. Reject a timestamp too far from your clock — five minutes in either direction is the usual tolerance.
4. Reject the request when no signature slot matches.

```ts title="Verifying a delivery (Node.js)"
import { createHmac, timingSafeEqual } from "node:crypto"

const verify = (rawBody: string, header: string, secret: string) => {
  const parts = Object.fromEntries(
    header.split(",").map((part) => part.trim().split("=") as [string, string]),
  )

  // Step 3: reject a timestamp outside the tolerance window, or a missing one.
  // Without this check an old, valid signature is a delivery that can be replayed forever.
  const age = Math.abs(Date.now() / 1000 - Number(parts.t))
  if (!Number.isFinite(age) || age > 300) return false

  // Every slot the request carries is a candidate: `k0` is present only during a routine
  // rotation's grace window, and during that window either key is a valid signature.
  const candidates = [parts.v1, parts.k0].filter(Boolean)
  const expected = createHmac("sha256", secret)
    .update(`${parts.t}.${rawBody}`)
    .digest()

  return candidates.some((candidate) => {
    const received = Buffer.from(candidate!, "hex")

    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    )
  })
}
```

### Answer with the right status

| Response                                          | Appwarden does                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `2xx`                                             | Records the delivery as succeeded and resets the channel's consecutive-failure count.      |
| `408`, `429`, `5xx`, a timeout or a network error | Retries within the ladder. A bounded `Retry-After` may delay the next attempt.             |
| `410`                                             | Stops delivering and disables the channel, because the receiver says the endpoint is gone. |
| Any `3xx`                                         | Fails the delivery. Appwarden does not follow redirects.                                   |
| Any other `4xx`                                   | Fails the delivery. Answer with a `2xx` once you accept it, or it is not retried.          |

Ten consecutive terminal failures disable the channel and notify organization owners, and a channel disabled that way stays disabled until someone enables it.

Answer `2xx` only after the delivery is durably stored. A `2xx` sent before the work is stored is a delivery you have lost.

### Tell a retry from a redelivery

An automatic retry is the **same** delivery: same `delivery_id`, same signed body. A **manual redelivery** is a new delivery with a **new** `delivery_id`, whose `redelivery_of_delivery_id` names the one it replaces; the event data is unchanged and the envelope is not.

| You received                          | What to do                                               |
| ------------------------------------- | -------------------------------------------------------- |
| A `delivery_id` you already processed | Answer `2xx` and do nothing.                             |
| A new `delivery_id`                   | Process it, even if the event and incident are familiar. |

```ts title="Idempotent handling keyed on delivery_id"
const handle = async (rawBody: string, signature: string) => {
  if (!verify(rawBody, signature, secret)) return { status: 400 }

  const envelope = JSON.parse(rawBody)

  // Key on the delivery, not the event: a manual redelivery is meant to run again.
  if (await alreadyProcessed(envelope.delivery_id)) return { status: 200 }

  await recordAndApply(envelope)
  await markProcessed(envelope.delivery_id)

  return { status: 200 }
}
```

The retry ladder is one initial attempt, then up to five retries at 1 minute, 5 minutes, 30 minutes, 2 hours and 6 hours, and a delivery cycle ends after 24 hours. A `Retry-After` from the endpoint can delay an attempt inside that ladder but never shortens it.

### Rotate the signing secret

Two rotation modes exist for different situations, and the request must name one.

- **Routine** — scheduled hygiene. For 24 hours after it, signatures carry both the new key (`v1`) and the previous key (`k0`), so a receiver that has not been updated yet keeps working.
- **Compromise** — the current secret may have leaked and must stop being useful immediately. Signatures carry only the new key from the next request on, and the previous key is destroyed at once rather than after a grace period.

Emergency recovery uses compromise mode, and it is the only supported way to retire a key early. The order matters because there is no grace window:

1. Rotate in compromise mode. Appwarden returns the new secret once.
2. Install the new secret in the receiver immediately, in the same operational step.
3. Remove the old secret. Do not keep it "just in case": it verifies nothing, and keeping it invites confusion during an incident.

Expect a short interruption: deliveries already queued continue with the new signature, so a receiver that has not installed the new secret yet rejects them. That is the price of the old key being useless at once.

Both modes are capped at **3 rotations per destination per UTC day** — one rotation re-keys every channel pointed at that receiver, so a destination with several channels still gets three, not three each. A rotation request must carry an `Idempotency-Key` header; repeating a request with the same key returns what the first call returned and does not rotate again. A routine rotation is refused while the previous routine key is still inside its grace window.

## Common Mistakes

### CRITICAL Parsing the body before verifying the signature

Wrong:

```ts
const body = await request.json()
const ok = verifySignature(JSON.stringify(body), signature) // never matches
```

Correct:

```ts
const rawBody = await request.text() // the exact bytes that were sent
const ok = verifySignature(rawBody, signature)
const body = JSON.parse(rawBody)
```

Re-serializing changes key order and whitespace, so the HMAC cannot match. Read the raw bytes first, then parse the copy you keep.

### CRITICAL Deciding "already seen" from the event id

Wrong:

```ts
if (seenEvents.has(envelope.id)) return new Response("ok")
```

Correct:

```ts
if (seenDeliveries.has(envelope.delivery_id)) return new Response("ok")
```

Two deliveries of one event — the original and a manual redelivery — are both meant to run. Keying on the event `id` silently drops the redelivery someone asked for.

### HIGH Answering 2xx before accepting the delivery

Wrong:

```ts
return new Response("ok") // then queue the work, or do it after the response
```

Correct:

```ts
await store.enqueue(envelope) // durable first
return new Response("ok")
```

A `2xx` sent before the work is stored is a delivery that is lost, because Appwarden stops retrying the moment the receiver accepts it.

### HIGH Verifying only `v1` and ignoring `k0`

Wrong:

```ts
const ok = safeEqual(hmac(secret, `${t}.${rawBody}`), parts.v1)
```

Correct:

```ts
const candidates = [parts.v1, parts.k0].filter(Boolean)
const ok = candidates.some((candidate) =>
  safeEqual(expected, Buffer.from(candidate, "hex")),
)
```

During a routine rotation's 24-hour grace window the request may be signed with the previous key, and a receiver that only reads `v1` rejects every delivery in that window.

### HIGH Rotating in routine mode against a leaked secret

Wrong:

```text
// The key may have leaked; rotate in routine mode so nothing breaks
```

Correct:

```text
// Rotate in compromise mode: the old key stops verifying immediately
// Routine mode keeps the previous key valid for 24 hours, which is the leak
```

Routine mode exists for scheduled hygiene. Compromise mode exists for a secret that may have leaked, and its short interruption is deliberate.

### MEDIUM Treating a 3xx from the endpoint as a success

Wrong:

```text
// The endpoint answers 301 to the canonical URL, so the delivery arrived
```

Correct:

```text
// Post to the final URL: Appwarden does not follow redirects, so a 3xx fails the delivery
```

Only a `2xx` succeeds. A redirect is a failed delivery, and enough of them disable the channel.

### MEDIUM Assuming removing the DNS record stops deliveries

Wrong:

```text
// Delete the verification TXT record to stop the webhook
```

Correct:

```text
// Disable or delete the channel
```

A host is checked when it is verified, and Appwarden resolves the address before posting rather than re-reading the record on every delivery. Deleting the record later does not by itself stop deliveries.

## Next Steps

To create the channel and choose its events, see `appwarden-middleware-notification-channels`. To understand the incidents that arrive as events, see `appwarden-middleware-incident-management`.
