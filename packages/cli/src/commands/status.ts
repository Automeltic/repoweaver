import axios from 'axios';
import chalk from 'chalk';
import { getConfig } from '../config.js';

export async function statusCommand(projectId: string) {
  const config = getConfig();
  const apiBase = config.apiUrl;

  try {
    const response = await axios.get(`${apiBase}/projects/${projectId}/merge-plan/status`, {
      headers: { Authorization: `Bearer ${config.token}` },
    });

    const data = response.data;
    console.log(chalk.bold('\nMerge Status'));
    console.log(chalk.white(`Status: ${formatStatus(data.status)}`));
    console.log(chalk.white(`Progress: ${data.progress}%`));

    if (data.currentStep) {
      console.log(chalk.cyan(`\nCurrent Step: ${data.currentStep.operation}`));
    }

    if (data.steps && data.steps.length > 0) {
      console.log(chalk.bold('\nSteps:'));
      for (const step of data.steps) {
        const icon = step.status === 'completed' ? '✓' : step.status === 'running' ? '⟳' : step.status === 'failed' ? '✗' : '○';
        const color = step.status === 'completed' ? chalk.green : step.status === 'running' ? chalk.blue : step.status === 'failed' ? chalk.red : chalk.gray;
        console.log(color(`  ${icon} ${step.operation} - ${step.status}`));
      }
    }
  } catch (error: any) {
    console.error(chalk.red('Failed to get status:'), error.response?.data?.error || error.message);
    process.exit(1);
  }
}

function formatStatus(status: string): string {
  const colors: Record<string, chalk.Chalk> = {
    pending: chalk.yellow,
    preview: chalk.blue,
    executing: chalk.cyan,
    completed: chalk.green,
    failed: chalk.red,
  };
  return (colors[status] || chalk.white)(status);
}
