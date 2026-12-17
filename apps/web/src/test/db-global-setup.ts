import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

/**
 * Prepara o banco de testes de integração (só roda se TEST_DATABASE_URL estiver definida).
 * DESTRUTIVO: recria os schemas public/app/auth. Por isso exige que o nome do banco termine em "_test".
 */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;

  const databaseName = new URL(url).pathname.replace(/^\//, "");
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `TEST_DATABASE_URL deve apontar para um banco terminado em "_test" (recebido: "${databaseName}").`,
    );
  }

  const migrationsDir = fileURLToPath(new URL("../../../../prisma/migrations/", import.meta.url));
  const migrations = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("drop schema if exists app cascade");
    await client.query("drop schema if exists auth cascade");
    await client.query("drop schema public cascade");
    await client.query("create schema public");
    for (const name of migrations) {
      await client.query(readFileSync(`${migrationsDir}${name}/migration.sql`, "utf8"));
    }
  } finally {
    await client.end();
  }
}
