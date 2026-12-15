/**
 * `isValidHostname` from `@appwarden/shared`'s `parse-domain.ts`, kept verbatim.
 *
 * Only this function is copied: the rest of that module normalises hostnames for the
 * API's allowlists, which the configuration-file schema never reads. The source file is
 * the authority if this ever needs to change.
 */
export const isValidHostname = (maybeHostname: string): boolean => {
  if (!maybeHostname || typeof maybeHostname !== "string") {
    return false
  }

  // Remove protocol if present
  const hostname = maybeHostname.replace(/^https?:\/\//, "").split("/")[0]

  // Basic length check
  if (hostname.length === 0 || hostname.length > 253) {
    return false
  }

  // Cannot start or end with dot
  if (hostname.startsWith(".") || hostname.endsWith(".")) {
    return false
  }

  // Must contain at least one dot to be a valid FQDN
  if (!hostname.includes(".")) {
    return false
  }

  // Check if it's an IPv4 address (not a hostname)
  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/
  if (ipv4Regex.test(hostname)) {
    return false
  }

  // Check if it's an IPv6 address (not a hostname)
  if (hostname.includes(":") && hostname.includes("[")) {
    return false
  }

  // Split into labels and validate each
  const labels = hostname.split(".")

  // Must have at least 2 labels (domain.tld)
  if (labels.length < 2) {
    return false
  }

  for (const label of labels) {
    // Each label must be 1-63 characters
    if (label.length === 0 || label.length > 63) {
      return false
    }

    // Cannot start or end with hyphen
    if (label.startsWith("-") || label.endsWith("-")) {
      return false
    }

    // Must contain only alphanumeric characters and hyphens
    if (!/^[a-zA-Z0-9-]+$/.test(label)) {
      return false
    }
  }

  // Last label (TLD) should not be all numeric
  const tld = labels[labels.length - 1]
  if (/^\d+$/.test(tld)) {
    return false
  }

  return true
}
