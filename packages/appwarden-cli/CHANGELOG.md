# appwarden

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.1](https://github.com/appwarden/middleware/compare/appwarden%401.11.0...appwarden%401.11.1) (2026-12-15)

### Bug Fixes

* **appwarden-cli:** nest domains view and name the hostname it could not find ([1bb2a45](https://github.com/appwarden/middleware/commit/1bb2a45cd54566c87cb84f7212a3af978feaff34))

## [1.11.0](https://github.com/appwarden/middleware/compare/appwarden%401.10.0...appwarden%401.11.0) (2026-12-15)

### Bug Fixes

* **appwarden-cli:** refuse to overwrite a config it cannot read ([728eb40](https://github.com/appwarden/middleware/commit/728eb4059da72e7cd1e5433bbfb7384243ac9a70))
* **appwarden-cli:** tag its releases and match its changelog heading ([d67a75e](https://github.com/appwarden/middleware/commit/d67a75ed83c1001d7543413d436551f9343690d7))
* **middleware:** release unscoped patch and minor commits again ([646f7db](https://github.com/appwarden/middleware/commit/646f7db19a8ed3f7435ab41892ac9cc7ea17c6aa))
* **middleware:** restore "align the schema's messages with its fields" ([6c260a8](https://github.com/appwarden/middleware/commit/6c260a8d4a48442b632b853dd0aa0075cef4b518))
* **middleware:** restore "cover the YAML syntax failure path" ([2722f56](https://github.com/appwarden/middleware/commit/2722f566668ccef701a79fa8d134e0461a44350e))
* **middleware:** restore "keep the new exports entry un-prefixed" ([0a5d77e](https://github.com/appwarden/middleware/commit/0a5d77e07efe95879f70e810fe772d22e8bb2732))
* **middleware:** restore "name the domain-configuration subpath" ([809423c](https://github.com/appwarden/middleware/commit/809423cbbb904c0af227fbb27d9bfa8347305a6f))
* **middleware:** restore "publish the domain-configuration schema as a subpath" ([e79af0f](https://github.com/appwarden/middleware/commit/e79af0f9b54321500c4d899d01f07887f85ac90a))
* **middleware:** restore "tighten link, subdomain and link-cap validation" ([ad31135](https://github.com/appwarden/middleware/commit/ad311351c25a7947bc98c3a6de857b8ebbe578cc))
* **middleware:** revert "align the schema's messages with its fields" ([84114ef](https://github.com/appwarden/middleware/commit/84114ef97eb51474a568bddc32a3ef101b7a5635))
* **middleware:** revert "keep the new exports entry un-prefixed" ([d4ea0e5](https://github.com/appwarden/middleware/commit/d4ea0e5d9314b102f777099a33d1257d0b6d72d7))
* **middleware:** revert "publish the domain-configuration schema as a subpath" ([c4cdde9](https://github.com/appwarden/middleware/commit/c4cdde91866a342b0966942d5e52f3becd17c9ce))
* **middleware:** revert "tighten link, subdomain and link-cap validation" ([d4f11d0](https://github.com/appwarden/middleware/commit/d4f11d09fa8d36b981150201097d9b0004ef6ba0))

### Features

* **appwarden-cli:** move the appwarden CLI into the middleware repository ([7b3e1d1](https://github.com/appwarden/middleware/commit/7b3e1d1b3b5536594e9abc73b353ef6c9a8bb33d)), closes [npm/cli#9969](https://github.com/npm/cli/issues/9969)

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
