import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { MergeQueue } from '../workers/mergeQueue';

const router = Router({ mergeParams: true });

router.use(authenticate);

const createUpdatePlanSchema = z.object({
  body: z.object({
    strategy: z.enum(['rebase', 'merge', 'squash']).optional(),
    conflictResolution: z.enum(['manual', 'auto', 'semi']).optional(),
  }),
});

router.post('/', validate(createUpdatePlanSchema), async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const { strategy, conflictResolution } = req.body;

    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const existing = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);
    let mergePlan;
    if (existing.rows.length > 0) {
      const result = await pool.query(
        'UPDATE merge_plans SET strategy = COALESCE($1, strategy), conflict_resolution = COALESCE($2, conflict_resolution), updated_at = NOW() WHERE project_id = $3 RETURNING *',
        [strategy || null, conflictResolution || null, projectId]
      );
      mergePlan = result.rows[0];
    } else {
      const result = await pool.query(
        'INSERT INTO merge_plans (project_id, strategy, conflict_resolution) VALUES ($1, $2, $3) RETURNING *',
        [projectId, strategy || 'rebase', conflictResolution || 'manual']
      );
      mergePlan = result.rows[0];
    }

    res.json({ mergePlan: formatMergePlan(mergePlan) });
  } catch (error) {
    console.error('Create/update merge plan error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const planResult = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);
    if (planResult.rows.length === 0) {
      res.json({ mergePlan: null, steps: [], conflicts: [] });
      return;
    }

    const mergePlan = planResult.rows[0];
    const stepsResult = await pool.query('SELECT * FROM merge_steps WHERE merge_plan_id = $1 ORDER BY step_order', [mergePlan.id]);
    const conflictsResult = await pool.query(
      'SELECT c.*, r.strategy as resolution_strategy FROM conflicts c LEFT JOIN resolutions r ON r.conflict_id = c.id WHERE c.merge_step_id IN (SELECT id FROM merge_steps WHERE merge_plan_id = $1)',
      [mergePlan.id]
    );

    res.json({
      mergePlan: formatMergePlan(mergePlan),
      steps: stepsResult.rows.map(formatMergeStep),
      conflicts: conflictsResult.rows.map(formatConflict),
    });
  } catch (error) {
    console.error('Get merge plan error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/preview', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const repos = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [projectId]);
    const plan = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);

    const preview = {
      project: project.rows[0].name,
      targetDirectory: project.rows[0].target_directory,
      repositories: repos.rows.map((r: any) => ({
        name: r.remote_url.split('/').pop()?.replace('.git', '') || r.remote_url,
        localPath: r.local_path,
        defaultBranch: r.default_branch,
      })),
      strategy: plan.rows[0]?.strategy || 'rebase',
      estimatedSteps: repos.rows.length * 4 + 1,
      estimatedDuration: `${repos.rows.length * 30}s`,
    };

    res.json({ preview });
  } catch (error) {
    console.error('Preview merge plan error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/execute', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const project = await pool.query('SELECT * FROM projects WHERE id = $1 AND owner_id = $2', [projectId, req.user!.userId]);
    if (project.rows.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const plan = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);
    if (plan.rows.length === 0) {
      res.status(400).json({ error: 'No merge plan configured. Create a merge plan first.' });
      return;
    }

    const repos = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [projectId]);
    if (repos.rows.length < 2) {
      res.status(400).json({ error: 'At least 2 repositories are required for a merge' });
      return;
    }

    await pool.query('UPDATE merge_plans SET status = $1 WHERE id = $2', ['executing', plan.rows[0].id]);
    await pool.query('UPDATE projects SET status = $1 WHERE id = $2', ['in_progress', projectId]);

    const mergePlanId = plan.rows[0].id;
    const steps = [
      { operation: 'clone', order: 1 },
      ...repos.rows.map((_: any, i: number) => ({ operation: 'rewrite' as const, order: i + 2 })),
      { operation: 'stitch', order: repos.rows.length + 2 },
      { operation: 'resolve', order: repos.rows.length + 3 },
      { operation: 'finalize', order: repos.rows.length + 4 },
    ];

    for (const step of steps) {
      await pool.query(
        'INSERT INTO merge_steps (merge_plan_id, step_order, operation) VALUES ($1, $2, $3)',
        [mergePlanId, step.order, step.operation]
      );
    }

    const job = await MergeQueue.add('merge', {
      projectId,
      mergePlanId,
      userId: req.user!.userId,
    });

    res.status(202).json({
      jobId: job.id.toString(),
      status: 'queued',
      estimatedDuration: `${repos.rows.length * 30}s`,
    });
  } catch (error) {
    console.error('Execute merge plan error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/status', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const plan = await pool.query('SELECT * FROM merge_plans WHERE project_id = $1', [projectId]);
    if (plan.rows.length === 0) {
      res.status(404).json({ error: 'Merge plan not found' });
      return;
    }

    const steps = await pool.query(
      'SELECT * FROM merge_steps WHERE merge_plan_id = $1 ORDER BY step_order',
      [plan.rows[0].id]
    );

    const totalSteps = steps.rows.length;
    const completedSteps = steps.rows.filter((s: any) => s.status === 'completed').length;
    const currentStep = steps.rows.find((s: any) => s.status === 'running');

    res.json({
      status: plan.rows[0].status,
      progress: totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0,
      currentStep: currentStep ? { id: currentStep.id, operation: currentStep.operation } : null,
      steps: steps.rows.map(formatMergeStep),
    });
  } catch (error) {
    console.error('Get merge status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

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

function formatMergeStep(row: any) {
  return {
    id: row.id,
    mergePlanId: row.merge_plan_id,
    stepOrder: row.step_order,
    operation: row.operation,
    sourceRepoId: row.source_repo_id,
    targetBranch: row.target_branch,
    status: row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    errorMessage: row.error_message,
  };
}

function formatConflict(row: any) {
  return {
    id: row.id,
    mergeStepId: row.merge_step_id,
    filePath: row.file_path,
    conflictType: row.conflict_type,
    sourceSha: row.source_sha,
    targetSha: row.target_sha,
    status: row.status,
    createdAt: row.created_at,
    resolutionStrategy: row.resolution_strategy || null,
  };
}

export default router;
