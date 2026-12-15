import { getAllDnsRecords } from "@layered/dns-records"
import { transformLayeredDNSRecords } from "./parse-domain"

export const getDNSRecords = (domain: string) =>
  getAllDnsRecords(domain, {
    resolver: "cloudflare-dns",
    commonSubdomainsCheck: false,
    subdomains: [],
  }).then((records) => transformLayeredDNSRecords(records))
