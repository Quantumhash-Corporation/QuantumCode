// Built-in tool plugin: persistent project-scoped memory the model can read and write.
// Project memory is loaded as instructions for every session in the project, so entries the model
// sets here show up in the system prompt of every other session in the project on its next step.
export * as ProjectMemoryTools from "./project-memory.js"

import { InstructionEntry as InstructionEntrySchema } from "@opencode/schema/instruction-entry"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { InstructionEntry as InstructionEntryServiceModule } from "../../session/instruction-entry.js"
import { toolFailure } from "../runtime.js"

const KeyType = InstructionEntrySchema.Key

export const GetInput = Schema.Struct({
  key: KeyType.annotate({
    description:
      "Project memory entry key. Lowercase alphanumerics plus . _ -. The same namespace as session instruction entries.",
  }),
})

export const GetOutput = Schema.Struct({
  key: KeyType,
  found: Schema.Boolean,
  value: Schema.NullOr(Schema.Json),
})

export const SetInput = Schema.Struct({
  key: KeyType.annotate({
    description: "Project memory entry key to set or remove.",
  }),
  value: Schema.NullOr(Schema.Json).annotate({
    description: "Value to store. Pass null to remove the entry.",
  }),
})

export const SetOutput = Schema.Struct({
  key: KeyType,
  removed: Schema.Boolean,
})

export const ListInput = Schema.Struct({
  prefix: Schema.optionalKey(KeyType).annotate({
    description: "Only return entries whose key starts with this prefix.",
  }),
})

export const ListOutput = Schema.Struct({
  entries: Schema.Array(
    Schema.Struct({
      key: KeyType,
      value: Schema.Json,
    }),
  ),
})

export const Plugin = {
  id: "opencode.project.memory",
  effect: Effect.fn("ProjectMemoryTools.Plugin")(function* (ctx: Context) {
    const entries = yield* InstructionEntryServiceModule.Service

    yield* ctx.tool.transform((draft) => {
      draft.namespace({
        name: "opencode.project",
        description:
          "Tools for managing the project's persistent memory, which is loaded as instructions for every session in the project.",
      })

      draft.add({
        name: "memory_get",
        description:
          "Read one project-scoped memory entry by key. Returns the value as JSON, or null when the entry is missing or has been removed.",
        input: GetInput,
        output: GetOutput,
        options: { namespace: "opencode.project", codemode: true },
        execute: (input) =>
          Effect.gen(function* () {
            const projectID = ctx.location.project.id
            const list = yield* entries.listProject(projectID)
            const match = list.find((entry) => entry.key === input.key)
            return {
              output: { key: input.key, found: !!match, value: match?.value ?? null },
              content: match ? JSON.stringify(match.value) : "Not found.",
            }
          }).pipe(Effect.mapError(toolFailure(`Unable to read project memory entry ${input.key}`))),
      })

      draft.add({
        name: "memory_set",
        description:
          "Set or remove one project-scoped memory entry. Pass null as value to remove. Changes reach every session in the project at its next step.",
        input: SetInput,
        output: SetOutput,
        options: { namespace: "opencode.project", codemode: true, permission: "edit" },
        execute: (input) =>
          Effect.gen(function* () {
            const projectID = ctx.location.project.id
            if (input.value === null) {
              yield* entries.removeProject({ projectID, key: input.key })
              return {
                output: { key: input.key, removed: true },
                content: `Removed project memory entry ${input.key}.`,
              }
            }
            yield* entries.putProject({ projectID, key: input.key, value: input.value })
            return {
              output: { key: input.key, removed: false },
              content: `Saved project memory entry ${input.key}.`,
            }
          }).pipe(Effect.mapError(toolFailure(`Unable to set project memory entry ${input.key}`))),
      })

      draft.add({
        name: "memory_list",
        description:
          "List active (non-removed) project memory entries. Optionally filter by a key prefix. Values are JSON.",
        input: ListInput,
        output: ListOutput,
        options: { namespace: "opencode.project", codemode: true },
        execute: (input) =>
          Effect.gen(function* () {
            const projectID = ctx.location.project.id
            const list = yield* entries.listProject(projectID)
            const prefix = input.prefix ?? ""
            const filtered = prefix ? list.filter((entry) => entry.key.startsWith(prefix)) : list
            return {
              output: { entries: filtered.map((entry) => ({ key: entry.key, value: entry.value as never })) },
              content: filtered.length === 0 ? "No entries." : JSON.stringify(filtered),
            }
          }).pipe(Effect.mapError(toolFailure(`Unable to list project memory entries`))),
      })
    })

    return
  }),
}
