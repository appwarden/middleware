export const appwardenDir = "./.appwarden"
export const domainsDir = `${appwardenDir}/domains`
export const workerDir = `${appwardenDir}/cloudflare-worker`

function splitOnSerialNumber(str: string) {
  // Find the index of the first digit
  const index = str.search(/\d{4}/)

  // If no digit is found, return the original string and an empty string
  if (index === -1) {
    return [str, ""]
  }

  // Split the string into before and after the first digit
  const before = str.substring(0, index)
  const after = str.substring(index)

  return [before, after]
}

const unquote = (str: string) =>
  // replace the opening and closing quotation in str if they exist
  str.replace(/^"|"$/g, "")

export const allowedDNSRecords = [
  { type: "A" },
  { type: "AAAA" },
  { type: "CNAME" },
  { type: "TXT", transformer: unquote },
  { type: "MX" },
  {
    type: "NS",
    transformer: (value: string) => (value.endsWith(".") ? value : `${value}.`),
  },
  {
    type: "SOA",
    transformer: (value: string) => {
      const [prefix] = splitOnSerialNumber(value)

      return prefix.trim()
    },
    validator: (value: string) => {
      const [, soaNumbers] = splitOnSerialNumber(value)

      if (soaNumbers) {
        return "starts-with"
      }

      return undefined
    },
  },
  { type: "SRV" },
  { type: "CAA" },
  { type: "DS" },
  { type: "DNSKEY" },
  { type: "RRSIG" },
  { type: "NSEC" },
  { type: "NSEC3" },
  { type: "NSEC3PARAM" },
  { type: "SPF" },
  { type: "DKIM" },
  { type: "DMARC" },
]

/**
 * Vercel CIDR blocks for IP validation
 * Source: ARIN WHOIS records for Vercel, Inc
 * Last updated: 2026-04-11
 */
export const vercelCIDRBlocks = [
  {
    comment:
      "CIDR range for https://dnschecker.org/ip-whois-lookup.php?query=76.76.21.0",
    content: "76.76.21.0/24",
  },
  {
    comment:
      "CIDR range for https://dnschecker.org/ip-whois-lookup.php?query=216.198.79.0",
    content: "216.198.79.0/24",
  },
  {
    comment:
      "CIDR range for https://dnschecker.org/ip-whois-lookup.php?query=66.33.60.0",
    content: "66.33.60.0/24",
  },
  {
    comment:
      "CIDR range for https://myip.ms/view/ip_owners/1127467/Vercel_Inc.html",
    content: "216.230.84.0/24",
  },
  {
    comment:
      "CIDR range for https://myip.ms/view/ip_owners/1127467/Vercel_Inc.html",
    content: "198.169.2.0/24",
  },
  {
    comment:
      "CIDR range for https://myip.ms/view/ip_owners/1127467/Vercel_Inc.html",
    content: "64.29.17.0/24",
  },
  {
    comment:
      "CIDR range for https://myip.ms/view/ip_owners/1127467/Vercel_Inc.html",
    content: "198.169.1.0/24",
  },
  {
    comment:
      "CIDR range for https://myip.ms/view/ip_owners/1127467/Vercel_Inc.html",
    content: "64.239.109.0/24",
  },
]

export const allowedHeaderNames = [
  "content-type",
  // Note: transfer-encoding is excluded because it's not stable across CDNs/servers
  // (servers dynamically choose between transfer-encoding: chunked vs content-length)
  "connection",
  "cache-control",
  "vary",
  "server",
  // security headers
  "content-security-policy",
  "x-content-type-options",
  "x-frame-options",
  "strict-transport-security",
  "x-xss-protection",
  "referrer-policy",
  "feature-policy",
  "permissions-policy",
  "cross-origin-embedder-policy",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "access-control-allow-origin",
  "access-control-allow-methods",
  "access-control-allow-headers",
  "access-control-expose-headers",
  "access-control-allow-credentials",
  "access-control-max-age",
  "public-key-pins",
  "expect-ct",
]
