# project

## GET /api/project

List known projects. Archived projects are excluded unless archived=true.

Parameters:
- `archived?: "true" | "false"` Set to true to include archived projects.

Returns: `Project[]`

## PATCH /api/project/{projectID}

Update the project canonical directory, display metadata, and workspace commands.

Body:
- `canonical?: string`
- `name?: string`
- `icon?: Project.Icon`
- `commands?: Project.Commands`

Returns: `Project`

## GET /api/experimental/project/{projectID}/instructions/entries (experimental)

List project-scoped instruction entries. Loaded by every session in the project.

Returns: `{ data: InstructionEntry.Info[] }`

## PUT /api/experimental/project/{projectID}/instructions/entries/{key} (experimental)

Attach or replace one project-scoped instruction entry. Updates reach active sessions at the next step boundary.

Parameters:
- `key: string` Instruction entry key (lowercase alphanumerics plus . _ -)

Body:
- `value: unknown`

Returns: nothing

## DELETE /api/experimental/project/{projectID}/instructions/entries/{key} (experimental)

Remove one project-scoped instruction entry. The removal is announced to all sessions in the project at the next step boundary.

Parameters:
- `key: string` Instruction entry key (lowercase alphanumerics plus . _ -)

Returns: nothing

## Types

- `InstructionEntry.Info`: `{ key: string; value: unknown }`
- `Project`: `{ id: string; canonical: string; vcs?: string; name?: string; icon?: Project.Icon; commands?: Project.Commands; time: Project.Time; sandboxes: string[] }`
- `Project.Commands`: `{ start?: string }`
- `Project.Icon`: `{ url?: string; override?: string; color?: string }`
- `Project.Time`: `{ created: number; updated: number; active: number; archived?: number }`
