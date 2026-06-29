import React from 'react';
import { useAuthStore } from '../stores';
import { api } from '../lib/api';

export function WizardPage({ projectId }: { projectId: string }) {
  const [project, setProject] = React.useState<any>(null);
  const [repos, setRepos] = React.useState<any[]>([]);
  const [step, setStep] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [selectedRepos, setSelectedRepos] = React.useState<string[]>([]);
  const [strategy, setStrategy] = React.useState('rebase');
  const [conflictRes, setConflictRes] = React.useState('manual');
  const [executing, setExecuting] = React.useState(false);
  const [result, setResult] = React.useState<any>(null);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  React.useEffect(() => {
    loadProject();
  }, [projectId]);

  const loadProject = async () => {
    try {
      const result = await api.projects.get(projectId);
      setProject(result.project);
      setRepos(result.repositories);
    } catch (err) {
      console.error('Failed to load project:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => setStep((s) => Math.min(s + 1, 4));
  const handleBack = () => setStep((s) => Math.max(s - 1, 0));

  const handleExecute = async () => {
    setExecuting(true);
    try {
      await api.mergePlans.create(projectId, { strategy, conflictResolution: conflictRes });
      const execResult = await api.mergePlans.execute(projectId);
      setResult(execResult);
      setStep(4);
    } catch (err: any) {
      alert('Execution failed: ' + err.message);
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <a href={`/projects/${projectId}`} className="text-gray-500 hover:text-gray-700">&larr; Back</a>
            <h1 className="text-xl font-bold text-gray-900">Merge Wizard: {project?.name}</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{user?.displayName}</span>
            <button onClick={() => { logout(); window.location.href = '/login'; }} className="text-sm text-gray-500">Sign out</button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-center mb-8">
          {['Select Repos', 'Configure', 'Preview', 'Execute'].map((label, i) => (
            <React.Fragment key={label}>
              <div className="flex items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  i <= step ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-500'
                }`}>{i + 1}</div>
                <span className={`ml-2 text-sm ${i <= step ? 'text-primary-600 font-medium' : 'text-gray-500'}`}>{label}</span>
              </div>
              {i < 3 && <div className={`w-16 h-0.5 mx-2 ${i < step ? 'bg-primary-600' : 'bg-gray-200'}`} />}
            </React.Fragment>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-8">
          {step === 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">Select Repositories</h2>
              <p className="text-sm text-gray-600 mb-4">Choose which repositories to include in the merge. Select at least 2.</p>
              {repos.length === 0 ? (
                <p className="text-gray-500">No repositories found. Add repositories first.</p>
              ) : (
                <div className="space-y-3">
                  {repos.map((repo) => (
                    <label key={repo.id} className="flex items-center gap-3 p-3 border rounded-md cursor-pointer hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={selectedRepos.includes(repo.id)}
                        onChange={() => setSelectedRepos((prev) =>
                          prev.includes(repo.id) ? prev.filter((id) => id !== repo.id) : [...prev, repo.id]
                        )}
                        className="h-4 w-4 text-primary-600"
                      />
                      <div>
                        <p className="font-medium text-sm">{repo.remoteUrl}</p>
                        <p className="text-xs text-gray-500">Path: {repo.localPath || '(root)'} | Branch: {repo.defaultBranch}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">Configure Merge</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Merge Strategy</label>
                  <select value={strategy} onChange={(e) => setStrategy(e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option value="rebase">Rebase - Rewrite history with new base</option>
                    <option value="merge">Merge - Create merge commits</option>
                    <option value="squash">Squash - Combine all commits</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Conflict Resolution</label>
                  <select value={conflictRes} onChange={(e) => setConflictRes(e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option value="manual">Manual - Review each conflict</option>
                    <option value="auto">Auto - Automatically resolve</option>
                    <option value="semi">Semi-Auto - Auto resolve simple conflicts</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">Preview</h2>
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 rounded-md">
                  <h3 className="font-medium text-sm mb-2">Merge Summary</h3>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li><strong>Repositories:</strong> {selectedRepos.length}</li>
                    <li><strong>Strategy:</strong> {strategy}</li>
                    <li><strong>Conflict Resolution:</strong> {conflictRes}</li>
                    <li><strong>Target Directory:</strong> {project?.targetDirectory}</li>
                  </ul>
                </div>
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md">
                  <p className="text-sm text-yellow-800">
                    This will rewrite git history for all selected repositories. Ensure you have backups before proceeding.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">Execute Merge</h2>
              {result ? (
                <div className="space-y-4">
                  <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                    <p className="text-green-800 font-medium">Merge queued successfully!</p>
                    <p className="text-sm text-green-700 mt-1">Job ID: {result.jobId}</p>
                    <p className="text-sm text-green-700">Estimated duration: {result.estimatedDuration}</p>
                  </div>
                  <a
                    href={`/projects/${projectId}`}
                    className="inline-block px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm"
                  >
                    View Progress
                  </a>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 rounded-md">
                    <p className="text-sm text-gray-600">
                      Ready to merge {selectedRepos.length} repositories using {strategy} strategy.
                    </p>
                  </div>
                  <button
                    onClick={handleExecute}
                    disabled={executing}
                    className="px-6 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 font-medium"
                  >
                    {executing ? 'Starting...' : 'Start Merge'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between mt-8">
            {step > 0 && !result && (
              <button onClick={handleBack} className="px-4 py-2 text-gray-700 hover:text-gray-900">
                Back
              </button>
            )}
            {step < 3 && !result && (
              <button
                onClick={handleNext}
                disabled={step === 0 && selectedRepos.length < 2}
                className="ml-auto px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
