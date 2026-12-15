# appwarden

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

> `1.10.0` is the last version published from `appwarden-core`. Releases `1.7.0`–`1.10.0` were
> published from there and their entries were never carried over, so this file's newest entry is
> `1.6.0`. `semantic-release` prepends an entry here on every release, starting above it.

## 1.6.0

### Minor Changes

- Dependency updates and developer-experience improvements for the CLI.
- Renamed Vitest configuration files to the new canonical naming convention (`vitest.config.integration.ts` and `vitest.config.unit.ts`).
- Fixed unused-variable lint error in `is-vercel-ip.ts`.
- Cleaned up legacy `process` type declaration in `tsup.config.ts`.
- Aligned test mocks with updated `sync` command behavior.

## 1.3.0

### Minor Changes

- 79d9cd6: Support website and API middleware modes plus bypass paths in domain configuration

  The `services.middleware` format now wraps middleware options under an `options` key:

  - `url` identifies the middleware entry for matching.
  - `options` contains `debug`, `bypass-paths`, `website`, and `api`.
  - `website` configures HTML lock-page behavior via `lock-page-slug`, `csp-mode`, and `csp-directives`.
  - `api` configures JSON (or other) responses for API paths via `base-paths` and `response`.
  - `bypass-paths` lists paths that should pass through the middleware unchanged.

  The input shape is stored as-is, with no flattening or transformations.

## 1.2.0

### Minor Changes

- Added HTTP/2 support: The CLI now uses HTTP/2 by default when probing domains, ensuring header values match production behavior for modern servers. Automatically falls back to HTTP/1.1 for servers that don't support HTTP/2.

## 1.1.5

### Patch Changes

- a9c0c69: bumped cli
