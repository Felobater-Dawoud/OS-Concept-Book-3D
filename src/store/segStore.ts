import { create } from 'zustand';
import { translateSegmented, DEFAULT_SEGMENTS, type Segment, type SegTranslation } from '@/algorithms/memory';

interface SegState {
  segments: Segment[];
  s: number;
  d: number;
  translation: SegTranslation | null;
  step: number;
  history: SegTranslation[];

  setS: (s: number) => void;
  setD: (d: number) => void;
  updateSegment: (i: number, patch: Partial<Segment>) => void;
  addSegment: () => void;
  removeSegment: (i: number) => void;
  loadDefault: () => void;
  translate: (s?: number, d?: number) => void;

  stepFwd: () => boolean;
  back: () => boolean;
  reset: () => void;
}

export const useSegStore = create<SegState>((set, get) => ({
  segments: DEFAULT_SEGMENTS.map((s) => ({ ...s })),
  s: 2,
  d: 53,
  translation: null,
  step: 0,
  history: [],

  setS: (s) => set({ s }),
  setD: (d) => set({ d }),
  updateSegment: (i, patch) => set({ segments: get().segments.map((seg, k) => (k === i ? { ...seg, ...patch } : seg)), translation: null, step: 0 }),
  addSegment: () => {
    const { segments } = get();
    const next = segments.reduce((m, s) => Math.max(m, s.segment), -1) + 1;
    const top = segments.reduce((m, s) => Math.max(m, s.base + s.limit), 0);
    set({ segments: [...segments, { segment: next, limit: 500, base: top + 200, name: `seg ${next}` }], translation: null, step: 0 });
  },
  removeSegment: (i) => set({ segments: get().segments.filter((_, k) => k !== i), translation: null, step: 0 }),
  loadDefault: () => set({ segments: DEFAULT_SEGMENTS.map((s) => ({ ...s })), translation: null, step: 0 }),

  translate: (sArg, dArg) => {
    const s = sArg ?? get().s;
    const d = dArg ?? get().d;
    const translation = translateSegmented(get().segments, s, d);
    set({ s, d, translation, step: 0, history: [translation, ...get().history].slice(0, 8) });
  },

  stepFwd: () => {
    const { translation, step } = get();
    if (!translation || step >= translation.steps.length - 1) return false;
    set({ step: step + 1 });
    return true;
  },
  back: () => {
    const { step } = get();
    if (step <= 0) return false;
    set({ step: step - 1 });
    return true;
  },
  reset: () => set({ step: 0 }),
}));
