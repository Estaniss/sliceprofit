import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// O Next.js lê as variáveis de apps/web; o Prisma CLI usa o mesmo arquivo.
config({ path: "apps/web/.env.local", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Conexão direta (sem pooler) usada por migrações. A aplicação usa DATABASE_URL.
    url: process.env.DIRECT_URL ?? "",
  },
});
