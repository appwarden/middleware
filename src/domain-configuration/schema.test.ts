import { describe, expect, it } from "vitest"
import YAML from "yaml"
import type { ZodType } from "zod"
import { ZodError } from "zod"
import defaultOptionsYml from "./fixtures/infrastructure-monitor-file/default-options.yml?raw"
import dnsOptionsYml from "./fixtures/infrastructure-monitor-file/dns-options.yml?raw"
import invalidHostnameYml from "./fixtures/infrastructure-monitor-file/invalid-hostname.yml?raw"
import ipRangeValidatorYml from "./fixtures/infrastructure-monitor-file/ip-range-validator.yml?raw"
import middlewareOptionsYml from "./fixtures/infrastructure-monitor-file/middleware-options.yml?raw"
import mismatchWebsiteYml from "./fixtures/infrastructure-monitor-file/mismatch-website.yml?raw"
import multipleYml from "./fixtures/infrastructure-monitor-file/multiple.yml?raw"
import simpleYml from "./fixtures/infrastructure-monitor-file/simple.yml?raw"
import tooManyLinksYml from "./fixtures/infrastructure-monitor-file/too-many-links.yml?raw"
import { monitorDNSProviders } from "./monitor-dns-providers"
import {
  ApiLockResponseSchema,
  ApiMiddlewareConfigSchema,
  BaseDomainConfigurationFile,
  DomainConfigurationFile,
  MonitorValidator,
  ServiceMiddlewareArraySchema,
  ServiceMiddlewareSchema,
} from "./schema"

// The CLI owns the YAML-reading step, so a fixture only has to reach the schema the way a
// written configuration file does. A malformed fixture fails the parse rather than throwing,
// which is the shape the schema's own safe-parse returns.
const parseYAML = async <S extends ZodType>(input: string, Schema: S) => {
  try {
    return Schema.safeParse(YAML.parse(input))
  } catch {
    return {
      success: false as const,
      error: new ZodError([
        {
          code: "custom" as const,
          path: ["bad_yaml"],
          message: "Could not parse configuration file as YAML",
        },
      ]),
    }
  }
}

const dnsRecord = {
  name: "test.appwarden.work",
  type: "AAAA",
  content: "123:123:123",
}

const serviceMonitor = {
  url: "test.appwarden.work",
  headers: [
    {
      name: "X-Appwarden",
      value: "true",
    },
  ],
  status: 200,
}

