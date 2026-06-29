import fs from 'fs';
import path from 'path';
import { config } from '../config';

export class GitEngine {
  private cloneDir: string;

  constructor() {
    this.cloneDir = config.git.cloneDir;
    this.ensureDir(this.cloneDir);
  }

  private ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async cloneRepository(remoteUrl: string, repoId: string): Promise<string> {
    const targetDir = path.join(this.cloneDir, repoId);
    this.ensureDir(targetDir);

    try {
      const { execSync } = require('child_process');
      execSync(`git clone --mirror "${remoteUrl}" "${targetDir}"`, {
        stdio: 'pipe',
        timeout: 300000,
      });
      return targetDir;
    } catch (error: any) {
      throw new Error(`Failed to clone repository: ${error.message}`);
    }
  }

  async rewriteHistory(repoDir: string, newPrefix: string): Promise<void> {
    try {
      const { execSync } = require('child_process');
      const repoName = path.basename(repoDir);

      execSync(
        `git filter-repo --to-subdirectory-filter "${newPrefix}/${repoName}" --force`,
        { cwd: repoDir, stdio: 'pipe', timeout: 300000 }
      );
    } catch (error: any) {
      throw new Error(`Failed to rewrite history: ${error.message}`);
    }
  }

  async stitchBranches(targetDir: string, sourceDirs: string[]): Promise<void> {
    try {
      const { execSync } = require('child_process');
      this.ensureDir(targetDir);

      execSync('git init', { cwd: targetDir, stdio: 'pipe' });
      execSync('git commit --allow-empty -m "Initial monorepo commit"', {
        cwd: targetDir,
        stdio: 'pipe',
      });

      for (const sourceDir of sourceDirs) {
        const remoteName = `repo-${path.basename(sourceDir)}`;
        execSync(`git remote add ${remoteName} "${sourceDir}"`, {
          cwd: targetDir,
          stdio: 'pipe',
        });
        execSync(`git fetch ${remoteName} --all`, {
          cwd: targetDir,
          stdio: 'pipe',
          timeout: 120000,
        });
        execSync(
          `git merge --allow-unrelated-histories ${remoteName}/main -m "Merge ${remoteName} into monorepo"`,
          { cwd: targetDir, stdio: 'pipe', timeout: 120000 }
        );
      }
    } catch (error: any) {
      throw new Error(`Failed to stitch branches: ${error.message}`);
    }
  }

  async detectConflicts(repoDir: string): Promise<any[]> {
    try {
      const { execSync } = require('child_process');
      const output = execSync('git diff --name-only --diff-filter=U', {
        cwd: repoDir,
        encoding: 'utf-8',
      });

      return output
        .split('\n')
        .filter(Boolean)
        .map((file: string) => ({
          filePath: file.trim(),
          conflictType: 'content_merge',
          status: 'unresolved',
        }));
    } catch {
      return [];
    }
  }

  async getCommitHistory(repoDir: string, maxCount: number = 100): Promise<any[]> {
    try {
      const { execSync } = require('child_process');
      const output = execSync(
        `git log --oneline --format="%H|%an|%ae|%at|%s" -${maxCount}`,
        { cwd: repoDir, encoding: 'utf-8' }
      );

      return output
        .split('\n')
        .filter(Boolean)
        .map((line: string) => {
          const [sha, author, email, timestamp, ...messageParts] = line.split('|');
          return {
            sha,
            author,
            email,
            timestamp: parseInt(timestamp, 10),
            message: messageParts.join('|'),
          };
        });
    } catch {
      return [];
    }
  }

  async getBranches(repoDir: string): Promise<string[]> {
    try {
      const { execSync } = require('child_process');
      const output = execSync('git branch --format="%(refname:short)"', {
        cwd: repoDir,
        encoding: 'utf-8',
      });
      return output.split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }

  async cleanup(repoDir: string): Promise<void> {
    try {
      if (fs.existsSync(repoDir)) {
        fs.rmSync(repoDir, { recursive: true, force: true });
      }
    } catch (error: any) {
      console.error(`Failed to cleanup ${repoDir}:`, error.message);
    }
  }

  async finalizeMerge(targetDir: string, targetPath: string): Promise<void> {
    try {
      const { execSync } = require('child_process');
      const fullTarget = path.join(this.cloneDir, targetPath);

      if (fs.existsSync(fullTarget)) {
        fs.rmSync(fullTarget, { recursive: true, force: true });
      }

      execSync(`git clone "${targetDir}" "${fullTarget}"`, {
        stdio: 'pipe',
        timeout: 120000,
      });

      execSync('git remote remove origin', { cwd: fullTarget, stdio: 'pipe' });
    } catch (error: any) {
      throw new Error(`Failed to finalize merge: ${error.message}`);
    }
  }
}

export const gitEngine = new GitEngine();
