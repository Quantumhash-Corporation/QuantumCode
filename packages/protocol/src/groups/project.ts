import { Project } from "@opencode/schema/project"
import { InstructionEntry } from "@opencode/schema/instruction-entry"
import { Schema, SchemaGetter, Struct } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { ProjectNotFoundError } from "../errors.js"

const root = "/api/project"
const UpdatePayload = Schema.Struct(Struct.omit(Project.UpdateInput.fields, ["projectID"]))
const BooleanFromString = Schema.Literals(["true", "false"]).pipe(
  Schema.decodeTo(Schema.Boolean, {
    decode: SchemaGetter.transform((value) => value === "true"),
    encode: SchemaGetter.transform((value): "true" | "false" => (value ? "true" : "false")),
  }),
)

export const ProjectGroup = HttpApiGroup.make("server.project")
  .add(
    HttpApiEndpoint.get("project.list", root, {
      query: Schema.Struct({
        archived: BooleanFromString.pipe(Schema.optional).annotateKey({
          description: "Set to true to include archived projects.",
        }),
      }),
      success: Schema.Array(Project.Info),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "project.list",
        summary: "List projects",
        description: "List known projects. Archived projects are excluded unless archived=true.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.patch("project.update", `${root}/:projectID`, {
      params: { projectID: Project.ID },
      payload: UpdatePayload,
      success: Project.Info,
      error: ProjectNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "project.update",
        summary: "Update project",
        description: "Update the project canonical directory, display metadata, and workspace commands.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "project.instructions.entry.list",
      "/api/experimental/project/:projectID/instructions/entries",
      {
        params: { projectID: Project.ID },
        success: Schema.Struct({ data: Schema.Array(InstructionEntry.Info) }),
        error: ProjectNotFoundError,
      },
    ).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.project.instructions.entry.list",
        summary: "List project instruction entries",
        description: "List project-scoped instruction entries. Loaded by every session in the project.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.put(
      "project.instructions.entry.put",
      "/api/experimental/project/:projectID/instructions/entries/:key",
      {
        params: { projectID: Project.ID, key: InstructionEntry.Key },
        payload: Schema.Struct({ value: Schema.Json }),
        success: HttpApiSchema.NoContent,
        error: [ProjectNotFoundError, InstructionEntry.ValueTooLargeError],
      },
    ).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.project.instructions.entry.put",
        summary: "Put project instruction entry",
        description:
          "Attach or replace one project-scoped instruction entry. Updates reach active sessions at the next step boundary.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.delete(
      "project.instructions.entry.remove",
      "/api/experimental/project/:projectID/instructions/entries/:key",
      {
        params: { projectID: Project.ID, key: InstructionEntry.Key },
        success: HttpApiSchema.NoContent,
        error: ProjectNotFoundError,
      },
    ).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.project.instructions.entry.remove",
        summary: "Remove project instruction entry",
        description:
          "Remove one project-scoped instruction entry. The removal is announced to all sessions in the project at the next step boundary.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "project",
      description: "Project routes.",
    }),
  )