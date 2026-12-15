// commitlint.config.js

// `patch`, `minor` and `major` exist to force a release of `@appwarden/middleware`. The release
// configs namespace the two packages by commit scope. `patch:` and `minor:` release without one —
// `.releaserc` carries unscoped rules for them — but `major:` cannot: an unscoped `major` rule
// would also match `major(appwarden-cli):`, and a matched `major` stops the analyzer before the
// rule that suppresses the CLI's scope is read, so the middleware would be bumped by a CLI
// commit. The hook requires the scope instead of letting a `major:` release be silently dropped.
const bumpTypesRequiringScope = ["major"]

export default {
  extends: ["@commitlint/config-conventional"],
  plugins: [
    {
      rules: {
        "bump-type-requires-scope": (parsed) => {
          const { type, scope } = parsed
          if (bumpTypesRequiringScope.includes(type) && !scope) {
            return [
              false,
              `a \`${type}\` commit needs a scope, e.g. \`${type}(middleware): ...\` or \`${type}(appwarden-cli): ...\` — the release configs tell the two packages apart by scope, and \`${type}:\` is not picked up by either`,
            ]
          }
          return [true]
        },
      },
    },
  ],
  rules: {
    // Add any custom rules here
    "body-max-line-length": [2, "always", 100],
    "footer-max-line-length": [2, "always", 100],
    "header-max-length": [2, "always", 100],
    "subject-case": [
      2,
      "never",
      ["sentence-case", "start-case", "pascal-case", "upper-case"],
    ],
    // Allow patch, minor, and major as valid commit types. `perf` is here because the CLI's release
    // gate accepts it — a `perf(appwarden-cli):` commit is a patch release — and a type the gate
    // honours but the hook rejects is a contradiction. The gate takes its list from this one.
    "type-enum": [
      2,
      "always",
      ["docs", "feat", "fix", "chore", "patch", "minor", "major", "perf"],
    ],
    "bump-type-requires-scope": [2, "always"],
  },
}
