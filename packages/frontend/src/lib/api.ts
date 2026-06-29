import { useAuthStore } from '../stores';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  if (response.status === 204) return undefined as T;
  return response.json();
}

export const api = {
  auth: {
    register: (data: { email: string; password: string; displayName: string }) =>
      request<{ token: string; user: any }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: { email: string; password: string }) =>
      request<{ token: string; user: any }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request<{ user: any }>('/auth/me'),
  },
  projects: {
    list: (page = 1, limit = 20) =>
      request<{ projects: any[]; total: number }>(`/projects?page=${page}&limit=${limit}`),
    create: (data: { name: string; description?: string; targetDirectory: string }) =>
      request<{ project: any }>('/projects', { method: 'POST', body: JSON.stringify(data) }),
    get: (id: string) => request<{ project: any; repositories: any[]; mergePlan: any }>(`/projects/${id}`),
    update: (id: string, data: { name?: string; description?: string }) =>
      request<{ project: any }>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<void>(`/projects/${id}`, { method: 'DELETE' }),
  },
  repositories: {
    add: (projectId: string, data: { remoteUrl: string; localPath?: string; defaultBranch?: string }) =>
      request<{ repository: any }>(`/projects/${projectId}/repositories`, { method: 'POST', body: JSON.stringify(data) }),
    list: (projectId: string) =>
      request<{ repositories: any[] }>(`/projects/${projectId}/repositories`),
    remove: (projectId: string, repoId: string) =>
      request<void>(`/projects/${projectId}/repositories/${repoId}`, { method: 'DELETE' }),
  },
  mergePlans: {
    create: (projectId: string, data: { strategy?: string; conflictResolution?: string }) =>
      request<{ mergePlan: any }>(`/projects/${projectId}/merge-plan`, { method: 'POST', body: JSON.stringify(data) }),
    get: (projectId: string) =>
      request<{ mergePlan: any; steps: any[]; conflicts: any[] }>(`/projects/${projectId}/merge-plan`),
    preview: (projectId: string) =>
      request<{ preview: any }>(`/projects/${projectId}/merge-plan/preview`, { method: 'POST' }),
    execute: (projectId: string) =>
      request<{ jobId: string; status: string; estimatedDuration: string }>(`/projects/${projectId}/merge-plan/execute`, { method: 'POST' }),
    status: (projectId: string) =>
      request<{ status: string; progress: number; currentStep: any; steps: any[] }>(`/projects/${projectId}/merge-plan/status`),
  },
  conflicts: {
    resolve: (id: string, data: { strategy: string; resolvedContent?: string }) =>
      request<{ conflict: any }>(`/conflicts/${id}/resolve`, { method: 'PUT', body: JSON.stringify(data) }),
    get: (id: string) => request<{ conflict: any }>(`/conflicts/${id}`),
  },
  dependencyGraph: {
    get: (projectId: string) =>
      request<{ nodes: any[]; edges: any[] }>(`/projects/${projectId}/dependency-graph`),
  },
  exportImport: {
    export: (projectId: string) =>
      request<{ exportData: any }>(`/projects/${projectId}/export`, { method: 'POST' }),
    import: (projectId: string, exportData: any) =>
      request<{ message: string }>(`/projects/${projectId}/import`, { method: 'POST', body: JSON.stringify({ exportData }) }),
  },
};
