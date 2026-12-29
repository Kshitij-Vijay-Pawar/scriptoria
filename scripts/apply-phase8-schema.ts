import { neon } from "@neondatabase/serverless";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const sql = neon(url);

  await sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS handle TEXT`;
  await sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio TEXT`;
  await sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website_url TEXT`;
  await sql`ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS profiles_handle_unique ON profiles (handle) WHERE handle IS NOT NULL`;

  await sql`
    CREATE TABLE IF NOT EXISTS user_api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      label TEXT NOT NULL,
      base_url TEXT,
      encrypted_key TEXT NOT NULL,
      iv TEXT NOT NULL,
      auth_tag TEXT NOT NULL,
      key_last4 TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS user_api_keys_user_id_idx ON user_api_keys (user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS script_launches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      script_id UUID NOT NULL REFERENCES scripts(id) ON DELETE CASCADE,
      owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      logline TEXT,
      genre TEXT,
      license_type TEXT NOT NULL DEFAULT 'read_only',
      published_snapshot_json JSONB NOT NULL,
      published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS script_launches_owner_id_idx ON script_launches (owner_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS feed_posts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      launch_id UUID REFERENCES script_launches(id) ON DELETE SET NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS feed_posts_author_id_idx ON feed_posts (author_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS post_engagements (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      post_id UUID NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      engagement_type TEXT NOT NULL,
      reply_content TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS post_engagements_post_id_idx ON post_engagements (post_id)`;

  console.log("Phase 8 schema applied cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
