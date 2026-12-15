import { describe, expect, it } from "vitest"
import { hasVercelIPs, isIpInCIDRBlock, isVercelIP } from "./is-vercel-ip"

describe("isIpInCIDRBlock", () => {
  it("should return true for IP within CIDR range", () => {
    expect(isIpInCIDRBlock("192.168.1.5", "192.168.1.0/24")).toBe(true)
    expect(isIpInCIDRBlock("192.168.1.255", "192.168.1.0/24")).toBe(true)
    expect(isIpInCIDRBlock("192.168.1.0", "192.168.1.0/24")).toBe(true)
  })

  it("should return false for IP outside CIDR range", () => {
    expect(isIpInCIDRBlock("192.168.2.5", "192.168.1.0/24")).toBe(false)
    expect(isIpInCIDRBlock("192.169.1.5", "192.168.1.0/24")).toBe(false)
  })

  it("should return false for invalid IP", () => {
    expect(isIpInCIDRBlock("invalid-ip", "192.168.1.0/24")).toBe(false)
  })

  it("should return false for invalid CIDR", () => {
    expect(isIpInCIDRBlock("192.168.1.5", "invalid-cidr")).toBe(false)
  })
})

describe("isVercelIP", () => {
  it("should return true for known Vercel IPs", () => {
    // Test IPs from the known Vercel CIDR blocks
    expect(isVercelIP("76.76.21.1")).toBe(true)
    expect(isVercelIP("76.76.21.142")).toBe(true)
    expect(isVercelIP("76.76.21.255")).toBe(true)
    expect(isVercelIP("66.33.60.1")).toBe(true)
    expect(isVercelIP("66.33.60.67")).toBe(true)
    expect(isVercelIP("216.230.84.50")).toBe(true)
    expect(isVercelIP("198.169.2.100")).toBe(true)
    expect(isVercelIP("64.29.17.50")).toBe(true)
    expect(isVercelIP("198.169.1.50")).toBe(true)
    expect(isVercelIP("64.239.109.50")).toBe(true)
  })

  it("should return false for non-Vercel IPs", () => {
    expect(isVercelIP("192.0.2.1")).toBe(false)
    expect(isVercelIP("8.8.8.8")).toBe(false)
    expect(isVercelIP("1.1.1.1")).toBe(false)
  })

  it("should return false for invalid IP", () => {
    expect(isVercelIP("invalid-ip")).toBe(false)
  })
})

describe("hasVercelIPs", () => {
  it("should return true if any IP is from Vercel", () => {
    expect(hasVercelIPs(["192.0.2.1", "76.76.21.142", "8.8.8.8"])).toBe(true)
    expect(hasVercelIPs(["66.33.60.67"])).toBe(true)
  })

  it("should return false if no IPs are from Vercel", () => {
    expect(hasVercelIPs(["192.0.2.1", "8.8.8.8", "1.1.1.1"])).toBe(false)
  })

  it("should return false for empty array", () => {
    expect(hasVercelIPs([])).toBe(false)
  })

  it("should handle invalid IPs gracefully", () => {
    expect(hasVercelIPs(["invalid-ip", "also-invalid"])).toBe(false)
    expect(hasVercelIPs(["invalid-ip", "76.76.21.142"])).toBe(true)
  })
})
