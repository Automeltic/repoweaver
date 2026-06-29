import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const createProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    description: z.string().optional(),
    targetDirectory: z.string().min(1).max(500),
  }),
});

const updateProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().optional(),
  }),
});

router.use(authenticate);

router.get('/', async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      'SELECT * FROM projects WHERE owner_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [req.user!.userId, limit, offset]
    );
    const countResult = await pool.query('SELECT COUNT(*) FROM projects WHERE owner_id = $1', [req.user!.userId]);

    res.json({
      projects: result.rows.map(formatProject),
      total: parseInt(countResult.rows[0].count, 10),
      page,
      limit,
    });
  } catch (error) {
    console.error('List projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', validate(createProjectSchema), async (req: Request, res: Response) => {
  try {
    const { name, description, targetDirectory } = req.body;
    const result = await pool.query(
      'INSERT INTO projects (owner_id, name, description, target_directory) VALUES ($1, $2, $3, $4) RETURNING *',
      [req.user!.userId, name, description || null, targetDirectory]
    );
    res.status(201).json({ project: formatProject(result.rows[0]) });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM projects WHERE id = $1 AND owner_id = $2',
      [req.params.id, req.user!.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const project = result.rows[0];
    const reposResult = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [project.id]);
    const mergePlanResult = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [project.id]);

    res.json({
      project: formatProject(project),
      repositories: reposResult.rows.map(formatRepository),
      mergePlan: mergePlanResult.rows.length > 0 ? formatMergePlan(mergePlanResult.rows[0]) : null,
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', validate(updateProjectSchema), async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    const result = await pool.query(
      'UPDATE projects SET name = COALESCE($1, name), description = COALESCE($2, description), updated_at = NOW() WHERE id = $3 AND owner_id = $4 RETURNING *',
      [name || null, description !== undefined ? description : null, req.params.id, req.user!.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project: formatProject(result.rows[0]) });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'DELETE FROM projects WHERE id = $1 AND owner_id = $2 RETURNING id',
      [req.params.id, req.user!.userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function formatProject(row: any) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    description: row.description,
    targetDirectory: row.target_directory,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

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
  };
}

function formatMergePlan(row: any) {
  return {
    id: row.id,
    projectId: row.project_id,
    strategy: row.strategy,
    conflictResolution: row.conflict_resolution,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export default router;
