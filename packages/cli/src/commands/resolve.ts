import axios from 'axios';
import chalk from 'chalk';
import { getConfig } from '../config.js';

export async function resolveCommand(
  conflictId: string,
  options: { strategy?: string }
) {
  const config = getConfig();
  const apiBase = config.apiUrl;

  try {
    const strategy = options.strategy || 'overwrite';
    console.log(chalk.blue(`Resolving conflict ${conflictId} with strategy: ${strategy}`));

    const response = await axios.put(
      `${apiBase}/conflicts/${conflictId}/resolve`,
      { strategy },
      { headers: { Authorization: `Bearer ${config.token}` } }
    );

    console.log(chalk.green(`Conflict resolved: ${response.data.conflict.status}`));
  } catch (error: any) {
    console.error(chalk.red('Failed to resolve conflict:'), error.response?.data?.error || error.message);
    process.exit(1);
  }
}
