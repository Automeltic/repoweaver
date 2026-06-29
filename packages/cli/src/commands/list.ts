import axios from 'axios';
import chalk from 'chalk';
import { getConfig } from '../config.js';

export async function listCommand(options: { page?: string; limit?: string }) {
  const config = getConfig();
  const apiBase = config.apiUrl;

  try {
    const page = parseInt(options.page || '1', 10);
    const limit = parseInt(options.limit || '20', 10);

    const response = await axios.get(`${apiBase}/projects?page=${page}&limit=${limit}`, {
      headers: { Authorization: `Bearer ${config.token}` },
    });

    const { projects, total } = response.data;

    if (projects.length === 0) {
      console.log(chalk.yellow('No projects found. Create one with: repoweaver init'));
      return;
    }

    console.log(chalk.bold(`\nProjects (${total} total):\n`));
    for (const project of projects) {
      const statusColor = {
        draft: chalk.gray,
        in_progress: chalk.blue,
        completed: chalk.green,
        failed: chalk.red,
      }[project.status] || chalk.white;

      console.log(chalk.white(`  ${project.id}`));
      console.log(chalk.white(`  Name: ${project.name}`));
      console.log(chalk.white(`  Target: ${project.targetDirectory}`));
      console.log(statusColor(`  Status: ${project.status}`));
      console.log('');
    }
  } catch (error: any) {
    console.error(chalk.red('Failed to list projects:'), error.response?.data?.error || error.message);
    process.exit(1);
  }
}
