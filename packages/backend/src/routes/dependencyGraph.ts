import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const plan = await pool.query('SELECT id FROM merge_plans WHERE project_id = $1', [projectId]);
    if (plan.rows.length === 0) {
      res.json({ nodes: [], edges: [] });
      return;
    }

    const repos = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [projectId]);
    const edges = await pool.query('SELECT * FROM dependency_edges WHERE merge_plan_id = $1', [plan.rows[0].id]);

    const nodes = repos.rows.map((r: any) => ({
      id: r.id,
      label: r.local_path || r.remote_url.split('/').pop()?.replace('.git', '') || r.remote_url,
      type: 'repository',
      status: r.clone_status,
    }));

    res.json({
      nodes,
      edges: edges.rows.map((e: any) => ({
        id: e.id,
        source: e.source_repo_id,
        target: e.target_repo_id,
        type: e.dependency_type,
        label: e.dependency_type,
      })),
    });
  } catch (error) {
    console.error('Get dependency graph error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
