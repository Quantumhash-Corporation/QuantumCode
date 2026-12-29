export * as InstructionEntry from "./instruction-entry.js"

import { and, asc, eq, isNotNull, isNull, ne, or } from "drizzle-orm"
import { Context, Effect, Layer, Schema } from "effect"
import { InstructionEntry } from "@opencode/schema/instruction-entry"
import { Database } from "../database/database.js"
import { makeGlobalNode } from "@opencode/util/effect/app-node"
import { Instructions } from "../instructions/index.js"
import { ProjectSchema } from "../project/schema.js"
import { ProjectInstructionEntryTable } from "../project/sql.js"
import { SessionSchema } from "./schema.js"
import { InstructionEntryTable } from "./sql.js"

export const Key = InstructionEntry.Key
export type Key = typeof Key.Type
export const Info = InstructionEntry.Info
export type Info = typeof Info.Type
export const Snapshot = InstructionEntry.Snapshot
export type Snapshot = typeof Snapshot.Type
export const MaxValueBytes = InstructionEntry.MaxValueBytes
export const ValueTooLargeError = InstructionEntry.ValueTooLargeError

type DatabaseService = Database.Interface["db"]
const InsertBatchSize = 10

export const snapshot = Effect.fn("InstructionEntry.snapshot")(function* (
  db: DatabaseService,
  sessionID: SessionSchema.ID,
) {
  return yield* rows(db, sessionID, true)
})

const rows = Effect.fnUntraced(function* (db: DatabaseService, sessionID: SessionSchema.ID, includeRemoved: boolean) {
  return yield* db
    .select({
      key: InstructionEntryTable.key,
      value: InstructionEntryTable.value,
      removed: InstructionEntryTable.removed,
    })
    .from(InstructionEntryTable)
    .where(
      and(
        eq(InstructionEntryTable.session_id, sessionID),
        includeRemoved ? undefined : eq(InstructionEntryTable.removed, false),
      ),
    )
    .orderBy(asc(InstructionEntryTable.key))
    .all()
    .pipe(Effect.orDie)
})

const projectRows = Effect.fnUntraced(function* (
  db: DatabaseService,
  projectID: ProjectSchema.ID,
  includeRemoved: boolean,
) {
  return yield* db
    .select({
      key: ProjectInstructionEntryTable.key,
      value: ProjectInstructionEntryTable.value,
      removed: ProjectInstructionEntryTable.removed,
    })
    .from(ProjectInstructionEntryTable)
    .where(
      and(
        eq(ProjectInstructionEntryTable.project_id, projectID),
        includeRemoved ? undefined : eq(ProjectInstructionEntryTable.removed, false),
      ),
    )
    .orderBy(asc(ProjectInstructionEntryTable.key))
    .all()
    .pipe(Effect.orDie)
})

export const initialize = Effect.fn("InstructionEntry.initialize")(function* (
  db: DatabaseService,
  sessionID: SessionSchema.ID,
  entries: Snapshot,
  created: number,
) {
  const batches = Array.from({ length: Math.ceil(entries.length / InsertBatchSize) }, (_, index) =>
    entries.slice(index * InsertBatchSize, (index + 1) * InsertBatchSize),
  )
  yield* Effect.forEach(
    batches,
    (batch) =>
      db
        .insert(InstructionEntryTable)
        .values(
          batch.map((entry) => ({
            ...entry,
            session_id: sessionID,
            time_created: created,
            time_updated: created,
          })),
        )
        .run()
        .pipe(Effect.orDie),
    { discard: true },
  )
})

export interface Interface {
  readonly list: (sessionID: SessionSchema.ID) => Effect.Effect<ReadonlyArray<Info>>
  readonly put: (input: {
    readonly sessionID: SessionSchema.ID
    readonly key: Key
    readonly value: Schema.Json
  }) => Effect.Effect<void, InstructionEntry.ValueTooLargeError>
  readonly remove: (input: { readonly sessionID: SessionSchema.ID; readonly key: Key }) => Effect.Effect<void>
  /** Produces one Instructions source per stored entry, keyed `api/<key>`. */
  readonly load: (sessionID: SessionSchema.ID) => Effect.Effect<Instructions.List>
  /** Project-scoped variants: shared by every Session in this Project, keyed `project/<key>`. */
  readonly listProject: (projectID: ProjectSchema.ID) => Effect.Effect<ReadonlyArray<Info>>
  readonly putProject: (input: {
    readonly projectID: ProjectSchema.ID
    readonly key: Key
    readonly value: Schema.Json
  }) => Effect.Effect<void, InstructionEntry.ValueTooLargeError>
  readonly removeProject: (input: {
    readonly projectID: ProjectSchema.ID
    readonly key: Key
  }) => Effect.Effect<void>
  readonly loadProject: (projectID: ProjectSchema.ID) => Effect.Effect<Instructions.List>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/InstructionEntry") {}

const renderValue = (value: Schema.Json) => (typeof value === "string" ? value : JSON.stringify(value, null, 2))

const renderBlock = (key: Key, value: Schema.Json) =>
  [`<context key="${key}">`, renderValue(value), "</context>"].join("\n")

// Rendering stays mechanism-neutral: the model sees session context, not how
// it was attached. Only chronological updates and removals carry narration.
const source = (entry: Info & { readonly removed: boolean }) =>
  Instructions.make<Schema.Json>({
    key: Instructions.Key.make(`api/${entry.key}`),
    codec: Schema.toCodecJson(Schema.Json),
    read: Effect.succeed(entry.removed ? Instructions.removed : entry.value),
    render: {
      initial: (value) => renderBlock(entry.key, value),
      changed: (_previous, value) =>
        [
          `The context under "${entry.key}" changed and supersedes the previous value:`,
          renderBlock(entry.key, value),
        ].join("\n"),
      removed: () => `The context under "${entry.key}" no longer applies. Disregard it.`,
    },
  })

// Project-scoped source: distinct namespace from session entries so the same key
// can coexist at both levels without colliding in `Instructions.combine`.
const projectSource = (entry: Info & { readonly removed: boolean }) =>
  Instructions.make<Schema.Json>({
    key: Instructions.Key.make(`project/${entry.key}`),
    codec: Schema.toCodecJson(Schema.Json),
    read: Effect.succeed(entry.removed ? Instructions.removed : entry.value),
    render: {
      initial: (value) => renderBlock(entry.key, value),
      changed: (_previous, value) =>
        [
          `The project context under "${entry.key}" changed and supersedes the previous value:`,
          renderBlock(entry.key, value),
        ].join("\n"),
      removed: () => `The project context under "${entry.key}" no longer applies. Disregard it.`,
    },
  })

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const { db } = yield* Database.Service

