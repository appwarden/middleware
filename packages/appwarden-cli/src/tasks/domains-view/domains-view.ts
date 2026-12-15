import fs from "fs"
import YAML from "yaml"
import { domainsDir } from "../../constants"
import {
  MonitorFileContent,
  ServiceMiddleware,
  WebsiteMonitor,
} from "../../types"

export type DomainView = {
  hostname: string
  dnsRecordCount: number
  services: WebsiteView[]
}

export type WebsiteView = {
  url: string
  recordCount: number
  middlewareConfigured: boolean
  cspConfigured: boolean
  lockPageSlug: string | undefined
  apiConfigured: boolean
  bypassPaths: string[]
  apiBasePaths: string[]
}

const readDomainConfig = (filePath: string): MonitorFileContent | null => {
  try {
    const yamlContent = fs.readFileSync(filePath, "utf-8")
    return YAML.parse(yamlContent) as MonitorFileContent
  } catch {
    return null
  }
}

const findMiddleware = (
  middleware: ServiceMiddleware[] | undefined,
  url: string,
): ServiceMiddleware | undefined => middleware?.find((m) => m.url === url)

const buildWebsiteView = (
  monitor: WebsiteMonitor,
  middleware?: ServiceMiddleware,
): WebsiteView => ({
  url: monitor.url,
  recordCount: monitor.headers?.length ?? 0,
  middlewareConfigured: !!middleware,
  cspConfigured:
    !!middleware?.options?.website?.["csp-mode"] ||
    !!middleware?.options?.website?.["csp-directives"],
  lockPageSlug: middleware?.options?.website?.["lock-page-slug"],
  apiConfigured: !!middleware?.options?.api,
  bypassPaths: middleware?.options?.["bypass-paths"] ?? [],
  apiBasePaths: middleware?.options?.api?.["base-paths"] ?? [],
})

const buildDomainView = (config: MonitorFileContent): DomainView => {
  const middleware = config.services?.middleware ?? []
  const monitors = config.services?.monitors ?? []

  return {
    hostname: config.hostname,
    dnsRecordCount: config.dns?.monitors?.length ?? 0,
    services: monitors.map((monitor) =>
      buildWebsiteView(monitor, findMiddleware(middleware, monitor.url)),
    ),
  }
}

export const getDomainViews = (hostname?: string): DomainView[] => {
  if (!fs.existsSync(domainsDir)) {
    return []
  }

  const files = fs.readdirSync(domainsDir)
  const views: DomainView[] = []

  for (const file of files) {
    if (!file.endsWith(".yml")) continue

    const config = readDomainConfig(`${domainsDir}/${file}`)
    if (!config) continue

    if (hostname && config.hostname !== hostname) continue

    views.push(buildDomainView(config))
  }

  return views
}

export const buildInitCommand = (views: DomainView[]): string => {
  const domains = new Set<string>()

  for (const view of views) {
    domains.add(view.hostname)
    for (const website of view.services) {
      domains.add(website.url)
    }
  }

  const args = Array.from(domains)
    .filter((d) => d !== "example.com")
    .map((d) => `-d ${d}`)
    .join(" ")
  return `appwarden sync ${args}`
}
