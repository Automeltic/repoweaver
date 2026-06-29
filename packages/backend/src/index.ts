import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import http from 'http';
import { config } from './config';
import { initializeDatabase } from './db';
import { initializeWebSocket } from './services/websocket';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import repositoryRoutes from './routes/repositories';
import mergePlanRoutes from './routes/mergePlans';
import conflictRoutes from './routes/conflicts';
import dependencyGraphRoutes from './routes/dependencyGraph';
import exportImportRoutes from './routes/exportImport';

const app = express();
const server = http.createServer(app);

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/projects/:projectId/repositories', repositoryRoutes);
app.use('/api/v1/projects/:projectId/merge-plan', mergePlanRoutes);
app.use('/api/v1/conflicts', conflictRoutes);
app.use('/api/v1/projects/:projectId/dependency-graph', dependencyGraphRoutes);
app.use('/api/v1/projects/:projectId', exportImportRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

async function start(): Promise<void> {
  try {
    await initializeDatabase();
    initializeWebSocket(server);

    server.listen(config.port, () => {
      console.log(`RepoWeaver API server running on port ${config.port}`);
      console.log(`Environment: ${config.nodeEnv}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();

export { app, server };
