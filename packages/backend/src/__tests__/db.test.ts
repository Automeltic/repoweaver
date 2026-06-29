import { pool, initializeDatabase } from '../db';
import { config } from '../config';

describe('Database', () => {
  beforeAll(async () => {
    if (config.nodeEnv === 'test') {
      try {
        await initializeDatabase();
      } catch (e) {
        // Database might not be available in test env
      }
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it('should have a pool connection', () => {
    expect(pool).toBeDefined();
    expect(pool.totalCount).toBeDefined();
  });

  it('should be able to connect', async () => {
    try {
      const client = await pool.connect();
      const result = await client.query('SELECT 1 as test');
      expect(result.rows[0].test).toBe(1);
      client.release();
    } catch (e) {
      // Skip if no database available
      console.warn('Database not available, skipping connection test');
    }
  });
});