    const list = Effect.fn("InstructionEntry.list")(function* (sessionID: SessionSchema.ID) {
      return (yield* rows(db, sessionID, false)).map((row) => ({ key: row.key, value: row.value }))
    })

    const put = Effect.fn("InstructionEntry.put")(function* (input: Parameters<Interface["put"]>[0]) {
      const actualBytes = Buffer.byteLength(JSON.stringify(input.value), "utf8")
      if (actualBytes > MaxValueBytes)
        yield* new ValueTooLargeError({
          actualBytes,
          maxBytes: MaxValueBytes,
          message: `Instruction entry value is ${actualBytes} bytes; the limit is ${MaxValueBytes} bytes`,
        })
      const changed =
        input.value === null
          ? isNotNull(InstructionEntryTable.value)
          : or(isNull(InstructionEntryTable.value), ne(InstructionEntryTable.value, input.value))
      yield* db
        .insert(InstructionEntryTable)
        .values({ session_id: input.sessionID, key: input.key, value: input.value, removed: false })
        .onConflictDoUpdate({
          target: [InstructionEntryTable.session_id, InstructionEntryTable.key],
          set: { value: input.value, removed: false, time_updated: Date.now() },
          setWhere: or(eq(InstructionEntryTable.removed, true), changed),
        })
        .run()
        .pipe(Effect.orDie)
    })

    const remove = Effect.fn("InstructionEntry.remove")(function* (input: Parameters<Interface["remove"]>[0]) {
      yield* db
        .update(InstructionEntryTable)
        .set({ value: null, removed: true, time_updated: Date.now() })
        .where(
          and(
            eq(InstructionEntryTable.session_id, input.sessionID),
            eq(InstructionEntryTable.key, input.key),
            eq(InstructionEntryTable.removed, false),
          ),
        )
        .run()
        .pipe(Effect.orDie)
    })

    const load = Effect.fn("InstructionEntry.load")(function* (sessionID: SessionSchema.ID) {
      return Instructions.combine((yield* rows(db, sessionID, true)).map(source))
    })

    const listProject = Effect.fn("InstructionEntry.listProject")(function* (projectID: ProjectSchema.ID) {
      return (yield* projectRows(db, projectID, false)).map((row) => ({ key: row.key, value: row.value }))
    })

    const putProject = Effect.fn("InstructionEntry.putProject")(function* (input: Parameters<Interface["putProject"]>[0]) {
      const actualBytes = Buffer.byteLength(JSON.stringify(input.value), "utf8")
      if (actualBytes > MaxValueBytes)
        yield* new ValueTooLargeError({
          actualBytes,
          maxBytes: MaxValueBytes,
          message: `Instruction entry value is ${actualBytes} bytes; the limit is ${MaxValueBytes} bytes`,
        })
      const changed =
        input.value === null
          ? isNotNull(ProjectInstructionEntryTable.value)
          : or(isNull(ProjectInstructionEntryTable.value), ne(ProjectInstructionEntryTable.value, input.value))
      yield* db
        .insert(ProjectInstructionEntryTable)
        .values({ project_id: input.projectID, key: input.key, value: input.value, removed: false })
        .onConflictDoUpdate({
          target: [ProjectInstructionEntryTable.project_id, ProjectInstructionEntryTable.key],
          set: { value: input.value, removed: false, time_updated: Date.now() },
          setWhere: or(eq(ProjectInstructionEntryTable.removed, true), changed),
        })
        .run()
        .pipe(Effect.orDie)
    })

    const removeProject = Effect.fn("InstructionEntry.removeProject")(
      function* (input: Parameters<Interface["removeProject"]>[0]) {
        yield* db
          .update(ProjectInstructionEntryTable)
          .set({ value: null, removed: true, time_updated: Date.now() })
          .where(
            and(
              eq(ProjectInstructionEntryTable.project_id, input.projectID),
              eq(ProjectInstructionEntryTable.key, input.key),
              eq(ProjectInstructionEntryTable.removed, false),
            ),
          )
          .run()
          .pipe(Effect.orDie)
      },
    )

    const loadProject = Effect.fn("InstructionEntry.loadProject")(function* (projectID: ProjectSchema.ID) {
      return Instructions.combine((yield* projectRows(db, projectID, true)).map(projectSource))
    })

    return Service.of({ list, put, remove, load, listProject, putProject, removeProject, loadProject })
  }),
)

export const node = makeGlobalNode({ service: Service, layer, deps: [Database.node] })
