import fs from "fs"
import { ParseResultListed } from "parse-domain"
import YAML from "yaml"
import {
  allowedDNSRecords,
  allowedHeaderNames,
  appwardenDir,
  domainsDir,
  vercelCIDRBlocks,
} from "../../constants"
import { DNSMonitor, MonitorFileContent, WebsiteMonitor } from "../../types"
import {
  debug,
  ensureProtocol,
  getDNSRecords,
  getDomainMetadata,
  getRootDomain,
  hasVercelIPs,
  isCloudflareResponse,
  normalizeCsp,
  sleep,
  stringifyYAMLWithComments,
} from "../../utils"

// The published schema travels with the CLI, so this URL resolves whether the CLI
// was installed locally or run through `npx`. A relative `node_modules/appwarden/...`
// path does not: `npx` leaves no local install, and pnpm only links the package when
// the project declares it.
const YAML_LANGUAGE_SERVER_SCHEMA_COMMENT =
  "# yaml-language-server: $schema=https://unpkg.com/appwarden/build/domain-configuration-file.json"

/**
 * The result of looking for an existing domain configuration file. `invalid` is separate from
 * `missing` on purpose: the caller writes the file afterwards, and it must not overwrite a
 * hand-edited config just because one line of it failed to parse.
 */
type ExistingConfigResult =
  | { status: "missing" }
  | { status: "invalid"; filePath: string; reason: string }
  | { status: "ok"; config: MonitorFileContent }

/**
 * Reads existing domain configuration file if it exists
 * @param domain - The domain to read the configuration for
 * @returns Whether a usable configuration exists, and the configuration when it does
 */
const readExistingConfig = (domain: string): ExistingConfigResult => {
  const filePath = `${domainsDir}/${domain.replaceAll(".", "-")}.yml`
  if (!fs.existsSync(filePath)) {
    return { status: "missing" }
  }

  // An empty file has nothing to preserve, and `YAML.parse` reports it as `null` rather than as
  // syntax error, so it is treated as the file not being there yet.
  let yamlContent: string
  try {
    yamlContent = fs.readFileSync(filePath, "utf-8")
  } catch (error) {
    return {
      status: "invalid",
      filePath,
      reason: error instanceof Error ? error.message : String(error),
    }
  }

  if (yamlContent.trim().length === 0) {
    return { status: "missing" }
  }

  try {
    const parsed: unknown = YAML.parse(yamlContent)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        status: "invalid",
        filePath,
        reason: "it does not describe a configuration object",
      }
    }

    return { status: "ok", config: parsed as MonitorFileContent }
  } catch (error) {
    return {
      status: "invalid",
      filePath,
      reason: error instanceof Error ? error.message : String(error),
    }
  }
}

const logFinishedScaffolding = (domains: string[]) => {
  console.log(
    `[@appwarden] Created an .appwarden folder in your current directory with ${
      domains.length
    } ${domains.length === 1 ? "domain" : "domains"}...`,
  )

  if (domains.length === 0) {
    console.log(
      "[@appwarden] To monitor a domain with Appwarden, run `npx appwarden sync -d example.com`.",
    )
  }

  console.log(`[@appwarden]   .appwarden/`)
  console.log(`[@appwarden]   └── domains/`)

  // Check if the domains directory exists before trying to read it
  if (fs.existsSync(".appwarden/domains")) {
    fs.readdirSync(".appwarden/domains").forEach((file, i, list) => {
      const isLast = i === list.length - 1
      const prefix = isLast ? "└──" : "├──"

      console.log(`[@appwarden]       ${prefix} ${file}`)
    })
  }

  console.log(`[@appwarden]`)
}

