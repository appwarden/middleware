/**
 * Check if an HTTP response is served through Cloudflare
 * @param response The HTTP response to check
 * @returns True if the response has Cloudflare-specific headers
 */
export const isCloudflareResponse = (response: Response): boolean => {
  const server = response.headers.get("server")
  const cfRay = response.headers.get("cf-ray")

  return (
    server?.toLowerCase() === "cloudflare" ||
    (cfRay !== null && cfRay.length > 0)
  )
}
