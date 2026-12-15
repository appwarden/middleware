// commitlint.config.js
export default {
  extends: ["@commitlint/config-conventional"],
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
  },
}
