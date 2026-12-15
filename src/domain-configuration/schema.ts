/**
 * The schema for a domain-configuration file, published as
 * `@appwarden/middleware/domain-configuration`.
 *
 * This module is the single source of truth: it moved here from `@appwarden/shared`
 * because the `appwarden` CLI generates a JSON Schema from it at build time, and a
 * package published from a public repository is the one the CLI can reach. The
 * middleware owns the CSP schemas it composes, so the two stay in step by construction
 * rather than by a release-ordering agreement.
 */
import { z } from "zod"
import {
  CSPDirectivesSchema,
  CSPModeSchema,
} from "../schemas/use-content-security-policy"
import { monitorDNSProviders } from "./monitor-dns-providers"
import { isValidHostname } from "./parse-domain"
import { toUrl } from "./url"

// The provider list is part of the schema's surface: a consumer that wants to offer the
// allowed providers should not have to reach a second copy of it.
export { monitorDNSProviders } from "./monitor-dns-providers"
export type { MonitorDNSProviders } from "./monitor-dns-providers"

export enum MonitorValidator {
  startsWith = "starts-with",
  cidrBlock = "cidr-block",
}

export const DNSRecordConfigSchema = z
  .object({
    name: z.string(),
    type: z.string().transform((schema) => schema.toUpperCase()),
    validator: z.nativeEnum(MonitorValidator).optional(),
    content: z.string().or(
      z.array(
        z.object({
          content: z.string(),
          validator: z.nativeEnum(MonitorValidator).optional(),
        }),
      ),
    ),
  })
  .refine(
    (schema) => toUrl(schema.name),
    '`dns["name"]` must be a valid domain name (e.g. app.example.com)',
  )

export const HeaderValueSchema = z.object({
  name: z.string(),
  value: z.string(),
  validator: z.nativeEnum(MonitorValidator).optional(),
})

export type HeaderValue = z.infer<typeof HeaderValueSchema>

export const ServiceConfigSchema = z.object({
  url: z.string().refine((hostname) => toUrl(hostname), {
    message: '`website["url"]` must be a valid domain',
  }),
  // todo add config/requestInit options
  headers: HeaderValueSchema.array(),
  status: z.number(),
})

export type ServiceConfigType = z.infer<typeof ServiceConfigSchema>

const hostnameOf = (url: string) => (toUrl(url) as URL).hostname

// `endsWith` alone would accept `notappwarden.work` as a subdomain of `appwarden.work`,
// so the base has to sit on a label boundary.
const isSameOrSubdomainOf = (hostname: string, baseHostname: string) =>
  hostname === baseHostname || hostname.endsWith(`.${baseHostname}`)

// The links are rendered as links, so both a bare hostname and a full URL with a port,
// path or query string have to pass. Parsing the URL first is what checks the parts
// `isValidHostname` never sees, and requiring `http(s)` keeps a `javascript:` URL out.
const isWebUrl = (value: string) => {
  const url = toUrl(value)
  return (
    url !== false &&
    (url.protocol === "http:" || url.protocol === "https:") &&
    isValidHostname(url.hostname)
  )
}

const isRelativePath = (value: string) =>
  !value.includes("://") && !value.startsWith("//") && !value.includes("\\")

const isPath = (value: string) => {
  if (!isRelativePath(value)) return false
  if (!value.startsWith("/")) return false
  if (value.includes("*")) return false
  if (value.includes("?") || value.includes("#")) return false
  try {
    return new URL(`http://example.com${value}`).pathname === value
  } catch {
    return false
  }
}

const pathErrorMessage = (value: string, field: string) => {
  if (value.includes("*")) {
    return `The path "${value}" and any subpaths are automatically matched. Do not use "*" wildcard patterns.`
  }
  return `${field} must be a relative path starting with \`/\` and cannot contain query strings or fragments.`
}

const normalizeLockPageSlug = (value: string) =>
  value.length > 0
    ? value.startsWith("/")
      ? value
      : `/${value}`
    : "/maintenance"

