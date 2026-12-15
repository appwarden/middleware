/**
 * `toUrl` from `@appwarden/shared`'s `url.ts`, kept verbatim.
 *
 * Only this function is copied: `ensureProtocol` and `ignoreProtocol` format hostnames for
 * the API and have no caller in the schema. The source file is the authority.
 */
export const toUrl = (maybeUrl: string) => {
  try {
    return new URL(maybeUrl)
  } catch (_error) {
    try {
      return new URL(`https://${maybeUrl}`)
    } catch (_error) {
      return false
    }
  }
}
