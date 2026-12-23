import { create } from 'zustand';
import {
  defaultPagingState,
  generateDefaultPaging,
  splitAddress,
  translatePaged,
  DEFAULT_PAGING_CONFIG,
  type PagingConfig,
  type PagingOutcome,
  type PagingState,
  type PagingTranslation,
} from '@/algorithms/memory';

export interface PagingHistoryItem {
  p: number;
  d: number;
  outcome: PagingOutcome;
  physical?: number;
}

interface PagingStore {
  /** Committed system state (after the latest translation). */
  state: PagingState;
  translation: PagingTranslation | null;
  step: number;
  history: PagingHistoryItem[];
  inputMode: 'pd' | 'flat';
  p: number;
  d: number;
  address: number;
  alpha: number;
  mat: number;
  tlbTime: number;

  setInputMode: (m: 'pd' | 'flat') => void;
  setP: (p: number) => void;
  setD: (d: number) => void;
  setAddress: (a: number) => void;
  setAlpha: (a: number) => void;
  setMat: (m: number) => void;
  setTlbTime: (t: number) => void;
  setConfig: (patch: Partial<PagingConfig>) => void;
  translate: () => void;
  randomAccess: () => void;
  flushTlb: () => void;
  resetAll: () => void;

  stepFwd: () => boolean;
  back: () => boolean;
  reset: () => void;
}

export const usePagingStore = create<PagingStore>((set, get) => ({
  state: defaultPagingState(),
  translation: null,
  step: 0,
  history: [],
  inputMode: 'pd',
  p: 1,
  d: 52,
  address: 1076,
  alpha: 0.8,
  mat: 10,
  tlbTime: 0,

  setInputMode: (inputMode) => set({ inputMode }),
  setP: (p) => set({ p }),
  setD: (d) => set({ d }),
  setAddress: (address) => set({ address }),
  setAlpha: (alpha) => set({ alpha }),
  setMat: (mat) => set({ mat }),
  setTlbTime: (tlbTime) => set({ tlbTime }),
  setConfig: (patch) => {
    const config = { ...get().state.config, ...patch };
    set({ state: generateDefaultPaging(config), translation: null, step: 0, history: [] });
  },

  translate: () => {
    const { inputMode, p, d, address, state } = get();
    const pd = inputMode === 'flat' ? splitAddress(address, state.config.pageSize) : { p, d };
    const translation = translatePaged(state, pd.p, pd.d);
    set({
      state: translation.finalState,
      translation,
      step: 0,
      p: pd.p,
      d: pd.d,
      history: [{ p: pd.p, d: pd.d, outcome: translation.outcome, physical: translation.physical }, ...get().history].slice(0, 10),
    });
  },
  randomAccess: () => {
    const { config } = get().state;
    const p = Math.floor(Math.random() * config.numPages);
    const d = Math.floor(Math.random() * config.pageSize);
    set({ p, d, address: p * config.pageSize + d });
    get().translate();
  },
  flushTlb: () => set((s) => ({ state: { ...s.state, tlb: [] }, translation: null, step: 0 })),
  resetAll: () => {
    const isDefault = JSON.stringify(get().state.config) === JSON.stringify(DEFAULT_PAGING_CONFIG);
    set({ state: isDefault ? defaultPagingState() : generateDefaultPaging(get().state.config), translation: null, step: 0, history: [] });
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

/** State to render: the snapshot of the current step, or the committed state. */
export function usePagingView(): PagingState {
  return usePagingStore((s) => (s.translation ? s.translation.steps[s.step].state : s.state));
}
