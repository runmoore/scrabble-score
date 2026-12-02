import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env(): `prisma generate` runs without a database (CI lint and typecheck
    // jobs, the Docker build) and env() throws when the variable is unset.
    url: process.env["DATABASE_URL"],
  },
});
