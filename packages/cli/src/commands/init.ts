import axios from 'axios';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { getConfig } from '../config.js';

export async function initCommand(name?: string, options: { description?: string; target?: string }) {
  const config = getConfig();
  const apiBase = config.apiUrl;

  try {
    if (!name) {
      const answers = await inquirer.prompt([
        { type: 'input', name: 'name', message: 'Project name:', validate: (v: string) => v.length > 0 },
        { type: 'input', name: 'description', message: 'Description (optional):' },
        { type: 'input', name: 'targetDirectory', message: 'Target directory:', default: 'packages' },
      ]);
      name = answers.name;
      options.description = answers.description;
      options.target = answers.targetDirectory;
    }

    console.log(chalk.blue('Creating RepoWeaver project...'));

    const response = await axios.post(
      `${apiBase}/projects`,
      {
        name,
        description: options.description || '',
        targetDirectory: options.target || 'packages',
      },
      { headers: { Authorization: `Bearer ${config.token}` } }
    );

    const project = response.data.project;
    console.log(chalk.green(`\nProject created successfully!`));
    console.log(chalk.white(`  ID: ${project.id}`));
    console.log(chalk.white(`  Name: ${project.name}`));
    console.log(chalk.white(`  Target: ${project.targetDirectory}`));
    console.log(chalk.white(`  Status: ${project.status}`));
    console.log(chalk.cyan(`\nNext steps:`));
    console.log(chalk.cyan(`  1. Add repositories: repoweaver merge ${project.id}`));
    console.log(chalk.cyan(`  2. Check status: repoweaver status ${project.id}`));
  } catch (error: any) {
    console.error(chalk.red('Failed to create project:'), error.response?.data?.error || error.message);
    process.exit(1);
  }
}
