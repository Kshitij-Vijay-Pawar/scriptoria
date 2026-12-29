import { neon } from "@neondatabase/serverless";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  const sql = neon(url);
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;
  const rows = await sql`
    SELECT extname, extversion
    FROM pg_extension
    WHERE extname = 'vector'
  `;
  if (rows.length === 0) {
    throw new Error("pgvector extension was not found after CREATE EXTENSION");
  }
  console.log("pgvector verified:", rows[0]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
