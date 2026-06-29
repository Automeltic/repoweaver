import React from 'react';
import { useAuthStore } from '../stores';
import { api } from '../lib/api';
import { useWebSocket } from '../hooks/useWebSocket';
import { useMergeProgressStore } from '../stores';

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const [project, setProject] = React.useState<any>(null);
  const [repos, setRepos] = React.useState<any[]>([]);
  const [mergePlan, setMergePlan] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [showAddRepo, setShowAddRepo] = React.useState(false);
  const [remoteUrl, setRemoteUrl] = React.useState('');
  const [localPath, setLocalPath] = React.useState('');
  const [defaultBranch, setDefaultBranch] = React.useState('main');
  const [showMergeConfig, setShowMergeConfig] = React.useState(false);
  const [strategy, setStrategy] = React.useState('rebase');
  const [conflictRes, setConflictRes] = React.useState('manual');
  const [executing, setExecuting] = React.useState(false);
  const [mergeStatus, setMergeStatus] = React.useState<any>(null);
  const [graphData, setGraphData] = React.useState<any>(null);
  const [showGraph, setShowGraph] = React.useState(false);
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const { subscribeToProject } = useWebSocket();
  const mergeProgress = useMergeProgressStore((s) => ({ progress: s.progress, message: s.message, status: s.status }));

  React.useEffect(() => {
    loadProject();
  }, [projectId]);

  React.useEffect(() => {
    if (project) {
      subscribeToProject(project.id);
    }
  }, [project]);

  const loadProject = async () => {
    try {
      const result = await api.projects.get(projectId);
      setProject(result.project);
      setRepos(result.repositories);
      setMergePlan(result.mergePlan);
      if (result.mergePlan) {
        setStrategy(result.mergePlan.strategy);
        setConflictRes(result.mergePlan.conflictResolution);
      }
    } catch (err) {
      console.error('Failed to load project:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.repositories.add(projectId, { remoteUrl, localPath: localPath || undefined, defaultBranch });
      setShowAddRepo(false);
      setRemoteUrl('');
      setLocalPath('');
      setDefaultBranch('main');
      loadProject();
    } catch (err) {
      console.error('Failed to add repository:', err);
    }
  };

  const handleRemoveRepo = async (repoId: string) => {
    if (!confirm('Remove this repository?')) return;
    try {
      await api.repositories.remove(projectId, repoId);
      loadProject();
    } catch (err) {
      console.error('Failed to remove repository:', err);
    }
  };

  const handleSaveMergeConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.mergePlans.create(projectId, { strategy, conflictResolution: conflictRes });
      setShowMergeConfig(false);
      loadProject();
    } catch (err) {
      console.error('Failed to save merge config:', err);
    }
  };

  const handleExecute = async () => {
    setExecuting(true);
    try {
      const result = await api.mergePlans.execute(projectId);
      subscribeToProject(projectId);
      const pollStatus = setInterval(async () => {
        try {
          const status = await api.mergePlans.status(projectId);
          setMergeStatus(status);
          if (status.status === 'completed' || status.status === 'failed') {
            clearInterval(pollStatus);
            setExecuting(false);
            loadProject();
          }
        } catch {
          clearInterval(pollStatus);
          setExecuting(false);
        }
      }, 2000);
    } catch (err) {
      console.error('Failed to execute merge:', err);
      setExecuting(false);
    }
  };

  const handleLoadGraph = async () => {
    try {
      const result = await api.dependencyGraph.get(projectId);
      setGraphData(result);
      setShowGraph(true);
    } catch (err) {
      console.error('Failed to load graph:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Project not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <a href="/dashboard" className="text-gray-500 hover:text-gray-700">&larr; Dashboard</a>
            <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
              project.status === 'completed' ? 'bg-green-100 text-green-700' :
              project.status === 'failed' ? 'bg-red-100 text-red-700' :
              project.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
              'bg-gray-100 text-gray-700'
            }`}>{project.status}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.displayName}</span>
            <button onClick={() => { logout(); window.location.href = '/login'; }} className="text-sm text-gray-500 hover:text-gray-700">Sign out</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {project.description && (
          <p className="text-gray-600 mb-6">{project.description}</p>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold">Repositories ({repos.length})</h2>
                <button
                  onClick={() => setShowAddRepo(true)}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                >
                  Add Repository
                </button>
              </div>

              {repos.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No repositories added yet. Add at least 2 to create a merge plan.</p>
              ) : (
                <div className="space-y-3">
                  {repos.map((repo) => (
                    <div key={repo.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                      <div>
                        <p className="font-medium text-sm">{repo.remoteUrl}</p>
                        <p className="text-xs text-gray-500">
                          Path: {repo.localPath || '(root)'} | Branch: {repo.defaultBranch} | Status: {repo.cloneStatus}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveRepo(repo.id)}
                        className="text-red-500 hover:text-red-700 text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {mergePlan && (
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h2 className="text-lg font-semibold mb-4">Merge Progress</h2>
                {mergeProgress.status !== 'idle' && (
                  <div className="mb-4">
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-primary-600 h-2.5 rounded-full transition-all"
                        style={{ width: `${mergeProgress.progress}%` }}
                      ></div>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">{mergeProgress.message}</p>
                  </div>
                )}
                {mergeStatus && mergeStatus.steps && (
                  <div className="space-y-2">
                    {mergeStatus.steps.map((step: any) => (
                      <div key={step.id} className="flex items-center gap-3 text-sm">
                        <span className={`w-2 h-2 rounded-full ${
                          step.status === 'completed' ? 'bg-green-500' :
                          step.status === 'running' ? 'bg-blue-500 animate-pulse' :
                          step.status === 'failed' ? 'bg-red-500' :
                          'bg-gray-300'
                        }`}></span>
                        <span className="capitalize">{step.operation}</span>
                        <span className="text-gray-500">{step.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold mb-4">Dependency Graph</h2>
              {!showGraph ? (
                <button
                  onClick={handleLoadGraph}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 text-sm"
                >
                  Load Dependency Graph
                </button>
              ) : graphData ? (
                <div>
                  <div className="mb-4">
                    <h3 className="text-sm font-medium text-gray-700">Nodes ({graphData.nodes.length})</h3>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {graphData.nodes.map((node: any) => (
                        <span key={node.id} className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                          {node.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-700">Edges ({graphData.edges.length})</h3>
                    <div className="space-y-1 mt-2">
                      {graphData.edges.map((edge: any) => (
                        <p key={edge.id} className="text-xs text-gray-600">
                          {edge.source} &rarr; {edge.target} ({edge.type})
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-gray-500">No graph data available</p>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <h2 className="text-lg font-semibold mb-4">Merge Configuration</h2>
              {!showMergeConfig ? (
                <div className="space-y-3">
                  {mergePlan ? (
                    <>
                      <p className="text-sm"><strong>Strategy:</strong> {mergePlan.strategy}</p>
                      <p className="text-sm"><strong>Conflict Resolution:</strong> {mergePlan.conflictResolution}</p>
                      <button
                        onClick={() => setShowMergeConfig(true)}
                        className="text-sm text-primary-600 hover:text-primary-700"
                      >
                        Edit Configuration
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setShowMergeConfig(true)}
                      className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                    >
                      Configure Merge Plan
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveMergeConfig} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Strategy</label>
                    <select
                      value={strategy}
                      onChange={(e) => setStrategy(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                    >
                      <option value="rebase">Rebase</option>
                      <option value="merge">Merge</option>
                      <option value="squash">Squash</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Conflict Resolution</label>
                    <select
                      value={conflictRes}
                      onChange={(e) => setConflictRes(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                    >
                      <option value="manual">Manual</option>
                      <option value="auto">Auto</option>
                      <option value="semi">Semi-Auto</option>
                    </select>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMergeConfig(false)}
                      className="px-4 py-2 text-sm text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            {repos.length >= 2 && mergePlan && (
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <h2 className="text-lg font-semibold mb-4">Actions</h2>
                <div className="space-y-3">
                  <button
                    onClick={handleExecute}
                    disabled={executing || project.status === 'in_progress'}
                    className="w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 text-sm"
                  >
                    {executing ? 'Executing...' : 'Execute Merge'}
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        const result = await api.mergePlans.preview(projectId);
                        alert(JSON.stringify(result.preview, null, 2));
                      } catch (err: any) {
                        alert('Preview failed: ' + err.message);
                      }
                    }}
                    className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 text-sm"
                  >
                    Preview Merge
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {showAddRepo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Add Repository</h3>
            <form onSubmit={handleAddRepo} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Remote URL</label>
                <input
                  type="url"
                  required
                  value={remoteUrl}
                  onChange={(e) => setRemoteUrl(e.target.value)}
                  placeholder="https://github.com/user/repo.git"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Local Path (optional)</label>
                <input
                  type="text"
                  value={localPath}
                  onChange={(e) => setLocalPath(e.target.value)}
                  placeholder="e.g., packages/my-package"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Default Branch</label>
                <input
                  type="text"
                  value={defaultBranch}
                  onChange={(e) => setDefaultBranch(e.target.value)}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => setShowAddRepo(false)} className="px-4 py-2 text-sm text-gray-700">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