describe("ServiceMiddlewareSchema", () => {
  it("parses the options-wrapped website/api/bypass-paths shape", () => {
    expect(
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          "bypass-paths": ["/_next/static"],
          website: {
            "lock-page-slug": "/hello",
            "csp-mode": "report-only",
            "csp-directives": "{}",
          },
          api: {
            "base-paths": ["/api"],
            response: {
              status: 503,
              body: '{"error":"Service unavailable"}',
              headers: [{ name: "content-type", value: "application/json" }],
            },
          },
        },
      }),
    ).toEqual({
      url: "hello.com",
      options: {
        debug: false,
        "bypass-paths": ["/_next/static"],
        website: {
          "lock-page-slug": "/hello",
          "csp-mode": "report-only",
          "csp-directives": "{}",
        },
        api: {
          "base-paths": ["/api"],
          response: {
            status: 503,
            body: '{"error":"Service unavailable"}',
            headers: [{ name: "content-type", value: "application/json" }],
          },
        },
      },
    })
  })

  it("parses debug inside the options wrapper", () => {
    expect(
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          debug: true,
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toEqual({
      url: "hello.com",
      options: {
        debug: true,
        website: {
          "lock-page-slug": "/hello",
        },
      },
    })
  })

  it("transforms debug string values to boolean", () => {
    expect(
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          debug: "true",
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toEqual({
      url: "hello.com",
      options: {
        debug: true,
        website: {
          "lock-page-slug": "/hello",
        },
      },
    })

    expect(
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          debug: "false",
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toEqual({
      url: "hello.com",
      options: {
        debug: false,
        website: {
          "lock-page-slug": "/hello",
        },
      },
    })
  })

  it("rejects invalid debug string values", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          debug: "yes",
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toThrow()
  })

  it("rejects an invalid middleware url", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "not a valid domain",
        options: {
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toThrow()
  })

  it("rejects an absolute lock-page-slug", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          website: {
            "lock-page-slug": "https://evil.com",
          },
        },
      }),
    ).toThrow()
  })

  it("rejects a protocol-relative lock-page-slug", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          website: {
            "lock-page-slug": "//evil.com",
          },
        },
      }),
    ).toThrow()
  })

  it("normalizes lock-page-slug to start with a leading slash", () => {
    expect(
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          website: {
            "lock-page-slug": "maintenance",
          },
        },
      }),
    ).toEqual({
      url: "hello.com",
      options: {
        debug: false,
        website: {
          "lock-page-slug": "/maintenance",
        },
      },
    })
  })

  it("rejects bypass-paths that are not relative paths", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          "bypass-paths": ["https://evil.com"],
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toThrow()
  })

  it("rejects bypass-paths that do not start with /", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          "bypass-paths": ["health"],
          website: {
            "lock-page-slug": "/hello",
          },
        },
      }),
    ).toThrow()
  })

  it("rejects api base-paths that contain query or fragment characters", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          website: {
            "lock-page-slug": "/hello",
          },
          api: {
            "base-paths": ["/api?foo=bar"],
          },
        },
      }),
    ).toThrow()
  })

  it("rejects bypass-paths that contain wildcard patterns", () => {
    const parsed = ServiceMiddlewareSchema.safeParse({
      url: "hello.com",
      options: {
        "bypass-paths": ["/_next/static/*"],
        website: {
          "lock-page-slug": "/hello",
        },
      },
    })

    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.issues[0].message).toBe(
        'The path "/_next/static/*" and any subpaths are automatically matched. Do not use "*" wildcard patterns.',
      )
    }
  })

  it("rejects api base-paths that contain wildcard patterns", () => {
    const parsed = ServiceMiddlewareSchema.safeParse({
      url: "hello.com",
      options: {
        website: {
          "lock-page-slug": "/hello",
        },
        api: {
          "base-paths": ["/api/*"],
        },
      },
    })

    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.issues[0].message).toBe(
        'The path "/api/*" and any subpaths are automatically matched. Do not use "*" wildcard patterns.',
      )
    }
  })

  it("rejects unrecognized keys on the service middleware entry", () => {
    expect(() =>
      ServiceMiddlewareSchema.parse({
        url: "hello.com",
        options: {
          website: {
            "lock-page-slug": "/hello",
          },
        },
        extra: "not allowed",
      }),
    ).toThrow()
  })
})

describe("ServiceMiddlewareArraySchema", () => {
  it("parses an array of options-wrapped middleware entries", () => {
    expect(
      ServiceMiddlewareArraySchema.parse([
        {
          url: "hello.com",
          options: {
            debug: true,
            website: {
              "lock-page-slug": "/hello",
            },
          },
        },
      ]),
    ).toEqual([
      {
        url: "hello.com",
        options: {
          debug: true,
          website: {
            "lock-page-slug": "/hello",
          },
        },
      },
    ])
  })
})

describe("ApiLockResponseSchema", () => {
  it("parses an API lock response with default headers", () => {
    expect(
      ApiLockResponseSchema.parse({
        status: 503,
        body: '{"error":"Service unavailable"}',
      }),
    ).toEqual({
      status: 503,
      body: '{"error":"Service unavailable"}',
      headers: [],
    })
  })
})

describe("ApiMiddlewareConfigSchema", () => {
  it("parses API config with provided base-paths and default response", () => {
    expect(
      ApiMiddlewareConfigSchema.parse({
        "base-paths": ["/api"],
      }),
    ).toEqual({
      "base-paths": ["/api"],
      response: {
        status: 503,
        body: '{"error":"Service unavailable"}',
        headers: [],
      },
    })
  })

  it("parses API config without base-paths", () => {
    expect(
      ApiMiddlewareConfigSchema.parse({
        response: {
          status: 503,
          body: '{"error":"Service unavailable"}',
        },
      }),
    ).toEqual({
      response: {
        status: 503,
        body: '{"error":"Service unavailable"}',
        headers: [],
      },
    })
  })

  it("parses an empty base-paths array", () => {
    expect(
      ApiMiddlewareConfigSchema.parse({
        "base-paths": [],
      }),
    ).toEqual({
      "base-paths": [],
      response: {
        status: 503,
        body: '{"error":"Service unavailable"}',
        headers: [],
      },
    })
  })
})

