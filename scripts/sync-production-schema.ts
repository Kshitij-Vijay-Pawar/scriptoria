import { neon } from "@neondatabase/serverless";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const sql = neon(url);

  // Ensure pgvector extension exists
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;

  // 1. Additive columns on existing tables (Phases 9-15)
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS custom_title TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS time_of_day TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS objective TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS conflict TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS emotional_tone TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS story_purpose TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS importance TEXT NOT NULL DEFAULT 'supporting'`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS estimated_duration_sec INTEGER`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft'`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS scene_notes TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS sound_music_notes TEXT`;
  await sql`ALTER TABLE scenes ADD COLUMN IF NOT EXISTS attachments_json JSONB NOT NULL DEFAULT '[]'::jsonb`;

  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS motivation TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS goals TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS fears TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS strengths TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS weaknesses TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS secrets TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS dialogue_style TEXT`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS intro_scene_id UUID`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS final_scene_id UUID`;
  await sql`ALTER TABLE characters ADD COLUMN IF NOT EXISTS visual_studio_json JSONB NOT NULL DEFAULT '{}'::jsonb`;

  await sql`ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general'`;
  await sql`ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS context_config_json JSONB NOT NULL DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS summary TEXT`;

  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS attachments_json JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS used_context_snapshot_json JSONB`;
  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS is_bookmarked BOOLEAN NOT NULL DEFAULT false`;

  // 2. Phase 9 tables: mentions & IDE productivity
  await sql`
    CREATE TABLE IF NOT EXISTS entity_aliases (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL,
      entity_id UUID NOT NULL,
      alias TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS entity_aliases_project_id_idx ON entity_aliases (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS entity_aliases_entity_idx ON entity_aliases (entity_type, entity_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS idea_inbox (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'inbox',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idea_inbox_project_id_idx ON idea_inbox (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idea_inbox_user_id_idx ON idea_inbox (user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS scene_mentions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL,
      entity_id UUID NOT NULL,
      block_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS scene_mentions_project_id_idx ON scene_mentions (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS scene_mentions_scene_id_idx ON scene_mentions (scene_id)`;
  await sql`CREATE INDEX IF NOT EXISTS scene_mentions_entity_idx ON scene_mentions (entity_type, entity_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS scene_props (
      scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      prop_id UUID NOT NULL REFERENCES props(id) ON DELETE CASCADE,
      is_auto_detected BOOLEAN NOT NULL DEFAULT true,
      PRIMARY KEY (scene_id, prop_id)
    )
  `;

  // 3. Phase 10 tables: visual boards & relationship evolution
  await sql`
    CREATE TABLE IF NOT EXISTS visual_boards (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      board_type TEXT NOT NULL DEFAULT 'main',
      engine TEXT NOT NULL DEFAULT 'tldraw',
      act_id UUID REFERENCES acts(id) ON DELETE SET NULL,
      canvas_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS visual_boards_project_id_idx ON visual_boards (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS conspiracy_links (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      board_id UUID NOT NULL REFERENCES visual_boards(id) ON DELETE CASCADE,
      source_node_id TEXT NOT NULL,
      target_node_id TEXT NOT NULL,
      label TEXT NOT NULL,
      note TEXT,
      visibility TEXT NOT NULL DEFAULT 'writer_only',
      reveal_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS conspiracy_links_board_id_idx ON conspiracy_links (board_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS relationship_evolutions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      relationship_id UUID NOT NULL REFERENCES character_relationships(id) ON DELETE CASCADE,
      act_or_scene_ref TEXT NOT NULL,
      relationship_type TEXT NOT NULL DEFAULT 'Friendship',
      emotional_status TEXT NOT NULL DEFAULT 'Neutral',
      is_secret BOOLEAN NOT NULL DEFAULT false,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS relationship_evolutions_rel_id_idx ON relationship_evolutions (relationship_id)`;

  // 4. Phase 11 tables: story intelligence, trackers & world-building
  await sql`
    CREATE TABLE IF NOT EXISTS character_arcs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      starting_state TEXT NOT NULL DEFAULT '',
      turning_points_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      ending_state TEXT NOT NULL DEFAULT '',
      arc_type TEXT NOT NULL DEFAULT 'positive_change',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS character_arcs_project_id_idx ON character_arcs (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS foreshadowing_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      setup_scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      setup_note TEXT NOT NULL,
      payoff_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      payoff_note TEXT,
      status TEXT NOT NULL DEFAULT 'planted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS foreshadowing_items_project_id_idx ON foreshadowing_items (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS plot_threads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      start_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      resolution_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'open',
      color TEXT NOT NULL DEFAULT '#1E3A5F',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS plot_threads_project_id_idx ON plot_threads (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS story_secrets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      reveal_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS story_secrets_project_id_idx ON story_secrets (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS secret_knowledge (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      secret_id UUID NOT NULL REFERENCES story_secrets(id) ON DELETE CASCADE,
      character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      state TEXT NOT NULL DEFAULT 'unaware',
      changed_in_scene_id UUID REFERENCES scenes(id) ON DELETE SET NULL,
      notes TEXT
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS secret_knowledge_secret_id_idx ON secret_knowledge (secret_id)`;
  await sql`CREATE INDEX IF NOT EXISTS secret_knowledge_character_id_idx ON secret_knowledge (character_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS world_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'cultural_details',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      linked_scene_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS world_entries_project_id_idx ON world_entries (project_id)`;

  // 5. Phase 13 tables: pre-production studio
  await sql`
    CREATE TABLE IF NOT EXISTS casting_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
      actor_name TEXT NOT NULL,
      is_preferred BOOLEAN NOT NULL DEFAULT false,
      reference_image_asset_id UUID,
      suitability_notes TEXT,
      status TEXT NOT NULL DEFAULT 'shortlisted',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS casting_entries_project_id_idx ON casting_entries (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS production_elements (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'prop',
      name TEXT NOT NULL,
      notes TEXT,
      is_auto_extracted BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS production_elements_project_id_idx ON production_elements (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS production_elements_scene_id_idx ON production_elements (scene_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS shot_lists (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      shot_number TEXT NOT NULL,
      shot_size TEXT NOT NULL DEFAULT 'Medium Shot',
      camera_angle TEXT NOT NULL DEFAULT 'Eye Level',
      camera_movement TEXT NOT NULL DEFAULT 'Static',
      lens_reference TEXT,
      description TEXT NOT NULL DEFAULT '',
      character_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
      estimated_duration_sec INTEGER,
      storyboard_asset_id UUID,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS shot_lists_project_id_idx ON shot_lists (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS shot_lists_scene_id_idx ON shot_lists (scene_id)`;

  // 6. Phase 14 table: Git-like single-branch script commits
  await sql`
    CREATE TABLE IF NOT EXISTS script_commits (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      script_id UUID NOT NULL REFERENCES scripts(id) ON DELETE CASCADE,
      author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      commit_number INTEGER NOT NULL,
      parent_commit_id UUID,
      message TEXT NOT NULL,
      description TEXT,
      snapshot_json JSONB NOT NULL,
      stats_json JSONB NOT NULL,
      is_restore_commit BOOLEAN NOT NULL DEFAULT false,
      restored_from_commit_id UUID,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS script_commits_project_id_idx ON script_commits (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS script_commits_script_id_idx ON script_commits (script_id)`;

  // 7. Social reading platform: views, likes, bookmarks, comments, followers
  await sql`ALTER TABLE script_launches ADD COLUMN IF NOT EXISTS view_count INTEGER NOT NULL DEFAULT 0`;

  await sql`
    CREATE TABLE IF NOT EXISTS launch_engagements (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      launch_id UUID NOT NULL REFERENCES script_launches(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      engagement_type TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS launch_engagements_launch_id_idx ON launch_engagements (launch_id)`;
  await sql`CREATE INDEX IF NOT EXISTS launch_engagements_user_id_idx ON launch_engagements (user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS launch_comments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      launch_id UUID NOT NULL REFERENCES script_launches(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS launch_comments_launch_id_idx ON launch_comments (launch_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      following_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (follower_id, following_id)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS user_follows_following_id_idx ON user_follows (following_id)`;

  // 8. Collaboration: email invites (max 5) and line-referenced review notes
  await sql`
    CREATE TABLE IF NOT EXISTS project_collaborators (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      invited_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
      invited_email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'commenter',
      status TEXT NOT NULL DEFAULT 'pending',
      invite_token TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      accepted_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS project_collaborators_project_id_idx ON project_collaborators (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS project_collaborators_user_id_idx ON project_collaborators (user_id)`;
  await sql`CREATE INDEX IF NOT EXISTS project_collaborators_email_idx ON project_collaborators (invited_email)`;

  await sql`
    CREATE TABLE IF NOT EXISTS scene_review_notes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      scene_id UUID NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
      author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      line_number INTEGER NOT NULL,
      line_excerpt TEXT,
      content TEXT NOT NULL,
      resolved BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS scene_review_notes_project_id_idx ON scene_review_notes (project_id)`;
  await sql`CREATE INDEX IF NOT EXISTS scene_review_notes_scene_id_idx ON scene_review_notes (scene_id)`;

  // 9. Remove deprecated storyboard tables
  await sql`DROP TABLE IF EXISTS storyboard_frames CASCADE`;
  await sql`DROP TABLE IF EXISTS storyboards CASCADE`;

  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;
  console.log(`Production schema sync complete. Total public tables: ${tables.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
