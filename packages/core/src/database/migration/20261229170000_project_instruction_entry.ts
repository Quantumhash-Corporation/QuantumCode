import type { DatabaseMigration } from "../migration.js"

// One row per project-scoped instruction entry. Independent of `instruction_entry` so
// existing per-session data and downgrades stay safe. Session entries can override
// project entries at the same key because they live under distinct instructions namespaces.
const migration: DatabaseMigration.Migration = {
  id: "20261229170000_project_instruction_entry",
  statements: [
    `
      CREATE TABLE \`project_instruction_entry\` (
        \`project_id\` text NOT NULL,
        \`key\` text NOT NULL,
        \`value\` text,
        \`removed\` integer DEFAULT false NOT NULL,
        \`time_created\` integer NOT NULL,
        \`time_updated\` integer NOT NULL,
        CONSTRAINT \`project_instruction_entry_pk\` PRIMARY KEY(\`project_id\`, \`key\`),
        CONSTRAINT \`fk_project_instruction_entry_project_id_project_id_fk\` FOREIGN KEY (\`project_id\`) REFERENCES \`project\`(\`id\`) ON DELETE CASCADE
      );
    `,
  ],
}

export default migration
