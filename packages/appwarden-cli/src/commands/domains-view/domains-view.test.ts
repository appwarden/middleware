import fs from "fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { domainsViewCommand, printTree } from "./domains-view"

describe("printTree", () => {
  it("should render correct tree structure for last website without vertical continuation", () => {
    const mockConsoleLog = vi.spyOn(console, "log").mockImplementation(() => {})

    const views = [
      {
        hostname: "appwarden.online",
        dnsRecordCount: 4,
        services: [
          {
            url: "appwarden.online",
            recordCount: 6,
            middlewareConfigured: true,
            cspConfigured: true,
            lockPageSlug: "/maintenance",
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
          {
            url: "edge-config.appwarden.online",
            recordCount: 6,
            middlewareConfigured: true,
            cspConfigured: true,
            lockPageSlug: "/maintenance",
            apiConfigured: false,
            bypassPaths: [],
            apiBasePaths: [],
          },
        ],
      },
    ]

    printTree(views)

    expect(mockConsoleLog).toHaveBeenCalledWith(
      "\u2514\u2500\u2500 appwarden.online",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "    \u2514\u2500\u2500 DNS records: 4",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u251c\u2500\u2500 appwarden.online",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2502   \u251c\u2500\u2500 Records: 6",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2502   \u2514\u2500\u2500 Middleware: yes",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2502       \u251c\u2500\u2500 CSP: yes",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2502       \u2514\u2500\u2500 Lock page: /maintenance",
    )

    // Last website should not have vertical continuation line from website level
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2514\u2500\u2500 edge-config.appwarden.online",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "            \u251c\u2500\u2500 Records: 6",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "            \u2514\u2500\u2500 Middleware: yes",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "                \u251c\u2500\u2500 CSP: yes",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "                \u2514\u2500\u2500 Lock page: /maintenance",
    )

    mockConsoleLog.mockRestore()
  })

  it("should render single website without middleware correctly", () => {
    const mockConsoleLog = vi.spyOn(console, "log").mockImplementation(() => {})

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
        ],
      },
    ]

    printTree(views)

    expect(mockConsoleLog).toHaveBeenCalledWith(
      "\u2514\u2500\u2500 example.com",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "    \u2514\u2500\u2500 DNS records: 1",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "        \u2514\u2500\u2500 example.com",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "            \u251c\u2500\u2500 Records: 1",
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      "            \u2514\u2500\u2500 Middleware: no",
    )

    mockConsoleLog.mockRestore()
  })
})

describe("domainsViewCommand", () => {
  const mockExistsSync = vi.spyOn(fs, "existsSync")
  const mockReaddirSync = vi.spyOn(fs, "readdirSync")
  const mockReadFileSync = vi.spyOn(fs, "readFileSync")
  // Created per test: the printTree tests above restore console.log, which would
  // detach a spy created once for the whole file.
  let mockConsoleLog: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    mockConsoleLog = vi
      .spyOn(console, "log")
      .mockImplementation(() => {}) as unknown as ReturnType<typeof vi.spyOn>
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
      headers: []
`)
  })

  afterEach(() => {
    mockConsoleLog.mockRestore()
  })

  it("should print only JSON when --json is set", async () => {
    await domainsViewCommand.action({ json: true })

    const output = mockConsoleLog.mock.calls[0][0] as string
    const parsed = JSON.parse(output) as { hostname: string }[]

    expect(parsed).toHaveLength(1)
    expect(parsed[0].hostname).toBe("example.com")
    // The human-facing hints below the tree would break a JSON consumer.
    expect(mockConsoleLog).toHaveBeenCalledTimes(1)
  })

  it("should print an empty JSON array when nothing is configured", async () => {
    mockReaddirSync.mockReturnValue([])

    await domainsViewCommand.action({ json: true })

    expect(mockConsoleLog).toHaveBeenCalledWith("[]")
  })

  it("should filter by the hostname argument", async () => {
    await domainsViewCommand.action({ hostname: "other.com", json: true })

    expect(mockConsoleLog).toHaveBeenCalledWith("[]")
  })

  it("should name the hostname when the filter matches nothing", async () => {
    await domainsViewCommand.action({ hostname: "other.com" })

    expect(mockConsoleLog).toHaveBeenCalledWith(
      "[@appwarden] No configuration found for other.com in .appwarden/domains",
    )
  })

  it("should keep the repository-wide message when no hostname was given", async () => {
    mockReaddirSync.mockReturnValue([])

    await domainsViewCommand.action({})

    expect(mockConsoleLog).toHaveBeenCalledWith(
      "[@appwarden] No domain configurations found in .appwarden/domains",
    )
  })

  it("should describe the tree as a summary in complete sentences", async () => {
    await domainsViewCommand.action({})

    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining(
        "This is a summary of your domain configuration files",
      ),
    )
  })
})
