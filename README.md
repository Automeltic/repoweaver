# RepoWeaver

A modern NodeJS web application that turns the daunting task of consolidating multiple Git repositories into a single monorepo into a guided, visual experience.

## Features

- **Guided Wizard** - Step-by-step interface for selecting repos, configuring paths, previewing, and executing merges
- **History Rewriting** - Automatically rewrites commit history to reflect new directory structure
- **Path Conflict Resolution** - Detects and resolves file/directory name collisions with manual or auto-suggested strategies
- **Branch Stitching** - Merges branches from multiple repos into a single monorepo branch structure
- **Commit Provenance** - Every commit retains original author, timestamp, and message
- **Live Dependency Graph** - Visualize inter-repo dependencies before and after merging
- **REST API** - Full CRUD for projects, repos, merge plans; webhook support for CI/CD
- **CLI Tool** - Full-featured terminal interface mirroring the web experience
- **Real-time Progress** - WebSocket-based live updates during merge execution

## Architecture

```
┌─────────────────┐  ┌──────────────┐  ┌──────────────┐
│   Web Frontend  │  │     CLI      │  │  API Client  │
│  (React/Next.js)│  │  (Commander) │  │   (curl)     │
└────────┬────────┘  └──────┬───────┘  └──────┬───────┘
         │                  │                  │
         └──────────────────┼──────────────────┘
                            │
                    ┌───────┴────────┐
                    │   API Gateway  │
                    │  (Express/WS)  │
                    └───────┬────────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
      ┌───────┴──────┐ ┌───┴───┐ ┌──────┴──────┐
      │  Background  │ │  Git  │ │  Database   │
      │   Workers    │ │Engine │ │  PostgreSQL │
      │   (Bull)     │ │Layer  │ │  + Redis    │
      └──────────────┘ └───────┘ └─────────────┘
```

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- Redis 7+
- Git with `git-filter-repo` installed

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/repoweaver.git
cd repoweaver

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
# Edit .env with your database and Redis credentials

# Start development servers
npm run dev
```

### Using Docker

```bash
docker-compose up -d
```

This starts PostgreSQL, Redis, the API server, and the background worker.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register user |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/projects` | List projects |
| POST | `/api/v1/projects` | Create project |
| GET | `/api/v1/projects/:id` | Get project details |
| PUT | `/api/v1/projects/:id` | Update project |
| DELETE | `/api/v1/projects/:id` | Delete project |
| POST | `/api/v1/projects/:id/repositories` | Add repository |
| DELETE | `/api/v1/projects/:id/repositories/:repoId` | Remove repository |
| POST | `/api/v1/projects/:id/merge-plan` | Create/update merge plan |
| GET | `/api/v1/projects/:id/merge-plan` | Get merge plan |
| POST | `/api/v1/projects/:id/merge-plan/preview` | Preview merge |
| POST | `/api/v1/projects/:id/merge-plan/execute` | Execute merge |
| GET | `/api/v1/projects/:id/merge-plan/status` | Get execution status |
| PUT | `/api/v1/conflicts/:id/resolve` | Resolve conflict |
| GET | `/api/v1/projects/:id/dependency-graph` | Get dependency graph |
| POST | `/api/v1/projects/:id/export` | Export merge plan |
| POST | `/api/v1/projects/:id/import` | Import merge plan |

## CLI Usage

```bash
# Initialize a new project
repoweaver init my-monorepo

# Execute a merge
repoweaver merge <project-id> --strategy rebase --conflict-resolution auto

# Check merge status
repoweaver status <project-id>

# Resolve a conflict
repoweaver resolve <conflict-id> --strategy overwrite

# List all projects
repoweaver list
```

## Tech Stack

- **Frontend**: React 18, TypeScript, Next.js, Tailwind CSS, Zustand, React Query, D3.js
- **Backend**: Node.js, Express, TypeScript, Bull (Redis-backed job queue)
- **Database**: PostgreSQL (relational), Redis (cache/queue)
- **Git Engine**: Isomorphic Git (web), NodeGit (server), git-filter-repo (history rewriting)
- **CLI**: Commander.js, Inquirer, Chalk, Ora
- **Infrastructure**: Docker, Docker Compose, GitHub Actions

## Testing

```bash
# Run unit tests
npm test

# Run end-to-end tests
npm run test:e2e
```

## License

MIT
