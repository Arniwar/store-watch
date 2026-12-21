import { PrismaClient } from "@prisma/client";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "storewatch-"));
  const file = join(dir, "sandbox.db");
  const sqlite = new DatabaseSync(file);
  for (const migration of readdirSync("prisma/migrations").sort()) {
    if (/^\d+_/.test(migration))
      sqlite.exec(readFileSync(join("prisma/migrations", migration, "migration.sql"), "utf8"));
  }
  sqlite.close();
  const db = new PrismaClient({ datasourceUrl: "file:" + file.replaceAll("\\", "/") });
  return {
    db,
    close: async () => {
      await db.$disconnect();
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
