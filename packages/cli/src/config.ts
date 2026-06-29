import fs from 'fs';
import path from 'path';
import os from 'os';

interface CliConfig {
  apiUrl: string;
  token: string;
}

export function getConfig(): CliConfig {
  const configPath = path.join(os.homedir(), '.repoweaver.json');

  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        apiUrl: config.apiUrl || process.env.REPOWEAVER_API_URL || 'http://localhost:3001/api/v1',
        token: config.token || process.env.REPOWEAVER_TOKEN || '',
      };
    } catch {
      // Fall through to defaults
    }
  }

  return {
    apiUrl: process.env.REPOWEAVER_API_URL || 'http://localhost:3001/api/v1',
    token: process.env.REPOWEAVER_TOKEN || '',
  };
}

export function saveConfig(config: CliConfig): void {
  const configPath = path.join(os.homedir(), '.repoweaver.json');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}
