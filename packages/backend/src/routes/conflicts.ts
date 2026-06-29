import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate);

const resolveSchema = z.object({
  body: z.object({
    strategy: z.enum(['rename', 'overwrite', 'keep_both', 'manual_edit']),
    resolvedContent: z.string().optional(),
  }),
});

router.put('/:id/resolve', validate(resolveSchema), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { strategy, resolvedContent } = req.body;

    const conflict = await pool.query('SELECT * FROM conflicts WHERE id = $1', [id]);
    if (conflict.rows.length === 0) {
      res.status(404).json({ error: 'Conflict not found' });
      return;
    }

    const existingResolution = await pool.query('SELECT * FROM resolutions WHERE conflict_id = $1', [id]);
    if (existingResolution.rows.length > 0) {
      await pool.query(
        'UPDATE resolutions SET strategy = $1, resolved_content = $2, resolved_by = $3 WHERE conflict_id = $4',
        [strategy, resolvedContent || null, req.user!.userId, id]
      );
    } else {
      await pool.query(
        'INSERT INTO resolutions (conflict_id, strategy, resolved_content, resolved_by) VALUES ($1, $2, $3, $4)',
        [id, strategy, resolvedContent || null, req.user!.userId]
      );
    }

    await pool.query('UPDATE conflicts SET status = $1 WHERE id = $2', ['resolved', id]);

    res.json({ conflict: { id, status: 'resolved', strategy } });
  } catch (error) {
    console.error('Resolve conflict error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const conflict = await pool.query(
      'SELECT c.*, r.strategy as resolution_strategy, r.resolved_content FROM conflicts c LEFT JOIN resolutions r ON r.conflict_id = c.id WHERE c.id = $1',
      [id]
    );
    if (conflict.rows.length === 0) {
      res.status(404).json({ error: 'Conflict not found' });
      return;
    }
    res.json({ conflict: conflict.rows[0] });
  } catch (error) {
    console.error('Get conflict error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
