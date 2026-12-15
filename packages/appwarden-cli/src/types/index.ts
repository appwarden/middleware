export type MonitorFileContent = {
  hostname: string
  version: number
  dns: {
    monitors: DNSMonitor[]
    options: {
      links: { label: string; url: string }[] | string[]
      provider?: string
    }
  }
  services?: {
    monitors: WebsiteMonitor[]
    options?: {
      links: { label: string; url: string }[]
    }
    middleware?: ServiceMiddleware[]
  }
}

export type WebsiteMonitor = {
  url: string
  status: number
  headers: { name: string; value: string; validator?: string }[]
}

export type ServiceMiddleware = {
  url: string
  options?: {
    debug?: boolean | string
    "bypass-paths"?: string[]
    website?: {
      "lock-page-slug": string
      "csp-mode"?: string
      "csp-directives"?: Record<string, unknown>
    }
    api?: {
      "base-paths"?: string[]
      response?: {
        status: number
        body: string
        headers?: { name: string; value: string }[]
      }
    }
  }
}

export type DNSMonitor = {
  name: string
  type: string
  validator?: string
  comment?: string
  content: string | { content: string; validator?: string; comment?: string }[]
}

export type Platform = "cloudflare" | "cloudflare-next" | "vercel"
