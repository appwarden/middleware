# Appwarden packages

This repository publishes two npm packages from the same `main` branch:

| package           | what it is                                                                             | source                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `@appwarden/lock` | the Appwarden middleware and adapter entrypoints (formerly `@appwarden/middleware`)    | [`packages/appwarden-lock`](https://github.com/appwarden/middleware/tree/main/packages/appwarden-lock) |
| `appwarden`       | the CLI that scaffolds and syncs `.appwarden/domains/*.yml` domain configuration files | [`packages/appwarden-cli`](https://github.com/appwarden/middleware/tree/main/packages/appwarden-cli)   |

Package documentation lives in each package README:

- [`packages/appwarden-lock/README.md`](packages/appwarden-lock/README.md)
- [`packages/appwarden-cli/README.md`](packages/appwarden-cli/README.md)

## Releases

Both packages release from `main` with semantic-release, using separate tags (`@appwarden/lock@x.y.z`
and `appwarden@x.y.z`) and commit scopes to keep their release histories apart:

- `(appwarden-cli)` commits release `appwarden`.
- `(middleware)` and unscoped commits release `@appwarden/lock`.

Both packages publish with npm trusted publishing and provenance. `@appwarden/lock` publishes from
[`.github/workflows/release.yml`](.github/workflows/release.yml); `appwarden` publishes from
[`.github/workflows/release-cli.yml`](.github/workflows/release-cli.yml). The repository is kept at
`appwarden/middleware` because its legacy non-immutable OIDC subject is what trusted publishing
currently requires (npm/cli#9969).

`@appwarden/middleware` is deprecated and no longer released from this repository. Its last published
version points users to `@appwarden/lock`.

## Local development

```bash
pnpm install
pnpm build
pnpm test
```

See the package READMEs for package-specific build, test, and usage instructions.
