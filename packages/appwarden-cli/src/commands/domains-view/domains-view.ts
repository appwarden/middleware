import {
  buildInitCommand,
  DomainView,
  getDomainViews,
} from "../../tasks/domains-view/domains-view"

export const printTree = (views: DomainView[]) => {
  for (let i = 0; i < views.length; i++) {
    const view = views[i]
    const isLastDomain = i === views.length - 1
    const domainPrefix = isLastDomain ? "└──" : "├──"
    const domainIndent = isLastDomain ? "    " : "│   "

    console.log(`${domainPrefix} ${view.hostname}`)

    console.log(`${domainIndent}└── DNS records: ${view.dnsRecordCount}`)

    for (let j = 0; j < view.services.length; j++) {
      const website = view.services[j]
      const isLastWebsite = j === view.services.length - 1
      const websitePrefix = isLastWebsite ? "└──" : "├──"
      const websiteIndent = isLastWebsite ? "    " : "│   "
      const websiteConnector = "    "

      console.log(
        `${domainIndent}${websiteConnector}${websitePrefix} ${website.url}`,
      )
      console.log(
        `${domainIndent}${websiteConnector}${websiteIndent}├── Records: ${website.recordCount}`,
      )
      console.log(
        `${domainIndent}${websiteConnector}${websiteIndent}└── Middleware: ${website.middlewareConfigured ? "yes" : "no"}`,
      )
      if (website.middlewareConfigured) {
        console.log(
          `${domainIndent}${websiteConnector}${websiteIndent}    ├── CSP: ${website.cspConfigured ? "yes" : "no"}`,
        )
        console.log(
          `${domainIndent}${websiteConnector}${websiteIndent}    └── Lock page: ${website.lockPageSlug ?? "none"}`,
        )
      }
    }
  }
}

export const domainsViewCommand = {
  command: "domains view [hostname]",
  description: "View domain configuration files in .appwarden/domains",
  options: ["--json", "Output the result as JSON"],
  action: async (args: { hostname?: string; json?: boolean }) => {
    const views = getDomainViews(args.hostname)

    if (args.json) {
      // JSON consumers get JSON and nothing else: the hints below are for humans.
      console.log(JSON.stringify(views, null, 2))
      return
    }

    if (views.length === 0) {
      console.log(
        "[@appwarden] No domain configurations found in .appwarden/domains",
      )
      return
    }

    printTree(views)

    console.log("")
    console.log(
      `[@appwarden] This a summary of your domain configuration files in this repository. To view your deployed configuration, visit the Appwarden [dashboard](https://use.appwarden.io)`,
    )
    console.log(
      `[@appwarden] Run the following command to sync your domain configurations with detected records:\n\n${buildInitCommand(views)}\n`,
    )
  },
}
