import { create } from 'zustand';

interface AuthState {
  token: string | null;
  user: { id: string; email: string; displayName: string } | null;
  setAuth: (token: string, user: { id: string; email: string; displayName: string }) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem('token') : null,
  user: typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || 'null') : null,
  setAuth: (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ token: null, user: null });
  },
  isAuthenticated: () => !!get().token,
}));

interface WizardState {
  currentStep: number;
  selectedRepoIds: string[];
  strategy: 'rebase' | 'merge' | 'squash';
  conflictResolution: 'manual' | 'auto' | 'semi';
  setStep: (step: number) => void;
  toggleRepo: (id: string) => void;
  setStrategy: (s: 'rebase' | 'merge' | 'squash') => void;
  setConflictResolution: (c: 'manual' | 'auto' | 'semi') => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>((set) => ({
  currentStep: 0,
  selectedRepoIds: [],
  strategy: 'rebase',
  conflictResolution: 'manual',
  setStep: (step) => set({ currentStep: step }),
  toggleRepo: (id) =>
    set((state) => ({
      selectedRepoIds: state.selectedRepoIds.includes(id)
        ? state.selectedRepoIds.filter((rid) => rid !== id)
        : [...state.selectedRepoIds, id],
    })),
  setStrategy: (strategy) => set({ strategy }),
  setConflictResolution: (conflictResolution) => set({ conflictResolution }),
  reset: () => set({ currentStep: 0, selectedRepoIds: [], strategy: 'rebase', conflictResolution: 'manual' }),
}));

interface MergeProgressState {
  jobId: string | null;
  progress: number;
  message: string;
  status: string;
  setProgress: (data: { jobId: string; progress: number; message: string; status: string }) => void;
  reset: () => void;
}

export const useMergeProgressStore = create<MergeProgressState>((set) => ({
  jobId: null,
  progress: 0,
  message: '',
  status: 'idle',
  setProgress: (data) => set(data),
  reset: () => set({ jobId: null, progress: 0, message: '', status: 'idle' }),
}));