export const BooleanFromStringSchema = z
  .union([z.boolean(), z.string()])
  .refine(
    (val) => val === "true" || val === true || val === "false" || val === false,
    {
      message: "debug must be a boolean or 'true'/'false' string",
    },
  )
  .transform((val) => val === true || val === "true")

export const WebsiteMiddlewareConfigSchema = z
  .object({
    "lock-page-slug": z
      .string()
      .refine(isRelativePath, {
        message: '`website["lock-page-slug"]` must be a relative path',
      })
      .default("/maintenance")
      .transform(normalizeLockPageSlug),
    "csp-mode": CSPModeSchema.optional(),
    "csp-directives": CSPDirectivesSchema.optional(),
  })
  .strict()

export const ApiResponseHeaderSchema = z.object({
  name: z.string(),
  value: z.string(),
})

export const ApiLockResponseSchema = z.object({
  status: z.number().default(503),
  body: z.string().default('{"error":"Service unavailable"}'),
  headers: ApiResponseHeaderSchema.array().optional().default([]),
})

export const ApiMiddlewareConfigSchema = z
  .object({
    "base-paths": z
      .string()
      .superRefine((value, ctx) => {
        if (!isPath(value)) {
          ctx.addIssue({
            code: "custom",
            message: pathErrorMessage(value, '`api["base-paths"]`'),
          })
        }
      })
      .array()
      .optional(),
    response: ApiLockResponseSchema.default({
      status: 503,
      body: '{"error":"Service unavailable"}',
      headers: [],
    }),
  })
  .strict()

export const MiddlewareOptionsSchema = z
  .object({
    debug: BooleanFromStringSchema.default(false),
    "bypass-paths": z
      .string()
      .superRefine((value, ctx) => {
        if (!isPath(value)) {
          ctx.addIssue({
            code: "custom",
            message: pathErrorMessage(value, "`bypass-paths`"),
          })
        }
      })
      .array()
      .optional(),
    website: WebsiteMiddlewareConfigSchema.optional(),
    api: ApiMiddlewareConfigSchema.optional(),
  })
  .strict()

export const ServiceMiddlewareSchema = z
  .object({
    url: z.string().refine((hostname) => toUrl(hostname), {
      message: '`middleware["url"]` must be a valid domain',
    }),
    options: MiddlewareOptionsSchema.optional(),
  })
  .strict()

export type ServiceMiddlewareType = z.infer<typeof ServiceMiddlewareSchema>

export const ServiceMiddlewareArraySchema = ServiceMiddlewareSchema.array()

export type DomainConfigurationFileServices = Exclude<
  DomainConfigurationFileType["services"],
  undefined
>

export type DomainConfigurationFileDNSRecords = Exclude<
  DomainConfigurationFileType["dns"],
  undefined
>

export const LinkSchema = z.object({
  label: z.string(),
  url: z.string(),
})

export const BaseDomainConfigurationFile = z.object({
  hostname: z.string().refine((hostname) => isValidHostname(hostname), {
    message: "`hostname` must be a valid domain",
  }),
  version: z.number().default(1),
  dns: z
    .object({
      monitors: DNSRecordConfigSchema.array(),
      options: z
        .object({
          links: LinkSchema.array().optional().default([]),
          provider: z
            .enum([
              monitorDNSProviders.Vercel,
              monitorDNSProviders.Route53,
              monitorDNSProviders.Cloudflare,
              monitorDNSProviders.Unspecified,
            ])
            .default(monitorDNSProviders.Unspecified),
        })
        .optional()
        .transform(
          (schema) =>
            schema ?? {
              links: [],
              provider: monitorDNSProviders.Unspecified,
            },
        ),
    })
    .optional(),
  services: z
    .object({
      options: z
        .object({
          links: LinkSchema.array().optional().default([]),
        })
        .optional()
        .default({ links: [] }),
      monitors: ServiceConfigSchema.array().optional().default([]),
      middleware: ServiceMiddlewareArraySchema.optional().default([]),
    })
    .optional(),
})

