import YAML from "yaml"
import { MonitorFileContent } from "../types"

/**
 * Stringifies a MonitorFileContent object to YAML with inline comments
 * Comments are extracted from the data structure and added as YAML comments
 */
export function stringifyYAMLWithComments(content: MonitorFileContent): string {
  // First, remove comment properties from the content
  const cleanContent = removeCommentProperties(content)

  // Create a YAML document from the clean content
  const doc = YAML.parseDocument(YAML.stringify(cleanContent))

  // Process DNS monitors to add inline comments
  if (doc.contents && YAML.isMap(doc.contents)) {
    const dnsNode = doc.contents.get("dns")
    if (dnsNode && YAML.isMap(dnsNode)) {
      const monitorsNode = dnsNode.get("monitors")
      if (monitorsNode && YAML.isSeq(monitorsNode)) {
        // Iterate through each monitor
        monitorsNode.items.forEach((monitorItem, monitorIndex) => {
          if (!YAML.isMap(monitorItem)) return

          const originalMonitor = content.dns?.monitors?.[monitorIndex]
          if (!originalMonitor) return

          // Add comment to the monitor itself if it has one
          if (originalMonitor.comment && YAML.isNode(monitorItem)) {
            monitorItem.commentBefore = ` ${originalMonitor.comment}`
          }

          // Check if content is an array with comments
          const contentNode = monitorItem.get("content")
          if (
            contentNode &&
            YAML.isSeq(contentNode) &&
            Array.isArray(originalMonitor.content)
          ) {
            contentNode.items.forEach((contentItem, contentIndex) => {
              const originalContent = originalMonitor.content[contentIndex]
              if (
                originalContent &&
                typeof originalContent === "object" &&
                originalContent.comment &&
                YAML.isNode(contentItem)
              ) {
                contentItem.commentBefore = ` ${originalContent.comment}`
              }
            })
          }
        })
      }
    }
  }

  return doc.toString()
}

/**
 * Recursively removes 'comment' properties from the data structure
 */
function removeCommentProperties(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map((item) => removeCommentProperties(item))
  } else if (obj && typeof obj === "object") {
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(obj)) {
      if (key !== "comment") {
        result[key] = removeCommentProperties(value)
      }
    }
    return result
  }
  return obj
}
