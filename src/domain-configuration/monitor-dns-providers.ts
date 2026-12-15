export const monitorDNSProviders = {
  Vercel: "Vercel",
  Route53: "Route53",
  Cloudflare: "Cloudflare",
  // this is the only dns provider used in production
  Unspecified: "Unspecified",
} as const

export type MonitorDNSProviders =
  (typeof monitorDNSProviders)[keyof typeof monitorDNSProviders]
