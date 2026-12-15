import fs from "fs"
import { describe, expect, it, vi } from "vitest"
import { buildInitCommand, getDomainViews } from "./domains-view"

describe("getDomainViews", () => {
  const mockReaddirSync = vi.spyOn(fs, "readdirSync")
  const mockReadFileSync = vi.spyOn(fs, "readFileSync")
  const mockExistsSync = vi.spyOn(fs, "existsSync")

  it("should return empty array when domains directory does not exist", () => {
    mockExistsSync.mockReturnValue(false)
    const views = getDomainViews()
    expect(views).toEqual([])
  })

  it("should parse domain configurations and return views", () => {
    mockExistsSync.mockReturnValue(true)
    // @ts-expect-error this works fine
    mockReaddirSync.mockReturnValue(["example-com.yml"])
    mockReadFileSync.mockReturnValue(`
hostname: example.com
version: 1
dns:
  monitors:
    - name: example.com
      type: A
      content: 192.0.2.1
services:
  monitors:
    - url: example.com
      status: 200
      headers:
        - name: content-type
          value: text/html
    - url: www.example.com
      status: 200
      headers: []
  middleware:
    - url: example.com
      options:
        website:
          lock-page-slug: /locked
          csp-mode: enforced
    - url: www.example.com
      options:
        bypass-paths:
          - /api
        api:
          base-paths:
            - /api
          response:
            status: 503
            body: '{"error":"Service unavailable"}'
            headers:
              - name: content-type
                value: application/json
`)

    const views = getDomainViews()

    expect(views).toHaveLength(1)
    expect(views[0].hostname).toBe("example.com")
    expect(views[0].dnsRecordCount).toBe(1)
    expect(views[0].services).toHaveLength(2)

    const firstWebsite = views[0].services[0]
    expect(firstWebsite.url).toBe("example.com")
    expect(firstWebsite.recordCount).toBe(1)
    expect(firstWebsite.middlewareConfigured).toBe(true)
    expect(firstWebsite.cspConfigured).toBe(true)
    expect(firstWebsite.lockPageSlug).toBe("/locked")
    expect(firstWebsite.apiConfigured).toBe(false)
    expect(firstWebsite.bypassPaths).toEqual([])
    expect(firstWebsite.apiBasePaths).toEqual([])

    const secondWebsite = views[0].services[1]
    expect(secondWebsite.url).toBe("www.example.com")
    expect(secondWebsite.recordCount).toBe(0)
    expect(secondWebsite.middlewareConfigured).toBe(true)
    expect(secondWebsite.cspConfigured).toBe(false)
    expect(secondWebsite.lockPageSlug).toBeUndefined()
    expect(secondWebsite.apiConfigured).toBe(true)
    expect(secondWebsite.bypassPaths).toEqual(["/api"])
    expect(secondWebsite.apiBasePaths).toEqual(["/api"])
  })

  it("should filter by hostname when provided", () => {
    mockExistsSync.mockReturnValue(true)
    // @ts-expect-error this works fine
    mockReaddirSync.mockReturnValue(["example-com.yml", "other-com.yml"])
    mockReadFileSync.mockImplementation((path) => {
      if (path.toString().includes("example-com")) {
        return "hostname: example.com\nversion: 1\ndns:\n  monitors: []\nservices:\n  monitors: []"
      }
      return "hostname: other.com\nversion: 1\ndns:\n  monitors: []\nservices:\n  monitors: []"
    })

    const views = getDomainViews("example.com")

    expect(views).toHaveLength(1)
    expect(views[0].hostname).toBe("example.com")
  })

  it("should return empty array when no matching hostname found", () => {
    mockExistsSync.mockReturnValue(true)
    // @ts-expect-error this works fine
    mockReaddirSync.mockReturnValue(["example-com.yml"])
    mockReadFileSync.mockReturnValue(
      "hostname: example.com\nversion: 1\ndns:\n  monitors: []\nservices:\n  monitors: []",
    )

    const views = getDomainViews("nonexistent.com")
    expect(views).toEqual([])
  })
})

describe("buildInitCommand", () => {
  it("should build sync command with all hostnames and website urls except example.com", () => {
    const views = [
      {
        hostname: "example.com",
        dnsRecordCount: 1,
        services: [
          {
            url: "example.com",
            recordCount: 1,
            middlewareConfigured: false,
            cspConfigured: false,
            lockPageSlug: undefined,
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
          {
            url: "www.example.com",
            recordCount: 0,
            middlewareConfigured: false,
            cspConfigured: false,
            lockPageSlug: undefined,
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
        ],
      },
    ]

    const cmd = buildInitCommand(views)
    expect(cmd).toBe("appwarden sync -d www.example.com")
  })

  it("should build sync command with all hostnames and website urls", () => {
    const views = [
      {
        hostname: "appwarden.cc",
        dnsRecordCount: 1,
        services: [
          {
            url: "appwarden.cc",
            recordCount: 1,
            middlewareConfigured: false,
            cspConfigured: false,
            lockPageSlug: undefined,
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
          {
            url: "www.appwarden.cc",
            recordCount: 0,
            middlewareConfigured: false,
            cspConfigured: false,
            lockPageSlug: undefined,
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
        ],
      },
    ]

    const cmd = buildInitCommand(views)
    expect(cmd).toBe("appwarden sync -d appwarden.cc -d www.appwarden.cc")
  })
})
