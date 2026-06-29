export interface User {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  target_directory: string;
  status: 'draft' | 'in_progress' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
}

export interface Repository {
  id: string;
  project_id: string;
  remote_url: string;
  local_path: string | null;
  default_branch: string;
  clone_status: 'pending' | 'cloning' | 'ready' | 'error';
  last_cloned_at: string | null;
  created_at: string;
}

export interface Branch {
  id: string;
  repository_id: string;
  name: string;
  latest_commit_sha: string | null;
}

export interface MergePlan {
  id: string;
  project_id: string;
  strategy: 'rebase' | 'merge' | 'squash';
  conflict_resolution: 'manual' | 'auto' | 'semi';
  status: 'pending' | 'preview' | 'executing' | 'completed' | 'failed';
  created_at: string;
  updated_at: string;
}

export interface MergeStep {
  id: string;
  merge_plan_id: string;
  step_order: number;
  operation: 'clone' | 'rewrite' | 'stitch' | 'resolve' | 'finalize';
  source_repo_id: string | null;
  target_branch: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
}

export interface Conflict {
  id: string;
  merge_step_id: string;
  file_path: string;
  conflict_type: 'path_collision' | 'content_merge' | 'symlink';
  source_sha: string | null;
  target_sha: string | null;
  status: 'unresolved' | 'resolved' | 'skipped';
  created_at: string;
}

export interface Resolution {
  id: string;
  conflict_id: string;
  strategy: 'rename' | 'overwrite' | 'keep_both' | 'manual_edit';
  resolved_content: string | null;
  resolved_by: string | null;
  created_at: string;
}

export interface DependencyEdge {
  id: string;
  merge_plan_id: string;
  source_repo_id: string;
  target_repo_id: string;
  dependency_type: 'import' | 'package' | 'script';
  source_file: string | null;
  target_file: string | null;
  created_at: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
}

export interface MergeProgress {
  jobId: string;
  status: string;
  progress: number;
  currentStep: string;
  message: string;
}
