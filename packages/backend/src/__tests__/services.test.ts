import { GitEngine } from '../services/gitEngine';
import { DependencyGraphBuilder } from '../services/dependencyGraph';
import path from 'path';
import os from 'os';
import fs from 'fs';

jest.mock('child_process', () => ({
  execSync: jest.fn().mockImplementation((cmd: string, options?: any) => {
    if (cmd.includes('git clone')) return '';
    if (cmd.includes('git filter-repo')) return '';
    if (cmd.includes('git init')) return '';
    if (cmd.includes('git commit')) return '';
    if (cmd.includes('git remote')) return '';
    if (cmd.includes('git fetch')) return '';
    if (cmd.includes('git merge')) return '';
    if (cmd.includes('git log')) return 'abc123|Test Author|test@test.com|1234567890|Test commit message\n';
    if (cmd.includes('git branch')) return 'main\ndevelop\n';
    if (cmd.includes('git diff')) return '';
    if (cmd.includes('git clone')) return '';
    return '';
  }),
}));

describe('GitEngine', () => {
  let engine: GitEngine;

  beforeEach(() => {
    engine = new GitEngine();
  });

  it('should clone a repository', async () => {
    const result = await engine.cloneRepository('https://github.com/test/repo.git', 'test-repo-id');
    expect(result).toContain('test-repo-id');
  });

  it('should rewrite history', async () => {
    await expect(engine.rewriteHistory('/tmp/test-repo', 'packages')).resolves.not.toThrow();
  });

  it('should stitch branches', async () => {
    await expect(engine.stitchBranches('/tmp/target', ['/tmp/source1', '/tmp/source2'])).resolves.not.toThrow();
  });

  it('should detect conflicts', async () => {
    const conflicts = await engine.detectConflicts('/tmp/test-repo');
    expect(Array.isArray(conflicts)).toBe(true);
  });

  it('should get commit history', async () => {
    const commits = await engine.getCommitHistory('/tmp/test-repo', 10);
    expect(commits.length).toBeGreaterThan(0);
    expect(commits[0]).toHaveProperty('sha');
    expect(commits[0]).toHaveProperty('author');
    expect(commits[0]).toHaveProperty('message');
  });

  it('should get branches', async () => {
    const branches = await engine.getBranches('/tmp/test-repo');
    expect(branches).toContain('main');
    expect(branches).toContain('develop');
  });

  it('should cleanup repository directory', async () => {
    const testDir = path.join(os.tmpdir(), 'test-cleanup');
    fs.mkdirSync(testDir, { recursive: true });
    await engine.cleanup(testDir);
    expect(fs.existsSync(testDir)).toBe(false);
  });
});

describe('DependencyGraphBuilder', () => {
  let builder: DependencyGraphBuilder;

  beforeEach(() => {
    builder = new DependencyGraphBuilder();
  });

  it('should build graph from repo directories', async () => {
    const repoDirs = new Map<string, string>();
    repoDirs.set('repo-a', '/tmp/repo-a');
    repoDirs.set('repo-b', '/tmp/repo-b');

    const edges = await builder.buildGraph(repoDirs);
    expect(Array.isArray(edges)).toBe(true);
  });

  it('should detect imports in source files', () => {
    const testDir = path.join(os.tmpdir(), 'test-imports');
    fs.mkdirSync(testDir, { recursive: true });
    fs.writeFileSync(path.join(testDir, 'test.js'), 'const x = require("lodash");\nimport React from "react";\n');

    const files = (builder as any).findSourceFiles(testDir);
    expect(files.length).toBeGreaterThan(0);

    fs.rmSync(testDir, { recursive: true, force: true });
  });
});
