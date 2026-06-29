import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';
import { config } from '../config';

let io: SocketIOServer | null = null;

export function initializeWebSocket(httpServer: HTTPServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    if (token) {
      try {
        const decoded = jwt.verify(token as string, config.jwt.secret);
        (socket as any).user = decoded;
      } catch {
        // Allow connection without auth for progress tracking
      }
    }
    next();
  });

  io.on('connection', (socket: Socket) => {
    console.log(`WebSocket client connected: ${socket.id}`);

    socket.on('subscribe:merge', (jobId: string) => {
      socket.join(`merge:${jobId}`);
    });

    socket.on('unsubscribe:merge', (jobId: string) => {
      socket.leave(`merge:${jobId}`);
    });

    socket.on('subscribe:project', (projectId: string) => {
      socket.join(`project:${projectId}`);
    });

    socket.on('disconnect', () => {
      console.log(`WebSocket client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function emitMergeProgress(jobId: string, data: {
  stepId?: string;
  operation?: string;
  progress: number;
  message: string;
  status: string;
}): void {
  if (io) {
    io.to(`merge:${jobId}`).emit('merge:progress', {
      type: 'merge_step_progress',
      data: {
        jobId,
        ...data,
      },
    });
  }
}

export function emitProjectUpdate(projectId: string, data: any): void {
  if (io) {
    io.to(`project:${projectId}`).emit('project:update', data);
  }
}

export function getIO(): SocketIOServer | null {
  return io;
}
