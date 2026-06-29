import { Router, Request, Response } from 'express';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';

const router = Router({ mergeParams: true });

router.use(authenticate);

router.post('/export', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const repos = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [projectId]);
    const plan = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);
    const edges = plan.rows.length > 0
      ? await pool.query('SELECT * FROM dependency_edges WHERE merge_plan_id = $1', [plan.rows[0].id])
      : { rows: [] };

    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      project: {
        name: project.rows[0].name,
        description: project.rows[0].description,
        targetDirectory: project.rows[0].target_directory,
      },
      repositories: repos.rows.map((r: any) => ({
        remoteUrl: r.remote_url,
        localPath: r.local_path,
        defaultBranch: r.default_branch,
      })),
      mergePlan: plan.rows.length > 0 ? {
        strategy: plan.rows[0].strategy,
        conflictResolution: plan.rows[0].conflict_resolution,
      } : null,
      dependencies: edges.rows.map((e: any) => ({
        source: e.source_repo_id,
        target: e.target_repo_id,
        type: e.dependency_type,
      })),
    };

    res.json({ exportData });
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/import', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const { exportData } = req.body;

    if (!exportData || !exportData.repositories || !exportData.mergePlan) {
      res.status(400).json({ error: 'Invalid export data' });
      return;
    }

    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    if (exportData.project) {
      await pool.query(
        'UPDATE projects SET name = $1, description = $2, target_directory = $3 WHERE id = $4',
        [exportData.project.name, exportData.project.description, exportData.project.targetDirectory, projectId]
      );
    }

    for (const repo of exportData.repositories) {
      await pool.query(
        'INSERT INTO repositories (project_id, remote_url, local_path, default_branch) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
        [projectId, repo.remoteUrl, repo.localPath, repo.defaultBranch || 'main']
      );
    }

    const existingPlan = await pool.query('SELECT id FROM merge_plans WHERE project_id = $1', [projectId]);
    if (existingPlan.rows.length > 0) {
      await pool.query(
        'UPDATE merge_plans SET strategy = $1, conflict_resolution = $2 WHERE project_id = $3',
        [exportData.mergePlan.strategy, exportData.mergePlan.conflictResolution, projectId]
      );
    } else {
      await pool.query(
        'INSERT INTO merge_plans (project_id, strategy, conflict_resolution) VALUES ($1, $2, $3)',
        [projectId, exportData.mergePlan.strategy, exportData.mergePlan.conflictResolution]
      );
    }

    res.json({ message: 'Import successful' });
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
