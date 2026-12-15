/**
 * Replaces CSP nonce values with a {{nonce}} placeholder.
 * Matches tokens like 'nonce-<value>' where <value> can be any characters except a single quote.
 */
export const normalizeCsp = (headerValue: string): string => {
  return headerValue.replaceAll(/'nonce-[^']+'/g, "{{nonce}}")
}