// `@appwarden/shared` exports these two names as separate objects, but their bodies are
// identical: the DNS record an input file writes and the one a stored file reads back are
// the same shape. One object carries both names so a change cannot land on only one side.
export const BaseInputDomainConfigurationFile = BaseDomainConfigurationFile

export const InputDNSRecordConfigSchema = DNSRecordConfigSchema

const renameWebsitesToServices = (input: unknown): unknown => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input
  }

  const record = input as Record<string, unknown>
  if ("websites" in record && !("services" in record)) {
    const { websites, ...rest } = record
    return { ...rest, services: websites }
  }

  return input
}

export const DomainConfigurationFile = z
  .preprocess(renameWebsitesToServices, BaseInputDomainConfigurationFile)
  .refine(
    (schema) => schema.hostname !== "test.appwarden.io",
    `\`test.appwarden.io\` is not an allowed \`hostname\``,
  )
  .refine(
    (schema) =>
      schema.services?.monitors?.length || schema["dns"]?.monitors?.length,
    `One of \`services["monitors"]\` or \`dns["monitors"]\` must be defined.`,
  )
  .refine(
    (schema) =>
      schema.services
        ? schema.services.monitors.every((service) =>
            isSameOrSubdomainOf(
              hostnameOf(service.url),
              hostnameOf(schema.hostname),
            ),
          )
        : true,
    `One of the \`service["url"]\`'s is not a valid subdomain of \`hostname\`.`,
  )
  .refine(
    (schema) =>
      schema.services
        ? schema.services.monitors.every((website, _, list) => {
            const matchRecord = (listWebsite: typeof website) =>
              website.url === listWebsite.url

            return (
              list.findIndex(matchRecord) === list.findLastIndex(matchRecord)
            )
          })
        : true,
    `The \`["services"]["monitors"]\` includes a duplicate \`url\`.`,
  )
  .refine(
    (schema) =>
      schema.services
        ? schema.services.monitors.every((record) => {
            return record.headers.every((header, _, list) => {
              const matchHeader = (listHeader: typeof header) =>
                header.name === listHeader.name

              return (
                list.findIndex(matchHeader) === list.findLastIndex(matchHeader)
              )
            })
          })
        : true,
    `The \`["services"]["monitors"]["headers"]\` includes a duplicate entry.`,
  )
  .refine(
    (schema) =>
      schema["dns"]
        ? schema["dns"].monitors.every((record, _, list) => {
            const matchRecord = (listRecord: typeof record) =>
              record.name === listRecord.name &&
              record.type === listRecord.type &&
              record.content === listRecord.content

            return (
              list.findIndex(matchRecord) === list.findLastIndex(matchRecord)
            )
          })
        : true,
    `The \`["dns"]["monitors"]\` includes a duplicate entry.`,
  )
  .refine(
    (schema) =>
      schema.dns
        ? schema.dns.monitors.every((monitor) =>
            isSameOrSubdomainOf(
              hostnameOf(monitor.name),
              hostnameOf(schema.hostname),
            ),
          )
        : true,
    `One of the \`dns["monitors"]["name"]\`'s is not a valid subdomain of \`hostname\`.`,
  )
  .refine(
    (schema) =>
      (schema["dns"]?.options.links ?? []).every((link) => isWebUrl(link.url)),
    `The \`["dns"]["options"]["links"]\` entries must be valid URLs.`,
  )
  .refine(
    (schema) =>
      (schema["services"]?.options.links ?? []).every((link) =>
        isWebUrl(link.url),
      ),
    `The \`["services"]["options"]["links"]\` entries must be valid URLs.`,
  )
  // One cap per list: an if/else between them skips the second list whenever the first
  // exists, and names the wrong list in whichever message it does produce.
  .refine(
    (schema) => (schema["dns"]?.options.links ?? []).length <= 10,
    `The \`["dns"]["options"]["links"]\` list cannot have more than ten entries.`,
  )
  .refine(
    (schema) => (schema["services"]?.options.links ?? []).length <= 10,
    `The \`["services"]["options"]["links"]\` list cannot have more than ten entries.`,
  )

export type DomainConfigurationFileType = z.infer<
  typeof DomainConfigurationFile
>
