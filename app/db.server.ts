import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import invariant from "tiny-invariant";

import { PrismaClient } from "../generated/prisma/client";

function createClient() {
  invariant(process.env.DATABASE_URL, "DATABASE_URL must be set");

  // Prisma 5 stored dates as integer epoch milliseconds, which is what the
  // existing databases hold. The adapter's default is ISO text, which would
  // mix both types in one column.
  const adapter = new PrismaBetterSqlite3(
    { url: process.env.DATABASE_URL },
    { timestampFormat: "unixepoch-ms" }
  );

  return new PrismaClient({ adapter });
}

let prisma: PrismaClient;

declare global {
  var __db__: PrismaClient;
}

// this is needed because in development we don't want to restart
// the server with every change, but we want to make sure we don't
// create a new connection to the DB with every change either.
// in production we'll have a single connection to the DB.
if (process.env.NODE_ENV === "production") {
  prisma = createClient();
} else {
  if (!global.__db__) {
    global.__db__ = createClient();
  }
  prisma = global.__db__;
  prisma.$connect();
}

export { prisma };