export const syncCommand = {
  command: "sync",
  description:
    "Scaffold .appwarden directories and sync domain configuration files with live DNS records and website headers for the provided domains. Extends existing configurations without overwriting them.",
  options: [
    "-d, --domain <domains...>",
    "Create a domain configuration file for this domain (e.g. appwarden.io). Pass multiple domains by repeating the flag or listing them after a single flag: -d appwarden.io -d appwarden.online or -d appwarden.io appwarden.online",
    "--vercel",
    "Manually enable Vercel-specific DNS monitoring with CIDR block validation (auto-detected by default)",
  ],
  action: async (args: { domain?: string[]; vercel?: boolean }) => {
    console.log("[@appwarden] Running `sync` command...")

    const domains: string[] = args.domain ?? []

    const domainsMap: { [domain: string]: ParseResultListed[] } = {}

    for (const domain of domains) {
      const domainMetadata = getDomainMetadata(domain)
      if (!domainMetadata) {
        // Report it from the runner instead: it owns the exit code, and printing
        // here as well printed the same line twice.
        throw new Error(`Invalid domain: ${domain}`)
      }

      const rootDomain = getRootDomain(domainMetadata)
      if (rootDomain) {
        domainsMap[rootDomain] = [
          ...(domainsMap[rootDomain] ?? []),
          domainMetadata,
        ]
      }
    }

    // Always create the directories, even when no domains are provided
    try {
      for (const dir of [appwardenDir, domainsDir]) {
        fs.mkdirSync(dir, { recursive: true })
      }
    } catch (error) {
      // Swallowing this left the write further down to fail with a bare ENOENT that
      // named the file but not the cause.
      console.error(
        "[@appwarden] Could not create the .appwarden directories:",
        error instanceof Error ? error.message : error,
      )
      throw error
    }

    if (Object.keys(domainsMap).length === 0) {
      return logFinishedScaffolding(domains)
    }

    for (const [domain, subdomains] of Object.entries(domainsMap)) {
      // Read existing configuration if it exists. An unreadable one stops the run: the write at
      // the end of this iteration would otherwise replace whatever the user had written with a
      // freshly generated file, and the warning that said so would scroll away.
      const existing = readExistingConfig(domain)
      if (existing.status === "invalid") {
        throw new Error(
          `Could not read ${existing.filePath}: ${existing.reason}. Fix or remove the file and run \`sync\` again — nothing was written for ${domain}.`,
        )
      }
      const existingConfig = existing.status === "ok" ? existing.config : null

      // Create a set of subdomain hostnames that are being processed in this run
      const subdomainsBeingProcessed = new Set(
        subdomains.map((s) => s.hostname),
      )

      let monitorFileContent: MonitorFileContent = {
        hostname: domain,
        version: 1,
        dns: {
          options: existingConfig?.dns?.options ?? {
            links: [],
          },
          monitors: existingConfig?.dns?.monitors ?? [],
        },
        // Ensure services.options appears first under `services` in the generated YAML
        services: existingConfig?.services ?? {
          options: {
            links: [],
          },
          monitors: [],
          middleware: [],
        },
      }

      let dnsRecords: DNSMonitor[] = []
      try {
        const subdomainsList = subdomains
          .map((subdomain) => subdomain.hostname)
          .flat()

        const promises = []
        for (const subdomain of subdomainsList) {
          promises.push(getDNSRecords(subdomain))
        }

        dnsRecords = (await Promise.all(promises)).flat()
      } catch (error) {
        if (error instanceof Error) {
          console.error(
            `[@appwarden] Error fetching DNS records for ${domain}:`,
            error.message,
          )
        }
      }

      debug(`Detected DNS Records:`, dnsRecords)

      let isFirstRecord = true
      const monitoredRecords: DNSMonitor[] = []

      // Auto-detect Vercel by checking if any detected A records are in Vercel's IP ranges
      const detectedARecords = dnsRecords.filter(
        (record) => record.type === "A",
      )
      const detectedARecordIPs = detectedARecords.map(
        (record) => record.content as string,
      )
      const isVercelDetected = hasVercelIPs(detectedARecordIPs)

      // Use Vercel CIDR validation if --vercel flag is set OR if Vercel is auto-detected
      const shouldUseVercelCIDR = args.vercel || isVercelDetected

      if (shouldUseVercelCIDR) {
        if (isVercelDetected && !args.vercel) {
          console.log(
            `[@appwarden] Detected Vercel infrastructure for ${domain} - automatically enabling CIDR block validation for dynamic IPs...`,
          )
        } else if (args.vercel) {
          console.log(
            `[@appwarden] Adding Vercel-specific dynamic IP monitoring with CIDR block validation for ${domain}...`,
          )
        }
        monitoredRecords.push({
          name: domain,
          type: "A",
          validator: "cidr-block",
          comment: "Vercel uses dynamic IP addresses for traffic optimization.",
          content: vercelCIDRBlocks,
        })
      }

      // Keyed by name and type, holding both the monitor being built and the raw
      // record it started from, so a duplicate can be merged without re-transforming.
      const mergedRecords = new Map<
        string,
        { monitor: DNSMonitor; raw: DNSMonitor }
      >()

      for (const dnsRecord of dnsRecords) {
        for (const allowedRecord of allowedDNSRecords) {
          // Skip A records if using Vercel CIDR validation (either auto-detected or manually specified)
          if (shouldUseVercelCIDR && dnsRecord.type === "A") {
            continue
          }

          // Skip TXT records that start with "appwarden-domain-verification"
          if (
            dnsRecord.type === "TXT" &&
            typeof dnsRecord.content === "string" &&
            dnsRecord.content.startsWith("appwarden-domain-verification")
          ) {
            continue
          }

          if (dnsRecord.type !== allowedRecord.type) {
            continue
          }

          const recordKey = `${dnsRecord.name}|${dnsRecord.type}`
          const existing = mergedRecords.get(recordKey)

          const makeDNSEntry = (
            dnsRecord: DNSMonitor,
            allowedRecord: (typeof allowedDNSRecords)[0],
            isFirstRecord?: boolean,
          ) => ({
            content: allowedRecord.transformer
              ? allowedRecord.transformer(dnsRecord.content as string)
              : (dnsRecord.content as string),
            ...(allowedRecord.validator && {
              validator: allowedRecord.validator(dnsRecord.content as string),
            }),
            ...(isFirstRecord && {
              comment: "This is the first nested record",
            }),
          })

          if (existing) {
            if (typeof existing.monitor.content === "string") {
              existing.monitor.content = [
                // The *raw* first record, not the transformed one: re-transforming
                // happened to be idempotent for every transformer, but nothing
                // enforced that.
                makeDNSEntry(existing.raw, allowedRecord, isFirstRecord),
                makeDNSEntry(dnsRecord, allowedRecord),
              ]
              isFirstRecord = false
            } else {
              existing.monitor.content.push(
                makeDNSEntry(dnsRecord, allowedRecord),
              )
            }
          } else {
            const monitor: DNSMonitor = {
              name: dnsRecord.name,
              type: dnsRecord.type,
              ...makeDNSEntry(dnsRecord, allowedRecord),
            }
            monitoredRecords.push(monitor)
            mergedRecords.set(recordKey, { monitor, raw: dnsRecord })
          }
        }
      }

      // Log the monitored records for debugging
      debug(
        "Monitoring DNS Records:",
        JSON.stringify(monitoredRecords, null, 2),
      )

      // Merge DNS monitors: keep existing monitors that don't match the subdomains being processed
      const existingDNSMonitors = existingConfig?.dns?.monitors ?? []
      const preservedDNSMonitors = existingDNSMonitors.filter(
        (monitor) => !subdomainsBeingProcessed.has(monitor.name),
      )

      monitorFileContent.dns.monitors = [
        ...preservedDNSMonitors,
        ...monitoredRecords,
      ]

      // Collect new website monitors for the subdomains being processed. The probes are
      // independent — each has its own 10s abort — so they run together: a serial loop cost the
      // sum of every subdomain's round trip, and `Promise.all` keeps the array in `subdomains`
      // order, which is what makes the generated YAML stable between runs.
      const cloudflareHostedUrls = new Set<string>()

      const newWebsiteMonitors = await Promise.all(
        subdomains.map(async (subdomain): Promise<WebsiteMonitor> => {
          let websiteResponse: Response | null = null
          const controller = new AbortController()
          const timeoutId = setTimeout(() => controller.abort(), 10000)
          try {
            websiteResponse = await fetch(
              new URL(ensureProtocol(subdomain.hostname)),
              {
                headers: { "content-type": "text/html; charset=utf-8" },
                signal: controller.signal,
              },
            )
          } catch (error) {
            if (error instanceof Error) {
              console.log(
                `[@appwarden] Error fetching website headers from ${subdomain.hostname}:`,
                error.message,
              )
            }
          } finally {
            clearTimeout(timeoutId)
          }

          const websiteHeaders: WebsiteMonitor["headers"] = []
          if (websiteResponse) {
            for (const headerName of allowedHeaderNames) {
              let headerValue = websiteResponse.headers.get(headerName)
              if (headerValue) {
                if (headerName === "content-security-policy") {
                  headerValue = normalizeCsp(headerValue)
                }
                websiteHeaders.push({ name: headerName, value: headerValue })
              }
            }

            if (isCloudflareResponse(websiteResponse)) {
              cloudflareHostedUrls.add(subdomain.hostname)
            }
          }

          return {
            url: subdomain.hostname,
            status: 200,
            headers: websiteHeaders,
          }
        }),
      )

      // Merge website monitors: keep existing monitors that don't match the subdomains being processed
      const existingWebsiteMonitors = existingConfig?.services?.monitors ?? []
      const preservedWebsiteMonitors = existingWebsiteMonitors.filter(
        (monitor) => !subdomainsBeingProcessed.has(monitor.url),
      )

      // Ensure each website monitor has a corresponding middleware entry.
      // Existing entries are preserved and never modified.
      const existingMiddleware = existingConfig?.services?.middleware ?? []
      const existingMiddlewareUrls = new Set(
        existingMiddleware.map((entry) => entry.url),
      )
      const mergedMiddleware = [...existingMiddleware]

      for (const monitor of newWebsiteMonitors) {
        if (existingMiddlewareUrls.has(monitor.url)) {
          continue
        }

        const isCloudflare = cloudflareHostedUrls.has(monitor.url)
        const scriptSrc = ["self"]
        if (isCloudflare) {
          scriptSrc.push("{{nonce}}")
        }

        mergedMiddleware.push({
          url: monitor.url,
          options: {
            website: {
              "lock-page-slug": "/maintenance",
              "csp-mode": "report-only",
              "csp-directives": {
                "script-src": scriptSrc,
              },
            },
          },
        })
      }

      // Preserve middleware and options from existing config, and keep `options` first
      monitorFileContent.services = {
        options: existingConfig?.services?.options ?? { links: [] },
        monitors: [...preservedWebsiteMonitors, ...newWebsiteMonitors],
        middleware: mergedMiddleware,
      }

      const yamlBody = stringifyYAMLWithComments(monitorFileContent)
      const yamlContent = `${YAML_LANGUAGE_SERVER_SCHEMA_COMMENT}\n\n${yamlBody}\n`

      debug(
        `${domainsDir}/${domain.replaceAll(".", "-")}.yml\n`,
        `${yamlContent}\n`,
      )
      fs.writeFileSync(
        `${domainsDir}/${domain.replaceAll(".", "-")}.yml`,
        yamlContent,
      )
    }

    logFinishedScaffolding(domains)

    await sleep()

    console.log(
      `[@appwarden] To finish setting up Appwarden, return to the [dashboard](https://use.appwarden.io).`,
    )
    await sleep(600)

    console.log(
      `[@appwarden] Create a pull request to your main branch and follow the instructions from the Appwarden bot.`,
    )
    await sleep(600)

    console.log(
      `[@appwarden] Learn more at https://appwarden.io/docs/getting-started.`,
    )
    await sleep()

    console.log(`[@appwarden] Thanks for using Appwarden, goodbye!`)
  },
}
