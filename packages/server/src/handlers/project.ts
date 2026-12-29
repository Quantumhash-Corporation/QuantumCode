import { Project } from "@opencode/core/project"
import { InstructionEntry } from "@opencode/core/session/instruction-entry"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { Api } from "../api"
import { ProjectNotFoundError } from "@opencode/protocol/errors"

const projectNotFound = (projectID: Project.ID) =>
  new ProjectNotFoundError({ projectID, message: `Project not found: ${projectID}` })

export const ProjectHandler = HttpApiBuilder.group(Api, "server.project", (handlers) =>
  Effect.gen(function* () {
    const project = yield* Project.Service
    const entries = yield* InstructionEntry.Service
    const requireProject = (projectID: Project.ID) =>
      project.list().pipe(
        Effect.map((projects) => projects.some((row) => row.id === projectID)),
        Effect.flatMap((found) => (found ? Effect.void : Effect.fail(projectNotFound(projectID)))),
      )
    return handlers
      .handle("project.list", (ctx) => project.list(ctx.query))
      .handle("project.update", (ctx) =>
        project
          .update({ ...ctx.payload, projectID: ctx.params.projectID })
          .pipe(Effect.mapError(() => projectNotFound(ctx.params.projectID))),
      )
      .handle("project.instructions.entry.list", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.params.projectID)
          return { data: yield* entries.listProject(ctx.params.projectID) }
        }),
      )
      .handle("project.instructions.entry.put", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.params.projectID)
          yield* entries.putProject({ projectID: ctx.params.projectID, key: ctx.params.key, value: ctx.payload.value })
          return HttpApiSchema.NoContent.make()
        }),
      )
      .handle("project.instructions.entry.remove", (ctx) =>
        Effect.gen(function* () {
          yield* requireProject(ctx.params.projectID)
          yield* entries.removeProject({ projectID: ctx.params.projectID, key: ctx.params.key })
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
