import { getAllDnsRecords } from "@layered/dns-records"
import {
  ParseResultListed,
  ParseResultType,
  fromUrl,
  parseDomain,
} from "parse-domain"
import { DNSMonitor } from "../types"

export const parseHostname = (hostname: string) =>
  parseDomain(fromUrl(hostname))

export const getDomainMetadata = (thing: string) => {
  const parseResult = parseHostname(thing)
  if (parseResult.type === ParseResultType.Listed && parseResult.domain) {
    return parseResult
  }

  return false
}

export const getRootDomain = (listed: ParseResultListed) =>
  listed.domain + "." + listed.topLevelDomains.join(".")

type DNSRecord = Awaited<ReturnType<typeof getAllDnsRecords>>[0]

export const transformLayeredDNSRecords = (
  recordsList: Omit<DNSRecord, "ttl">[],
): DNSMonitor[] =>
  sortDNSRecords(
    recordsList.map((record) => ({
      name: record.name,
      type: record.type,
      content: record.data,
    })),
  )

const sortDNSRecords = (records: DNSMonitor[]) =>
  records.sort((a, b) => {
    if (a.type && b.type) {
      if (a.type < b.type) {
        return -1
      }
      if (a.type > b.type) {
        return 1
      }
    }

    if (a.name && b.name) {
      if (a.name < b.name) {
        return -1
      }
      if (a.name > b.name) {
        return 1
      }
    }

    if (a.content && b.content) {
      if (a.content < b.content) {
        return -1
      }
      if (a.content > b.content) {
        return 1
      }
    }

    return 0
  })
