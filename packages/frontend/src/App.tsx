import React from 'react';
import { useAuthStore } from './stores';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { WizardPage } from './pages/WizardPage';
import { SettingsPage } from './pages/SettingsPage';

function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [path, setPath] = React.useState(window.location.pathname);

  React.useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setPath(to);
  };

  if (!isAuthenticated() && path !== '/register') {
    if (path === '/login') return <LoginPage />;
    return <LoginPage />;
  }

  if (path === '/register') return <RegisterPage />;
  if (path === '/login') return <LoginPage />;
  if (path === '/dashboard') return <DashboardPage />;
  if (path === '/settings') return <SettingsPage />;

  const projectMatch = path.match(/^\/projects\/([^/]+)$/);
  if (projectMatch) return <ProjectDetailPage projectId={projectMatch[1]} />;

  const wizardMatch = path.match(/^\/projects\/([^/]+)\/wizard$/);
  if (wizardMatch) return <WizardPage projectId={wizardMatch[1]} />;

  return <DashboardPage />;
}

export default App;
