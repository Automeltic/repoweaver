import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useMergeProgressStore } from '../stores';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

export function useWebSocket() {
  const socketRef = useRef<Socket | null>(null);
  const setProgress = useMergeProgressStore((s) => s.setProgress);

  useEffect(() => {
    const token = localStorage.getItem('token');
    socketRef.current = io(WS_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socketRef.current.on('connect', () => {
      console.log('WebSocket connected');
    });

    socketRef.current.on('merge:progress', (data) => {
      if (data.data) {
        setProgress({
          jobId: data.data.jobId,
          progress: data.data.progress,
          message: data.data.message,
          status: data.data.status,
        });
      }
    });

    socketRef.current.on('disconnect', () => {
      console.log('WebSocket disconnected');
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [setProgress]);

  const subscribeToMerge = useCallback((jobId: string) => {
    socketRef.current?.emit('subscribe:merge', jobId);
  }, []);

  const subscribeToProject = useCallback((projectId: string) => {
    socketRef.current?.emit('subscribe:project', projectId);
  }, []);

  return { subscribeToMerge, subscribeToProject };
}
