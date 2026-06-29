import fs from 'fs';
import path from 'path';

export class DependencyGraphBuilder {
  private patterns = {
    javascript: [
      /require\(['"]([^'"]+)['"]\)/g,
      /from\s+['"]([^'"]+)['"]/g,
      /import\s+(?:\{[^}]*\}|[^;{]+)\s+from\s+['"]([^'"]+)['"]/g,
    ],
    typescript: [
      /import\s+(?:\{[^}]*\}|[^;{]+)\s+from\s+['"]([^'"]+)['"]/g,
      /import\s+type\s+(?:\{[^}]*\}|[^;{]+)\s+from\s+['"]([^'"]+)['"]/g,
    ],
    python: [
      /import\s+(\w+)/g,
      /from\s+(\w+)\s+import/g,
    ],
    rust: [
      /use\s+([\w:]+)/g,
      /extern\s+crate\s+(\w+)/g,
    ],
    go: [
      /import\s+["']([^"']+)["']/g,
      /import\s+\(([^)]+)\)/gs,
    ],
  };

  async buildGraph(repoDirs: Map<string, string>): Promise<any[]> {
    const edges: any[] = [];
    const repoImports = new Map<string, Set<string>>();

    for (const [repoId, repoDir] of repoDirs) {
      const imports = await this.scanImports(repoDir);
      repoImports.set(repoId, imports);
    }

    for (const [sourceId, sourceImports] of repoImports) {
      for (const [targetId, targetImports] of repoImports) {
        if (sourceId === targetId) continue;

        for (const imp of sourceImports) {
          const targetName = path.basename(targetId);
          if (imp.includes(targetName) || targetName.includes(imp)) {
            edges.push({
              sourceRepoId: sourceId,
              targetRepoId: targetId,
              dependencyType: 'import',
              sourceFile: null,
              targetFile: null,
            });
            break;
          }
        }
      }
    }

    return edges;
  }

  private async scanImports(repoDir: string): Promise<Set<string>> {
    const imports = new Set<string>();
    const sourceFiles = this.findSourceFiles(repoDir);

    for (const file of sourceFiles) {
      try {
        const content = fs.readFileSync(file, 'utf-8');
        const ext = path.extname(file);
        const patterns = this.getPatternsForExtension(ext);

        for (const pattern of patterns) {
          let match;
          while ((match = pattern.exec(content)) !== null) {
            const importPath = match[1].split('/')[0];
            if (importPath && !importPath.startsWith('.') && !importPath.startsWith('@')) {
              imports.add(importPath);
            }
          }
        }
      } catch {
        continue;
      }
    }

    return imports;
  }

  private findSourceFiles(dir: string): string[] {
    const files: string[] = [];
    const skipDirs = new Set(['node_modules', '.git', 'dist', 'build', 'target', '__pycache__', '.next']);

    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!skipDirs.has(entry.name)) {
            files.push(...this.findSourceFiles(fullPath));
          }
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name);
          if (this.isSourceExtension(ext)) {
            files.push(fullPath);
          }
        }
      }
    } catch {
      return files;
    }

    return files;
  }

  private isSourceExtension(ext: string): boolean {
    return ['.js', '.jsx', '.ts', '.tsx', '.py', '.rs', '.go', '.java', '.rb', '.php'].includes(ext);
  }

  private getPatternsForExtension(ext: string): RegExp[] {
    switch (ext) {
      case '.js':
      case '.jsx':
        return this.patterns.javascript;
      case '.ts':
      case '.tsx':
        return [...this.patterns.typescript, ...this.patterns.javascript];
      case '.py':
        return this.patterns.python;
      case '.rs':
        return this.patterns.rust;
      case '.go':
        return this.patterns.go;
      default:
        return [];
    }
  }
}

export const dependencyGraphBuilder = new DependencyGraphBuilder();
