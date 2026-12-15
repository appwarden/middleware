const protocolRegex = /^https?:\/\//i

// this ensures that a URL has a protocol and always returns a string
// useful for formatting trusted hostnames and urls
export const ensureProtocol = (maybeFQDN: string) => {
  const hasProtocol = protocolRegex.test(maybeFQDN)
  if (!hasProtocol) {
    return `https://${maybeFQDN}`
  }

  return maybeFQDN
}
