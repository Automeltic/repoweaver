import React from 'react';
import { useAuthStore } from '../stores';
import { api } from '../lib/api';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [exportResult, setExportResult] = React.useState<string | null>(null);

  const handleExport = async () => {
    try {
      const projects = await api.projects.list();
      if (projects.projects.length === 0) {
        alert('No projects to export');
        return;
      }
      const projectId = projects.projects[0].id;
      const result = await api.exportImport.export(projectId);
      setExportResult(JSON.stringify(result.exportData, null, 2));
    } catch (err: any) {
      alert('Export failed: ' + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <a href="/dashboard" className="text-gray-500 hover:text-gray-700">&larr; Dashboard</a>
            <h1 className="text-xl font-bold text-gray-900">Settings</h1>
          </div>
          <button onClick={() => { logout(); window.location.href = '/login'; }} className="text-sm text-gray-500">Sign out</button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Profile</h2>
          <p className="text-sm text-gray-600"><strong>Name:</strong> {user?.displayName}</p>
          <p className="text-sm text-gray-600"><strong>Email:</strong> {user?.email}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Export / Import</h2>
          <button onClick={handleExport} className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm">
            Export Latest Project
          </button>
          {exportResult && (
            <pre className="mt-4 p-4 bg-gray-50 rounded-md text-xs overflow-auto max-h-96">{exportResult}</pre>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold mb-4">API Information</h2>
          <p className="text-sm text-gray-600 mb-2">
            Use the RepoWeaver API to integrate with your CI/CD pipelines.
          </p>
          <div className="bg-gray-50 p-4 rounded-md">
            <code className="text-xs">
              {`# Example: Execute merge via API
curl -X POST ${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1'}/projects/{projectId}/merge-plan/execute \\
  -H "Authorization: Bearer {token}" \\
  -H "Content-Type: application/json"`}
            </code>
          </div>
        </div>
      </main>
    </div>
  );
}
