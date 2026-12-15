# 🤖 Appwarden

> CLI to manage Appwarden monitors and deployments. Learn more at https://appwarden.io/docs/getting-started

`appwarden` lives in the [`appwarden/middleware`](https://github.com/appwarden/middleware) repository,
next to the [`@appwarden/middleware`](https://www.npmjs.com/package/@appwarden/middleware) package it
configures. It scaffolds and syncs the `.appwarden/domains/*.yml` files that the middleware reads.

## Features

- **HTTP/2 Support**: Automatically uses HTTP/2 when probing domains (with automatic fallback to HTTP/1.1)
- **DNS Monitoring**: Track DNS records for your domains
- **Website Monitoring**: Monitor HTTP status codes and response headers
- **Vercel Auto-Detection**: Automatically detects and configures CIDR block validation for Vercel-hosted domains

## Usage

Run the CLI with the following command:

```
> npx appwarden [command] [options]
```

To see the commands and parameters of the application, you can use the -h or --help parameter:

```
> npx appwarden --help
```

## Commands

### 🚀 sync

Set up Appwarden directory and scaffold your domain configuration files

> A domain configuration file in Appwarden is a YAML file that defines monitoring settings for a specific domain. It includes sections for DNS and website monitors, specifying the hostname, DNS records, and website URLs to be monitored, along with their expected statuses and headers. This file helps Appwarden track and alert on unexpected changes to the domain's web infrastructure and response headers.

#### Options

| Option                      | Description                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `-d, --domain <domains...>` | Create a domain configuration file for each domain (e.g. appwarden.io). Repeatable. |
| `--vercel`                  | Force Vercel CIDR validation for A records (auto-detected by default)               |

#### Description

Domain configuration files are stored in a GitHub repository that you own, ensuring everything is in one place, making it easier to manage, track changes, and collaborate alongside your other source-controlled code.

You can manage your configuration files by using either a new or an existing repository. If you are monitoring multiple projects with Appwarden, it's best to initialize it in a new repository. For single projects, we recommend setting it up within your existing project repository.

After initialization, simply open a pull request to your main branch to complete the Appwarden setup.

#### Behavior

When running `sync` on a domain configuration file that already exists:

- **Preserves existing configuration**: Middleware settings, DNS options, and website options are kept intact
- **Selective updates**: Only DNS and website monitors for domains specified with `-d` are updated
- **Non-destructive merging**: Monitors for domains not specified in the command remain unchanged

For example, if you have a configuration file with `example.com`, `api.example.com`, and `cdn.example.com` monitors, running:

```bash
npx appwarden sync -d example.com
```

Will update only the DNS and website monitors for `example.com`, while preserving all monitors for `api.example.com` and `cdn.example.com`, as well as any middleware configuration.

#### Examples

```
# Set up Appwarden for our project's domains
> npx appwarden sync -d appwarden.io -d appwarden.online

# Vercel domains are auto-detected - CIDR validation is applied automatically
> npx appwarden sync -d myapp.vercel.app

# Manual Vercel flag (optional override)
> npx appwarden sync -d myapp.vercel.app --vercel

# Update only specific subdomains while preserving other configuration
> npx appwarden sync -d app.example.com -d dashboard.example.com
```

#### Vercel Auto-Detection

Appwarden automatically detects when a domain is hosted on Vercel by checking if the resolved A record IPs fall within Vercel's known CIDR blocks. When detected:

- ✅ Automatically enables CIDR block validation for A records
- ✅ Handles Vercel's rotating IP addresses seamlessly
- ✅ No manual `--vercel` flag required

The `--vercel` flag can still be used as a manual override in edge cases where auto-detection may not work.

### 🗂️ domains view

Summarize the configuration files in `.appwarden/domains` as a tree, and print the `sync` command that
regenerates them.

```bash
# Tree view of every domain configuration in this repository
> npx appwarden domains view

# Machine-readable output, for CI or scripts
> npx appwarden domains view --json

# Limit the output to one hostname
> npx appwarden domains view appwarden.io
```

#### Options

| Option   | Description               |
| -------- | ------------------------- |
| `--json` | Output the result as JSON |

## Releasing

Releases are automated via [semantic-release](https://semantic-release.gitbook.io/) on pushes to `main`.

The CLI publishes from the `appwarden/middleware` repository: its previous home, `appwarden-core`, was
renamed after 2026-07-15, and GitHub mints an immutable OIDC subject for a renamed repository that npm's
trusted-publisher exchange does not match ([npm/cli#9969](https://github.com/npm/cli/issues/9969)). That
repository also releases `@appwarden/middleware` from the same branch, so the commit scope below is what
tells the two apart.

### Commit format

Use [Conventional Commits](https://www.conventionalcommits.org/) with the `appwarden-cli` scope to trigger version bumps:

| Commit type            | Version bump | Example commit message                           |
| ---------------------- | ------------ | ------------------------------------------------ |
| `fix(appwarden-cli)`   | Patch        | `fix(appwarden-cli): fix DNS record comparison`  |
| `perf(appwarden-cli)`  | Patch        | `perf(appwarden-cli): read DNS records once`     |
| `patch(appwarden-cli)` | Patch        | `patch(appwarden-cli): fix a DNS bug`            |
| `feat(appwarden-cli)`  | Minor        | `feat(appwarden-cli): support wildcards`         |
| `minor(appwarden-cli)` | Minor        | `minor(appwarden-cli): support wildcards`        |
| `major(appwarden-cli)` | Major        | `major(appwarden-cli): drop support for Node 18` |

The scope is what namespaces a commit to this CLI: only a push whose commit message carries an `appwarden-cli` scope with one of these types runs the release workflow, so an ordinary `fix:` or `feat:` commit on `main` leaves it untouched. Both semantic-release configs also ignore the other package's scope, so a `(appwarden-cli)` commit cannot bump `@appwarden/middleware` and a `(middleware)` commit cannot bump the CLI. The bump comes from the type alone, so a breaking change is released with the `major(appwarden-cli)` type. `major` is the one type that always needs a scope — a bare `major:` cannot be told apart from `major(appwarden-cli):` when the two configs analyse the branch, so `commitlint` rejects it.

### Release workflow

1. Open a PR with your changes using the commit format above
2. Merge the PR into `main`
3. The
   [`release-cli.yml`](https://github.com/appwarden/middleware/blob/main/.github/workflows/release-cli.yml)
   GitHub Action runs, if the merged commit names the `appwarden-cli` scope:
   - Checks the release configuration, type-checks the CLI, then runs its unit and integration
     suites
   - Runs `semantic-release` to determine the next version
   - Publishes to npm as `appwarden@<version>`, with provenance generated by the OIDC publish
   - Tags the release as `appwarden@<version>`
   - Opens a follow-up PR that bumps `packages/appwarden-cli/package.json` and updates its
     `CHANGELOG.md`, because `main` is protected and semantic-release cannot commit there directly
