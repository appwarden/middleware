import fs from "fs"
import { afterEach, describe, expect, it, vi } from "vitest"
import YAML from "yaml"
// The schema for the file this command writes, from the package that publishes it. Both live in
// this repository, and a release of the CLI ships a JSON Schema generated from the same source,
// so a divergence between the two is a bug in one of them, not a compatibility question.
import { DomainConfigurationFile } from "../../../../../packages/appwarden-lock/src/domain-configuration/schema"
import * as utils from "../../utils"
import { syncCommand } from "./sync"

vi.mock("../../utils/sleep", () => ({
  sleep: vi.fn().mockResolvedValue(undefined),
}))

describe("syncCommand", () => {
  const mockConsoleLog = vi.spyOn(console, "log").mockImplementation(() => {})
  const mockConsoleError = vi
    .spyOn(console, "error")
    .mockImplementation(() => {})
  const mockMkdirSync = vi
    .spyOn(fs, "mkdirSync")
    .mockImplementation(() => undefined)
  const mockWriteFileSync = vi
    .spyOn(fs, "writeFileSync")
    .mockImplementation(() => {})
  const mockReaddirSync = vi
    .spyOn(fs, "readdirSync")
    // @ts-expect-error this works fine
    .mockReturnValue(["example-com.yml"])
  const mockExistsSync = vi.spyOn(fs, "existsSync").mockReturnValue(true)
  vi.spyOn(fs, "readFileSync").mockReturnValue("")
  const mockGetDNSRecords = vi
    .spyOn(utils, "getDNSRecords")
    .mockResolvedValue([])

  // Mock for Vercel DNS records
  const mockVercelDNSRecords = [
    { name: "example.com", type: "A", content: "76.76.21.142" },
    { name: "example.com", type: "A", content: "66.33.60.67" },
    { name: "example.com", type: "NS", content: "ns1.vercel-dns.com" },
    { name: "example.com", type: "NS", content: "ns2.vercel-dns.com" },
    {
      name: "example.com",
      type: "TXT",
      content: '"example-domain-verification=abc123"',
    },
  ]
  const mockFetch = vi.spyOn(global, "fetch").mockResolvedValue({
    headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
  } as Response)

  afterEach(() => {
    mockFetch.mockClear().mockResolvedValue({
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    } as Response)
    mockGetDNSRecords.mockClear().mockResolvedValue([])
    mockExistsSync.mockClear().mockReturnValue(true)
    mockMkdirSync.mockClear()
    // @ts-expect-error this works fine
    mockReaddirSync.mockClear().mockReturnValue(["example-com.yml"])
    mockConsoleLog.mockClear()
    mockConsoleError.mockClear()
    mockWriteFileSync.mockClear()
  })

  it("should create .appwarden directory and domain configuration files", async () => {
    await syncCommand.action({ domain: ["example.com"] })

    expect(mockMkdirSync).toHaveBeenCalledWith("./.appwarden", {
      recursive: true,
    })
    expect(mockMkdirSync).toHaveBeenCalledWith("./.appwarden/domains", {
      recursive: true,
    })
    expect(mockWriteFileSync).toHaveBeenCalledWith(
      "./.appwarden/domains/example-com.yml",
      expect.stringContaining("hostname: example.com"),
    )
    const [, fileContent] = mockWriteFileSync.mock.calls[0] as [string, string]
    expect(
      fileContent.startsWith(
        "# yaml-language-server: $schema=https://unpkg.com/appwarden/build/domain-configuration-file.json",
      ),
    ).toBe(true)
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining("Created an .appwarden folder"),
    )
  })

  it("should accept multiple domains from a single -d option", async () => {
    mockGetDNSRecords
      .mockResolvedValueOnce([
        { name: "example.com", type: "A", content: "192.0.2.1" },
      ])
      .mockResolvedValueOnce([
        { name: "other.com", type: "A", content: "192.0.2.2" },
      ])

    await syncCommand.action({ domain: ["example.com", "other.com"] })

    expect(mockWriteFileSync).toHaveBeenCalledWith(
      "./.appwarden/domains/example-com.yml",
      expect.stringContaining("hostname: example.com"),
    )
    expect(mockWriteFileSync).toHaveBeenCalledWith(
      "./.appwarden/domains/other-com.yml",
      expect.stringContaining("hostname: other.com"),
    )
  })

  it("should handle invalid domain", async () => {
    const mockGetDomainMetadata = vi
      .spyOn(utils, "getDomainMetadata")
      .mockReturnValue(false)

    // The runner reports the thrown message and sets the exit code, so the command
    // itself stays silent rather than printing the same line twice.
    await expect(
      syncCommand.action({ domain: ["invalid-domain"] }),
    ).rejects.toThrow("Invalid domain: invalid-domain")
    expect(mockConsoleError).not.toHaveBeenCalled()

    mockGetDomainMetadata.mockRestore()
  })

  it("should log finished scaffolding with no domains", async () => {
    await syncCommand.action({})

    // Verify that directories are created even with no domains
    expect(mockMkdirSync).toHaveBeenCalledWith("./.appwarden", {
      recursive: true,
    })
    expect(mockMkdirSync).toHaveBeenCalledWith("./.appwarden/domains", {
      recursive: true,
    })
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining("Created an .appwarden folder"),
    )
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining("To monitor a domain with Appwarden"),
    )
  })

  it("should create domain configuration with Vercel CIDR blocks when --vercel option is used", async () => {
    // Set up the mock to return Vercel DNS records
    mockGetDNSRecords.mockResolvedValueOnce(mockVercelDNSRecords)

    // Call the action with the vercel option
    await syncCommand.action({ domain: ["example.com"], vercel: true })

    // Verify that the console log shows the Vercel message for the correct domain
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining(
        "Adding Vercel-specific dynamic IP monitoring with CIDR block validation for example.com",
      ),
    )

    // Verify that the file was written with the expected content
    expect(mockWriteFileSync).toHaveBeenCalledWith(
      "./.appwarden/domains/example-com.yml",
      expect.stringContaining("validator: cidr-block"),
    )

    // Verify that the file contains the Vercel CIDR blocks
    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    // Check for CIDR blocks in the content
    expect(fileContent).toContain("76.76.21.0/24")
    expect(fileContent).toContain("66.33.60.0/24")

    // Check that the validator is set to cidr-block
    expect(fileContent).toMatch(/validator: cidr-block/)

    // Verify that inline comments are present (not as YAML properties)
    expect(fileContent).toContain("# Vercel uses dynamic IP addresses")
    expect(fileContent).toContain("# CIDR range for")
    // Ensure comments are NOT YAML properties
    expect(fileContent).not.toContain("comment:")
    expect(fileContent).not.toContain("comment: Vercel")
  })

  it("should auto-detect Vercel and use CIDR blocks when A records are in Vercel IP ranges", async () => {
    // Set up the mock to return Vercel DNS records WITHOUT using the --vercel flag
    mockGetDNSRecords.mockResolvedValueOnce(mockVercelDNSRecords)

    // Call the action WITHOUT the vercel option
    await syncCommand.action({ domain: ["example.com"] })

    // Verify that the console log shows the auto-detection message for the correct domain
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining(
        "Detected Vercel infrastructure for example.com - automatically enabling CIDR block validation",
      ),
    )

    // Verify that the file was written with CIDR validation
    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    // Check for CIDR blocks in the content
    expect(fileContent).toContain("76.76.21.0/24")
    expect(fileContent).toContain("66.33.60.0/24")

    // Check that the validator is set to cidr-block
    expect(fileContent).toMatch(/validator: cidr-block/)

    // Verify that inline comments are present
    expect(fileContent).toContain("# Vercel uses dynamic IP addresses")
  })

  it("should NOT use Vercel CIDR blocks when A records are NOT in Vercel IP ranges", async () => {
    // Clear mock to avoid interference from previous tests
    mockConsoleLog.mockClear()

    // Set up the mock to return non-Vercel DNS records
    const nonVercelDNSRecords = [
      { name: "example.com", type: "A", content: "192.0.2.1" }, // Non-Vercel IP
      { name: "example.com", type: "NS", content: "ns1.example.com" },
    ]
    mockGetDNSRecords.mockResolvedValueOnce(nonVercelDNSRecords)

    // Call the action WITHOUT the vercel option
    await syncCommand.action({ domain: ["example.com"] })

    // Verify that the auto-detection message was NOT shown
    expect(mockConsoleLog).not.toHaveBeenCalledWith(
      expect.stringContaining("Detected Vercel infrastructure"),
    )

    // Verify that the file was written with the actual IP (not CIDR)
    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    // Should contain the actual IP, not CIDR blocks
    expect(fileContent).toContain("192.0.2.1")
    expect(fileContent).not.toContain("validator: cidr-block")
  })

  it("should keep the configuration file it writes for example.com", async () => {
    // `example.com` is the domain the CLI tells new users to try, and its
    // configuration file used to be deleted as a leftover tutorial artifact.
    mockGetDNSRecords.mockResolvedValueOnce([
      { name: "example.com", type: "A", content: "192.0.2.1" },
    ])
    const mockUnlinkSync = vi
      .spyOn(fs, "unlinkSync")
      .mockImplementation(() => {})

    await syncCommand.action({ domain: ["example.com"] })

    expect(mockWriteFileSync).toHaveBeenCalledWith(
      "./.appwarden/domains/example-com.yml",
      expect.stringContaining("hostname: example.com"),
    )
    expect(mockUnlinkSync).not.toHaveBeenCalled()

    mockUnlinkSync.mockRestore()
  })

  it("should handle case where domains directory doesn't exist during logging", async () => {
    // Reset the mock to clear previous calls
    mockReaddirSync.mockClear()
    // Mock existsSync to return false only for the domains directory
    mockExistsSync.mockImplementation((path) => {
      if (path === ".appwarden/domains") {
        return false
      }
      return true
    })

    await syncCommand.action({})

    // Should still create directories
    expect(mockMkdirSync).toHaveBeenCalledWith("./.appwarden/domains", {
      recursive: true,
    })
    // Should not call readdirSync when directory doesn't exist
    expect(mockReaddirSync).not.toHaveBeenCalled()
    // Should still log the scaffolding message
    expect(mockConsoleLog).toHaveBeenCalledWith(
      expect.stringContaining("Created an .appwarden folder"),
    )

    mockExistsSync.mockReturnValue(true)
  })

  it("should preserve middleware configuration when updating specific domains", async () => {
    const existingConfig = `
hostname: example.com
version: 1
dns:
  options:
    links:
      - label: DNS Dashboard
        url: https://dns.example.com
  monitors:
    - name: example.com
      type: A
      content: 192.0.2.1
    - name: api.example.com
      type: A
      content: 192.0.2.2
services:
  options:
    links:
      - label: Dashboard
        url: https://dashboard.example.com
  monitors:
    - url: example.com
      status: 200
      headers:
        - name: content-type
          value: text/html
    - url: api.example.com
      status: 200
      headers:
        - name: content-type
          value: application/json
  middleware:
    - url: example.com
      options:
        lock-page-slug: /locked
        csp-mode: enforced
`

    // Mock reading the existing file
    const mockReadFileSync = vi
      .spyOn(fs, "readFileSync")
      .mockReturnValue(existingConfig)

    // Mock existsSync to return true for the config file
    mockExistsSync.mockReturnValue(true)

    // Set up DNS records for the new domain
    mockGetDNSRecords.mockResolvedValue([
      { name: "example.com", type: "A", content: "192.0.2.10" },
    ])

    // Run sync with only example.com (not api.example.com)
    await syncCommand.action({ domain: ["example.com"] })

    // Get the written content
    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    // Verify middleware is preserved
    expect(fileContent).toContain("middleware:")
    expect(fileContent).toContain("lock-page-slug: /locked")
    expect(fileContent).toContain("csp-mode: enforced")

    // Verify dns options are preserved
    expect(fileContent).toContain("DNS Dashboard")
    expect(fileContent).toContain("https://dns.example.com")

    // Verify website options are preserved
    expect(fileContent).toContain("https://dashboard.example.com")

    // Verify api.example.com monitors are preserved (not in the -d list)
    expect(fileContent).toContain("api.example.com")

    mockReadFileSync.mockRestore()
  })

  it("should only update DNS and website monitors for specified domains", async () => {
    const existingConfig = `
hostname: example.com
version: 1
dns:
  monitors:
    - name: example.com
      type: A
      content: 192.0.2.1
    - name: api.example.com
      type: A
      content: 192.0.2.2
    - name: cdn.example.com
      type: CNAME
      content: cdn.cloudflare.net
services:
  monitors:
    - url: example.com
      status: 200
      headers: []
    - url: api.example.com
      status: 200
      headers: []
    - url: cdn.example.com
      status: 200
      headers: []
`

    const mockReadFileSync = vi
      .spyOn(fs, "readFileSync")
      .mockReturnValue(existingConfig)
    mockExistsSync.mockReturnValue(true)

    // Set up DNS records for only example.com
    mockGetDNSRecords.mockResolvedValue([
      { name: "example.com", type: "A", content: "192.0.2.100" }, // New IP
    ])

    // Run sync with only example.com
    await syncCommand.action({ domain: ["example.com"] })

    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    // Verify example.com DNS was updated
    expect(fileContent).toContain("192.0.2.100")

    // Verify api.example.com DNS was preserved
    expect(fileContent).toContain("api.example.com")
    expect(fileContent).toContain("192.0.2.2")

    // Verify cdn.example.com DNS was preserved
    expect(fileContent).toContain("cdn.example.com")
    expect(fileContent).toContain("cdn.cloudflare.net")

    mockReadFileSync.mockRestore()
  })

  it("should add a minimal middleware entry for a new non-Cloudflare website", async () => {
    mockExistsSync.mockImplementation((path) => {
      if (typeof path === "string" && path.endsWith("example-com.yml")) {
        return false
      }
      return true
    })
    mockFetch.mockResolvedValueOnce({
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    } as Response)
    mockGetDNSRecords.mockResolvedValueOnce([
      { name: "example.com", type: "A", content: "192.0.2.1" },
    ])

    await syncCommand.action({ domain: ["example.com"] })

    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    expect(fileContent).toContain("middleware:")
    expect(fileContent).toContain("website:")
    expect(fileContent).toContain("url: example.com")
    expect(fileContent).toContain("lock-page-slug: /maintenance")
    expect(fileContent).toContain("csp-mode: report-only")
    expect(fileContent).toContain("csp-directives:")
    expect(fileContent).toContain("script-src:")
    expect(fileContent).toContain("- self")
    expect(fileContent).not.toContain("{{nonce}}")

    mockExistsSync.mockReturnValue(true)
  })

  it("should include a nonce directive for Cloudflare-hosted websites", async () => {
    mockExistsSync.mockImplementation((path) => {
      if (typeof path === "string" && path.endsWith("example-com.yml")) {
        return false
      }
      return true
    })
    mockFetch.mockResolvedValueOnce({
      headers: new Headers({
        "content-type": "text/html; charset=utf-8",
        "cf-ray": "abc123",
      }),
    } as Response)
    mockGetDNSRecords.mockResolvedValueOnce([
      { name: "example.com", type: "A", content: "192.0.2.1" },
    ])

    await syncCommand.action({ domain: ["example.com"] })

    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    expect(fileContent).toContain("middleware:")
    expect(fileContent).toContain("website:")
    expect(fileContent).toContain("url: example.com")
    expect(fileContent).toContain("script-src:")
    expect(fileContent).toContain("- self")
    expect(fileContent).toContain("{{nonce}}")

    mockExistsSync.mockReturnValue(true)
  })

  it("should add a middleware entry without nonce when the website fetch fails", async () => {
    mockExistsSync.mockImplementation((path) => {
      if (typeof path === "string" && path.endsWith("example-com.yml")) {
        return false
      }
      return true
    })
    mockFetch.mockRejectedValueOnce(new Error("Network error"))
    mockGetDNSRecords.mockResolvedValueOnce([
      { name: "example.com", type: "A", content: "192.0.2.1" },
    ])

    await syncCommand.action({ domain: ["example.com"] })

    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    expect(fileContent).toContain("middleware:")
    expect(fileContent).toContain("website:")
    expect(fileContent).toContain("url: example.com")
    expect(fileContent).toContain("lock-page-slug: /maintenance")
    expect(fileContent).not.toContain("{{nonce}}")

    mockExistsSync.mockReturnValue(true)
  })

  it("should refuse to overwrite a configuration it cannot read", async () => {
    const brokenConfig = "hostname: [unterminated"
    vi.spyOn(fs, "readFileSync").mockReturnValueOnce(brokenConfig)
    mockExistsSync.mockReturnValue(true)

    // The old behaviour warned and then wrote a fresh file over the user's config. The path is
    // in the message because the file is what has to be fixed.
    await expect(
      syncCommand.action({ domain: ["example.com"] }),
    ).rejects.toThrow("./.appwarden/domains/example-com.yml")
    expect(mockWriteFileSync).not.toHaveBeenCalled()
  })

  it("should write a configuration the published schema accepts", async () => {
    // No existing file: this test is about the file `sync` produces, and with `existsSync`
    // returning false the command never reads one.
    mockExistsSync.mockReturnValue(false)
    mockGetDNSRecords.mockResolvedValueOnce([
      { name: "example.com", type: "A", content: "192.0.2.1" },
      { name: "www.example.com", type: "CNAME", content: "example.com" },
    ])

    await syncCommand.action({ domain: ["example.com", "www.example.com"] })

    const [, fileContent] = mockWriteFileSync.mock.calls[0] as [string, string]
    const result = DomainConfigurationFile.safeParse(YAML.parse(fileContent))

    // `sync` generates the file the schema describes, and the schema is what the Appwarden bot
    // and the dashboard validate against — a field added here and not there breaks consumers
    // with no failure in this repository otherwise.
    expect(result.success ? [] : result.error.issues).toEqual([])

    mockExistsSync.mockReturnValue(true)
  })

  it("should not modify an existing middleware entry", async () => {
    const existingConfig = `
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
  middleware:
    - url: example.com
      options:
        lock-page-slug: /custom-lock
        csp-mode: enforced
`

    const mockReadFileSync = vi
      .spyOn(fs, "readFileSync")
      .mockReturnValue(existingConfig)
    mockExistsSync.mockReturnValue(true)
    mockFetch.mockResolvedValueOnce({
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    } as Response)
    mockGetDNSRecords.mockResolvedValue([
      { name: "example.com", type: "A", content: "192.0.2.1" },
    ])

    await syncCommand.action({ domain: ["example.com"] })

    const lastCallArgs =
      mockWriteFileSync.mock.calls[mockWriteFileSync.mock.calls.length - 1]
    const fileContent = lastCallArgs[1] as string

    expect(fileContent).toContain("lock-page-slug: /custom-lock")
    expect(fileContent).toContain("csp-mode: enforced")
    expect(fileContent).not.toContain("lock-page-slug: /maintenance")
    expect(fileContent).not.toContain("csp-mode: report-only")

    mockReadFileSync.mockRestore()
  })
})
