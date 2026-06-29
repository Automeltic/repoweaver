#!/usr/bin/env node
import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { mergeCommand } from './commands/merge.js';
import { statusCommand } from './commands/status.js';
import { resolveCommand } from './commands/resolve.js';
import { listCommand } from './commands/list.js';

const program = new Command();

program
  .name('repoweaver')
  .description('RepoWeaver CLI - Consolidate multiple Git repositories into a monorepo')
  .version('1.0.0');

program
  .command('init')
  .description('Initialize a new RepoWeaver project')
  .argument('[name]', 'Project name')
  .option('-d, --description <description>', 'Project description')
  .option('-t, --target <directory>', 'Target directory in monorepo', 'packages')
  .action(initCommand);

program
  .command('merge')
  .description('Execute a merge plan for a project')
  .argument('<project-id>', 'Project ID')
  .option('-s, --strategy <strategy>', 'Merge strategy (rebase|merge|squash)', 'rebase')
  .option('-c, --conflict-resolution <mode>', 'Conflict resolution mode (manual|auto|semi)', 'manual')
  .action(mergeCommand);

program
  .command('status')
  .description('Check merge status for a project')
  .argument('<project-id>', 'Project ID')
  .action(statusCommand);

program
  .command('resolve')
  .description('Resolve a conflict')
  .argument('<conflict-id>', 'Conflict ID')
  .option('-s, --strategy <strategy>', 'Resolution strategy (rename|overwrite|keep_both|manual_edit)', 'overwrite')
  .action(resolveCommand);

program
  .command('list')
  .description('List all projects')
  .option('--page <page>', 'Page number', '1')
  .option('--limit <limit>', 'Items per page', '20')
  .action(listCommand);

program.parse(process.argv);
