import { create } from 'zustand';

export type ModuleId = 'cpu' | 'memory';
export type MemoryTab = 'contiguous' | 'segmentation' | 'paging';

interface UiState {
  module: ModuleId;
  memoryTab: MemoryTab;
  playing: boolean;
  /** Simulation steps per second. */
  speed: number;
  /** Bloom / glow post-processing. */
  fx: boolean;
  setModule: (m: ModuleId) => void;
  setMemoryTab: (t: MemoryTab) => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: number) => void;
  toggleFx: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  module: 'cpu',
  memoryTab: 'contiguous',
  playing: false,
  speed: 1.5,
  fx: true,
  setModule: (module) => set({ module, playing: false }),
  setMemoryTab: (memoryTab) => set({ memoryTab, playing: false }),
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  toggleFx: () => set((s) => ({ fx: !s.fx })),
}));

export type ViewKey = 'cpu' | MemoryTab;

export function useViewKey(): ViewKey {
  return useUiStore((s) => (s.module === 'cpu' ? 'cpu' : s.memoryTab));
}
