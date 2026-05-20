import { create } from 'zustand';

// Transient UI state — explicitly NOT persisted (no `persist` middleware).
// Per RESEARCH.md L322-323, only the career/world slices persist.
interface UiState {
  isContractModalOpen: boolean;
  focusedScreen: string | null;
  retryCount: number;

  setContractModalOpen: (open: boolean) => void;
  setFocusedScreen: (screen: string | null) => void;
  incrementRetry: () => void;
  resetRetry: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  isContractModalOpen: false,
  focusedScreen: null,
  retryCount: 0,

  setContractModalOpen: (open) => set({ isContractModalOpen: open }),
  setFocusedScreen: (screen) => set({ focusedScreen: screen }),
  incrementRetry: () => set((s) => ({ retryCount: s.retryCount + 1 })),
  resetRetry: () => set({ retryCount: 0 }),
}));