describe("infrastructure-monitor-file", () => {
  it("should name services.monitors when it rejects a duplicate url", async () => {
    const parsed = await parseYAML(
      [
        "hostname: appwarden.work",
        "version: 1",
        "dns:",
        "  monitors:",
        "    - name: test.appwarden.work",
        "      type: AAAA",
        "      content: 123:123:123",
        "services:",
        "  monitors:",
        "    - url: test.appwarden.work",
        "      status: 200",
        "      headers: []",
        "    - url: test.appwarden.work",
        "      status: 200",
        "      headers: []",
        "",
      ].join("\n"),
      DomainConfigurationFile,
    )

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      'The `["services"]["monitors"]` includes a duplicate `url`.',
    )
  })

  it("should process valid config file", async () => {
    const parsed = await parseYAML(simpleYml, DomainConfigurationFile)

    expect((parsed as any).data).toStrictEqual({
      hostname: "appwarden.work",
      version: 1,
      dns: {
        options: {
          links: [],
          provider: "Unspecified",
        },
        monitors: [dnsRecord],
      },
      services: {
        options: {
          links: [],
        },
        middleware: [],
        monitors: [serviceMonitor],
      },
    })
  })

  it("should generate default options values", async () => {
    const parsed = await parseYAML(defaultOptionsYml, DomainConfigurationFile)

    expect((parsed as any).data).toMatchObject({
      hostname: "appwarden.work",
      version: 1,
      services: {
        options: { links: [] },
        monitors: [serviceMonitor],
      },
      dns: {
        options: { links: [], provider: monitorDNSProviders.Unspecified },
        monitors: [dnsRecord],
      },
    })
  })

  it("should process valid config file with dns options", async () => {
    const parsed = await parseYAML(dnsOptionsYml, DomainConfigurationFile)

    expect((parsed as any).data).toStrictEqual({
      hostname: "appwarden.work",
      version: 1,
      dns: {
        options: {
          links: [],
          provider: "Unspecified",
        },
        monitors: [dnsRecord],
      },
      services: {
        options: {
          links: [],
        },
        middleware: [],
        monitors: [serviceMonitor],
      },
    })
  })

  it("should process valid config file with middleware options", async () => {
    const parsed = await parseYAML(
      middlewareOptionsYml,
      BaseDomainConfigurationFile,
    )

    expect((parsed as any).data).toStrictEqual({
      hostname: "appwarden.work",
      version: 1,
      services: {
        options: { links: [] },
        monitors: [],
        middleware: [
          {
            url: "test.appwarden.work",
            options: {
              debug: false,
              "bypass-paths": ["/health"],
              website: {
                "lock-page-slug": "/something",
                "csp-mode": "enforced",
                "csp-directives": {
                  "script-src": [
                    "self",
                    "unsafe-inline",
                    "unsafe-eval",
                    "https://cdn.jsdelivr.net",
                  ],
                },
              },
              api: {
                "base-paths": ["/api"],
                response: {
                  status: 503,
                  body: '{"error":"Service unavailable"}',
                  headers: [
                    { name: "content-type", value: "application/json" },
                  ],
                },
              },
            },
          },
        ],
      },
    })
  })

  it("should reject middleware website keys placed directly under options", async () => {
    const yamlContent = `hostname: appwarden.cc
version: 1
services:
  monitors:
    - url: appwarden.cc
      status: 200
      headers: []
  middleware:
    - url: appwarden.cc
      options:
        lock-page-slug: /maintenance
        csp-mode: report-onlyyy
        csp-directives:
          script-src:
            - self
            - "{{nonce}}"`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
  })

  it("should fail on multiple config file", async () => {
    const parsed = await parseYAML(multipleYml, DomainConfigurationFile)

    expect((parsed as any).error.issues[0]).toMatchObject({
      message: "Invalid input: expected object, received array",
    })
  })

  it("should fail if website url doesn't match hostname", async () => {
    const parsed = await parseYAML(mismatchWebsiteYml, DomainConfigurationFile)

    expect((parsed as any).error.issues[0]).toMatchObject({
      message:
        'One of the `service["url"]`\'s is not a valid subdomain of `hostname`.',
    })
  })

  it("should fail if hostname is invalid", async () => {
    const parsed = await parseYAML(invalidHostnameYml, DomainConfigurationFile)

    expect((parsed as any).error.issues[0]).toMatchObject({
      message: "`hostname` must be a valid domain",
    })
  })

  it("should fail if too many links are provided", async () => {
    const parsed = await parseYAML(tooManyLinksYml, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      'The `["dns"]["options"]["links"]` list cannot have more than ten entries.',
    )
  })

  it("should fail if too many services links are provided alongside a dns block", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
dns:
  monitors:
    - name: test.appwarden.work
      type: AAAA
      content: 123:123:123
services:
  monitors:
    - url: test.appwarden.work
      status: 200
      headers: []
  options:
    links:
${Array.from(
  { length: 11 },
  () => "      - label: some link\n        url: https://test.com",
).join("\n")}`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      'The `["services"]["options"]["links"]` list cannot have more than ten entries.',
    )
  })

  it("should reject a link that is not a web url", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
dns:
  monitors:
    - name: test.appwarden.work
      type: AAAA
      content: 123:123:123
  options:
    links:
      - label: some link
        url: javascript:alert(1)`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      'The `["dns"]["options"]["links"]` entries must be valid URLs.',
    )
  })

  it("should accept a link with a port, path and query string", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
dns:
  monitors:
    - name: test.appwarden.work
      type: AAAA
      content: 123:123:123
  options:
    links:
      - label: some link
        url: https://test.com:8443/docs?page=2`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(true)
  })

  it("should reject a service url that only ends with the hostname", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
services:
  monitors:
    - url: notappwarden.work
      status: 200
      headers: []`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      `One of the \`service["url"]\`'s is not a valid subdomain of \`hostname\`.`,
    )
  })

  it("should reject a dns record name that only ends with the hostname", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
dns:
  monitors:
    - name: notappwarden.work
      type: AAAA
      content: 123:123:123`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(false)
    expect((parsed as any).error.issues.map((i: any) => i.message)).toContain(
      `One of the \`dns["monitors"]["name"]\`'s is not a valid subdomain of \`hostname\`.`,
    )
  })

  it("should accept the hostname itself and a subdomain", async () => {
    const yamlContent = `hostname: appwarden.work
version: 1
services:
  monitors:
    - url: appwarden.work
      status: 200
      headers: []
    - url: test.appwarden.work
      status: 200
      headers: []`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(true)
  })

  it("should process valid config file with cidr-block validator", async () => {
    const parsed = await parseYAML(ipRangeValidatorYml, DomainConfigurationFile)

    expect((parsed as any).data).toMatchObject({
      hostname: "appwarden.work",
      version: 1,
      dns: {
        options: {
          provider: "Cloudflare",
          links: [],
        },
        monitors: [
          {
            name: "test.appwarden.work",
            type: "A",
            content: "192.168.1.0/24",
            validator: MonitorValidator.cidrBlock,
          },
        ],
      },
      services: {
        options: {
          links: [],
        },
        middleware: [],
        monitors: [
          {
            url: "test.appwarden.work",
            status: 200,
            headers: [
              {
                name: "X-Appwarden",
                value: "true",
              },
            ],
          },
        ],
      },
    })
  })

  it("should strip unrecognized top-level keys", async () => {
    const yamlContent = `hostname: appwarden.cc
version: 1
extra_key: not allowed
services:
  monitors:
    - url: appwarden.cc
      status: 200
      headers: []`

    const parsed = await parseYAML(yamlContent, DomainConfigurationFile)

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toEqual({
        hostname: "appwarden.cc",
        version: 1,
        services: {
          options: { links: [] },
          monitors: [
            {
              url: "appwarden.cc",
              status: 200,
              headers: [],
            },
          ],
          middleware: [],
        },
      })
    }
  })
})
