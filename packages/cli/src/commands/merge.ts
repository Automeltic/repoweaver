import axios from 'axios';
import chalk from 'chalk';
import inquirer from 'inquirer';
import ora from 'ora';
import { getConfig } from '../config.js';

export async function mergeCommand(
  projectId: string,
  options: { strategy?: string; conflictResolution?: string }
) {
  const config = getConfig();
  const apiBase = config.apiUrl;

  try {
    const spinner = ora('Fetching project details...').start();

    const projectRes = await axios.get(`${apiBase}/projects/${projectId}`, {
      headers: { Authorization: `Bearer ${config.token}` },
    });
    const project = projectRes.data.project;
    const repos = projectRes.data.repositories;

    spinner.succeed(`Project: ${project.name} (${repos.length} repositories)`);

    if (repos.length < 2) {
      console.log(chalk.yellow('\nNeed at least 2 repositories. Add repositories first:'));
      const answers = await inquirer.prompt([
        { type: 'input', name: 'remoteUrl', message: 'Remote URL:' },
        { type: 'input', name: 'localPath', message: 'Local path (optional):' },
        { type: 'input', name: 'defaultBranch', message: 'Default branch:', default: 'main' },
      ]);

      await axios.post(
        `${apiBase}/projects/${projectId}/repositories`,
        {
          remoteUrl: answers.remoteUrl,
          localPath: answers.localPath || undefined,
          defaultBranch: answers.defaultBranch,
        },
        { headers: { Authorization: `Bearer ${config.token}` } }
      );
      console.log(chalk.green('Repository added!'));
    }

    const strategy = options.strategy || 'rebase';
    const conflictResolution = options.conflictResolution || 'manual';

    spinner.start('Creating merge plan...');
    await axios.post(
      `${apiBase}/projects/${projectId}/merge-plan`,
      { strategy, conflictResolution },
      { headers: { Authorization: `Bearer ${config.token}` } }
    );
    spinner.succeed('Merge plan created');

    spinner.start('Executing merge...');
    const execRes = await axios.post(
      `${apiBase}/projects/${projectId}/merge-plan/execute`,
      {},
      { headers: { Authorization: `Bearer ${config.token}` } }
    );
    spinner.succeed('Merge queued');

    console.log(chalk.cyan(`\nJob ID: ${execRes.data.jobId}`));
    console.log(chalk.cyan(`Estimated duration: ${execRes.data.estimatedDuration}`));
    console.log(chalk.cyan(`\nCheck status: repoweaver status ${projectId}`));
  } catch (error: any) {
    console.error(chalk.red('Merge failed:'), error.response?.data?.error || error.message);
    process.exit(1);
  }
}
