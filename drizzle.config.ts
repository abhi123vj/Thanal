import { defineConfig } from "drizzle-kit";

// Used only to generate SQL files. `npm run db:migrate` applies them.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
