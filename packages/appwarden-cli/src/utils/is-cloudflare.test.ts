import { describe, expect, it } from "vitest"
import { isCloudflareResponse } from "./is-cloudflare"

const makeResponse = (headers: Record<string, string>): Response =>
  new Response(null, { headers: new Headers(headers) })

describe("isCloudflareResponse", () => {
  it("returns true when the server header is cloudflare", () => {
    const response = makeResponse({ server: "cloudflare" })
    expect(isCloudflareResponse(response)).toBe(true)
  })

  it("returns true when the server header has mixed case", () => {
    const response = makeResponse({ server: "Cloudflare" })
    expect(isCloudflareResponse(response)).toBe(true)
  })

  it("returns true when the cf-ray header is present", () => {
    const response = makeResponse({ "cf-ray": "abc123" })
    expect(isCloudflareResponse(response)).toBe(true)
  })

  it("returns true when both cloudflare headers are present", () => {
    const response = makeResponse({ server: "cloudflare", "cf-ray": "abc123" })
    expect(isCloudflareResponse(response)).toBe(true)
  })

  it("returns false for a non-cloudflare response", () => {
    const response = makeResponse({ server: "nginx" })
    expect(isCloudflareResponse(response)).toBe(false)
  })

  it("returns false when cloudflare headers are absent", () => {
    const response = makeResponse({ "content-type": "text/html" })
    expect(isCloudflareResponse(response)).toBe(false)
  })
})
