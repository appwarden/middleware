import ipaddr from "ipaddr.js"
import { vercelCIDRBlocks } from "../constants"

/**
 * Check if an IP address is within a CIDR range
 * @param ip The IP address to check
 * @param cidr The CIDR range (e.g., "192.168.1.0/24")
 * @returns True if the IP is within the range, false otherwise
 */
export const isIpInCIDRBlock = (ip: string, cidr: string): boolean => {
  try {
    // Parse the IP address
    const addr = ipaddr.parse(ip)

    // Parse the CIDR range
    const range = ipaddr.parseCIDR(cidr)

    // Check if the IP is within the range
    return addr.kind() === range[0].kind() && addr.match(range)
  } catch (_error) {
    // If there's an error parsing either the IP or CIDR, return false
    return false
  }
}

/**
 * Check if an IP address belongs to Vercel's infrastructure
 * @param ip The IP address to check
 * @returns True if the IP is in any of Vercel's known CIDR blocks
 */
export const isVercelIP = (ip: string): boolean => {
  return vercelCIDRBlocks.some((block) => isIpInCIDRBlock(ip, block.content))
}

/**
 * Check if any of the provided IPs belong to Vercel's infrastructure
 * @param ips Array of IP addresses to check
 * @returns True if at least one IP is in Vercel's CIDR blocks
 */
export const hasVercelIPs = (ips: string[]): boolean => {
  return ips.some((ip) => isVercelIP(ip))
}
