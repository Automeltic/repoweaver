import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router({ mergeParams: true });

router.use(authenticate);

const addRepoSchema = z.object({
  body: z.object({
    remoteUrl: z.string().url().min(1).max(1000),
    localPath: z.string().optional(),
    defaultBranch: z.string().optional(),
  }),
});

router.post('/', validate(addRepoSchema), async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const { remoteUrl, localPath, defaultBranch } = req.body;

    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const result = await pool.query(
      'INSERT INTO repositories (project_id, remote_url, local_path, default_branch) VALUES ($1, $2, $3, $4) RETURNING *',
      [projectId, remoteUrl, localPath || null, defaultBranch || 'main']
    );

    res.status(201).json({ repository: formatRepository(result.rows[0]) });
  } catch (error) {
    console.error('Add repository error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const result = await pool.query(
      'SELECT r.*, (SELECT json_agg(json_build_object(\'id\', b.id, \'name\', b.name, \'latestCommitSha\', b.latest_commit_sha)) FROM branches b WHERE b.repository_id = r.id) as branches FROM repositories r WHERE r.project_id = $1',
      [projectId]
    );
    res.json({ repositories: result.rows.map(formatRepository) });
  } catch (error) {
    console.error('List repositories error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:repoId', async (req: Request, res: Response) => {
  try {
    const { projectId, repoId } = req.params;
    const result = await pool.query(
      'DELETE FROM repositories WHERE id = $1 AND project_id = $2 RETURNING id',
      [repoId, projectId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Repository not found' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error('Delete repository error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function formatRepository(row: any) {
  return {
    id: row.id,
    projectId: row.project_id,
    remoteUrl: row.remote_url,
    localPath: row.local_path,
    defaultBranch: row.default_branch,
    cloneStatus: row.clone_status,
    lastClonedAt: row.last_cloned_at,
    createdAt: row.created_at,
    branches: row.branches || [],
  };
}

export default router;
