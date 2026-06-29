import { Pool } from 'pg';
import { config } from './index';

export const pool = new Pool({
  connectionString: config.database.url,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err);
});

export async function initializeDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        display_name VARCHAR(100) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS projects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        target_directory VARCHAR(500) NOT NULL,
        status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft','in_progress','completed','failed')),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS repositories (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        remote_url VARCHAR(1000) NOT NULL,
        local_path VARCHAR(500),
        default_branch VARCHAR(255) DEFAULT 'main',
        clone_status VARCHAR(20) DEFAULT 'pending' CHECK (clone_status IN ('pending','cloning','ready','error')),
        last_cloned_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS branches (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        latest_commit_sha VARCHAR(40),
        UNIQUE(repository_id, name)
      );

      CREATE TABLE IF NOT EXISTS merge_plans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID UNIQUE NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        strategy VARCHAR(50) DEFAULT 'rebase' CHECK (strategy IN ('rebase','merge','squash')),
        conflict_resolution VARCHAR(50) DEFAULT 'manual' CHECK (conflict_resolution IN ('manual','auto','semi')),
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','preview','executing','completed','failed')),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS merge_steps (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        merge_plan_id UUID NOT NULL REFERENCES merge_plans(id) ON DELETE CASCADE,
        step_order INT NOT NULL,
        operation VARCHAR(50) NOT NULL CHECK (operation IN ('clone','rewrite','stitch','resolve','finalize')),
        source_repo_id UUID REFERENCES repositories(id),
        target_branch VARCHAR(255),
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed')),
        started_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        error_message TEXT
      );

      CREATE TABLE IF NOT EXISTS conflicts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        merge_step_id UUID NOT NULL REFERENCES merge_steps(id) ON DELETE CASCADE,
        file_path VARCHAR(1000) NOT NULL,
        conflict_type VARCHAR(50) NOT NULL CHECK (conflict_type IN ('path_collision','content_merge','symlink')),
        source_sha VARCHAR(40),
        target_sha VARCHAR(40),
        status VARCHAR(20) DEFAULT 'unresolved' CHECK (status IN ('unresolved','resolved','skipped')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS resolutions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conflict_id UUID UNIQUE NOT NULL REFERENCES conflicts(id) ON DELETE CASCADE,
        strategy VARCHAR(50) NOT NULL CHECK (strategy IN ('rename','overwrite','keep_both','manual_edit')),
        resolved_content TEXT,
        resolved_by UUID REFERENCES users(id),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS dependency_edges (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        merge_plan_id UUID NOT NULL REFERENCES merge_plans(id) ON DELETE CASCADE,
        source_repo_id UUID NOT NULL REFERENCES repositories(id),
        target_repo_id UUID NOT NULL REFERENCES repositories(id),
        dependency_type VARCHAR(50) NOT NULL CHECK (dependency_type IN ('import','package','script')),
        source_file VARCHAR(1000),
        target_file VARCHAR(1000),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
      CREATE INDEX IF NOT EXISTS idx_repositories_project ON repositories(project_id);
      CREATE INDEX IF NOT EXISTS idx_merge_plans_project ON merge_plans(project_id);
      CREATE INDEX IF NOT EXISTS idx_conflicts_step ON conflicts(merge_step_id);
      CREATE INDEX IF NOT EXISTS idx_dependency_edges_plan ON dependency_edges(merge_plan_id);
    `);
    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database schema:', error);
    throw error;
  } finally {
    client.release();
  }
}
