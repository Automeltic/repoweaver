import Queue from 'bull';
import { config } from '../config';
import { pool } from '../db';
import { gitEngine } from '../services/gitEngine';
import { dependencyGraphBuilder } from '../services/dependencyGraph';
import { emitMergeProgress, emitProjectUpdate } from '../services/websocket';

export const MergeQueue = new Queue('merge-operations', config.redis.url, {
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

MergeQueue.process('merge', async (job) => {
  const { projectId, mergePlanId, userId } = job.data;

  try {
    const repos = await pool.query('SELECT * FROM repositories WHERE project_id = $1', [projectId]);
    const plan = await pool.query('SELECT * FROM merge_plans WHERE id = $1', [mergePlanId]);

    if (repos.rows.length === 0 || plan.rows.length === 0) {
      throw new Error('Missing repositories or merge plan');
    }

    const steps = await pool.query(
      'SELECT * FROM merge_steps WHERE merge_plan_id = $1 ORDER BY step_order',
      [mergePlanId]
    );

    for (const step of steps.rows) {
      await pool.query('UPDATE merge_steps SET status = $1, started_at = NOW() WHERE id = $2', ['running', step.id]);

      emitMergeProgress(job.id!.toString(), {
        stepId: step.id,
        operation: step.operation,
        progress: Math.round((step.step_order / steps.rows.length) * 100),
        message: `Executing step: ${step.operation}`,
        status: 'running',
      });

      try {
        switch (step.operation) {
          case 'clone':
            for (const repo of repos.rows) {
              emitMergeProgress(job.id!.toString(), {
                stepId: step.id,
                operation: 'clone',
                progress: 0,
                message: `Cloning ${repo.remote_url}...`,
                status: 'running',
              });

              await pool.query('UPDATE repositories SET clone_status = $1 WHERE id = $2', ['cloning', repo.id]);
              await gitEngine.cloneRepository(repo.remote_url, repo.id);
              await pool.query('UPDATE repositories SET clone_status = $1, last_cloned_at = NOW() WHERE id = $2', ['ready', repo.id]);
            }
            break;

          case 'rewrite':
            for (const repo of repos.rows) {
              const repoDir = `${config.git.cloneDir}/${repo.id}`;
              const prefix = plan.rows[0].strategy === 'rebase' ? repo.local_path || 'packages' : repo.local_path || 'packages';
              await gitEngine.rewriteHistory(repoDir, prefix);

              const branches = await gitEngine.getBranches(repoDir);
              for (const branch of branches) {
                const commit = (await gitEngine.getCommitHistory(repoDir, 1))[0];
                await pool.query(
                  'INSERT INTO branches (repository_id, name, latest_commit_sha) VALUES ($1, $2, $3) ON CONFLICT (repository_id, name) DO UPDATE SET latest_commit_sha = $3',
                  [repo.id, branch, commit?.sha || null]
                );
              }
            }
            break;

          case 'stitch': {
            const sourceDirs = repos.rows.map((r: any) => `${config.git.cloneDir}/${r.id}`);
            const targetDir = `${config.git.cloneDir}/monorepo-${projectId}`;
            await gitEngine.stitchBranches(targetDir, sourceDirs);
            break;
          }

          case 'resolve': {
            const targetDir = `${config.git.cloneDir}/monorepo-${projectId}`;
            const conflicts = await gitEngine.detectConflicts(targetDir);

            for (const conflict of conflicts) {
              await pool.query(
                'INSERT INTO conflicts (merge_step_id, file_path, conflict_type) VALUES ($1, $2, $3)',
                [step.id, conflict.filePath, conflict.conflictType]
              );
            }

            if (plan.rows[0].conflict_resolution === 'auto') {
              for (const conflict of conflicts) {
                await pool.query(
                  'INSERT INTO resolutions (conflict_id, strategy) VALUES ($1, $2)',
                  [conflict.id || 'auto_skip', 'overwrite']
                );
              }
            }
            break;
          }

          case 'finalize': {
            const targetDir = `${config.git.cloneDir}/monorepo-${projectId}`;
            const project = (await pool.query('SELECT * FROM projects WHERE id = $1', [projectId])).rows[0];
            await gitEngine.finalizeMerge(targetDir, project.target_directory);

            const repoDirs = new Map<string, string>();
            for (const repo of repos.rows) {
              repoDirs.set(repo.id, `${config.git.cloneDir}/${repo.id}`);
            }
            const edges = await dependencyGraphBuilder.buildGraph(repoDirs);

            for (const edge of edges) {
              await pool.query(
                'INSERT INTO dependency_edges (merge_plan_id, source_repo_id, target_repo_id, dependency_type, source_file, target_file) VALUES ($1, $2, $3, $4, $5, $6)',
                [mergePlanId, edge.sourceRepoId, edge.targetRepoId, edge.dependencyType, edge.sourceFile, edge.targetFile]
              );
            }
            break;
          }
        }

        await pool.query('UPDATE merge_steps SET status = $1, completed_at = NOW() WHERE id = $2', ['completed', step.id]);
      } catch (stepError: any) {
        await pool.query(
          'UPDATE merge_steps SET status = $1, error_message = $2, completed_at = NOW() WHERE id = $3',
          ['failed', stepError.message, step.id]
        );
        throw stepError;
      }
    }

    await pool.query('UPDATE merge_plans SET status = $1, updated_at = NOW() WHERE id = $2', ['completed', mergePlanId]);
    await pool.query('UPDATE projects SET status = $1, updated_at = NOW() WHERE id = $2', ['completed', projectId]);

    emitMergeProgress(job.id!.toString(), {
      progress: 100,
      message: 'Merge completed successfully',
      status: 'completed',
    });

    emitProjectUpdate(projectId, { status: 'completed' });

    for (const repo of repos.rows) {
      await gitEngine.cleanup(`${config.git.cloneDir}/${repo.id}`);
    }

    return { success: true, projectId };
  } catch (error: any) {
    await pool.query('UPDATE merge_plans SET status = $1, updated_at = NOW() WHERE id = $2', ['failed', mergePlanId]);
    await pool.query('UPDATE projects SET status = $1, updated_at = NOW() WHERE id = $2', ['failed', projectId]);

    emitMergeProgress(job.id!.toString(), {
      progress: 0,
      message: `Merge failed: ${error.message}`,
      status: 'failed',
    });

    emitProjectUpdate(projectId, { status: 'failed', error: error.message });

    throw error;
  }
});

MergeQueue.on('completed', (job) => {
  console.log(`Merge job ${job.id} completed for project ${job.data.projectId}`);
});

MergeQueue.on('failed', (job, err) => {
  console.error(`Merge job ${job.id} failed for project ${job.data.projectId}:`, err.message);
});
