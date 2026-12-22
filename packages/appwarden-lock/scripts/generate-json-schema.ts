import { z } from "zod"
import { DomainConfigurationFile } from "../src/domain-configuration/schema"

/**
 * Emits the JSON Schema for a domain-configuration file. `appwarden sync` points
 * a YAML language server at the artifact (`# yaml-language-server: $schema=...`),
 * so editors validate a config file as it is written.
 *
 * zod 4's `z.toJSONSchema` has no equivalent of `zod-to-json-schema`'s second
 * `name` argument: it emits a flat schema rather than a named `$ref` into
 * `definitions`, so the name is carried as the root `title` instead. `$schema` is
 * draft 2020-12 rather than draft-07.
 *
 * `io: "input"` is required, not cosmetic. Several fields transform their value
 * (a DNS record's `type` is upper-cased, `lock-page-slug` is normalised) and JSON
 * Schema cannot represent a transform — the default output side throws
 * "Transforms cannot be represented in JSON Schema", and an `unrepresentable`
 * handler cannot recover the constraint either, because a `$ZodTransform` does not
 * reference its input. The input side is also the one a language server should
 * validate: it describes the file the user writes, before normalisation.
 *
 * `io: "input"` also drops `additionalProperties: false` from every object, where
 * the old emitter set it on all of them. Without it an editor treats a misspelled
 * key as valid, so the override puts it back — guarded on `properties` so a
 * record-shaped node, which has none, keeps its open shape. One cosmetic
 * difference remains and is accepted: the emitter omits two `default` annotations.
 */
const jsonSchema = z.toJSONSchema(DomainConfigurationFile, {
  io: "input",
  override: (ctx) => {
    if (ctx.path.length === 0) ctx.jsonSchema.title = "DomainConfigurationFile"
    if (ctx.jsonSchema.type === "object" && ctx.jsonSchema.properties) {
      ctx.jsonSchema.additionalProperties = false
    }
  },
})

console.log(JSON.stringify(jsonSchema, null, 2))
