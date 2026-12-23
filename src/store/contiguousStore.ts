import { create } from 'zustand';
import {
  compact,
  placeAll,
  release,
  runContiguous,
  validateMemoryInput,
  CONTIGUOUS_PRESETS,
  DEFAULT_MEM_PROCESSES,
  DEFAULT_PARTITIONS,
  type ContiguousFrame,
  type FitStrategy,
  type MemProcess,
  type PartitionMode,
} from '@/algorithms/memory';

interface ContiguousState {
  partitions: number[];
  processes: MemProcess[];
  strategy: FitStrategy;
  mode: PartitionMode;
  frames: ContiguousFrame[];
  frame: number;
  errors: string[];
  /** Incremented on every compaction (drives the merge flash in 3D). */
  compactions: number;

  setStrategy: (s: FitStrategy) => void;
  setMode: (m: PartitionMode) => void;
  updatePartition: (i: number, size: number) => void;
  addPartition: (size?: number) => void;
  removePartition: (i: number) => void;
  updateProcess: (i: number, patch: Partial<MemProcess>) => void;
  addProcess: (size?: number) => void;
  removeProcess: (i: number) => void;
  loadPreset: (id: string) => void;

  compactNow: () => void;
  releaseProcess: (pid: string) => void;

  step: () => boolean;
  back: () => boolean;
  reset: () => void;
  seek: (i: number) => void;
}

type Inputs = Pick<ContiguousState, 'partitions' | 'processes' | 'strategy' | 'mode'>;

function compute(inputs: Inputs): Pick<ContiguousState, 'frames' | 'frame' | 'errors'> {
  const errors = validateMemoryInput(inputs.partitions, inputs.processes);
  if (errors.length) return { frames: [], frame: 0, errors };
  return { frames: runContiguous(inputs.partitions, inputs.processes, inputs.strategy, inputs.mode), frame: 0, errors: [] };
}

/** Processes from the input list that have not been attempted up to (and including) frame `upTo`. */
function pendingProcesses(frames: ContiguousFrame[], upTo: number, processes: MemProcess[]): MemProcess[] {
  const attempted = new Set<string>();
  for (let i = 0; i <= upTo; i++) {
    const f = frames[i];
    if ((f.kind === 'alloc' || f.kind === 'wait') && f.pid) attempted.add(f.pid);
  }
  return processes.filter((p) => !attempted.has(p.pid));
}

const initial: Inputs = {
  partitions: DEFAULT_PARTITIONS,
  processes: DEFAULT_MEM_PROCESSES,
  strategy: 'first',
  mode: 'variable',
};

export const MAX_PARTITIONS = 10;
export const MAX_MEM_PROCESSES = 10;

export const useContiguousStore = create<ContiguousState>((set, get) => {
  const update = (patch: Partial<Inputs>) => {
    const s = get();
    const inputs: Inputs = {
      partitions: patch.partitions ?? s.partitions,
      processes: patch.processes ?? s.processes,
      strategy: patch.strategy ?? s.strategy,
      mode: patch.mode ?? s.mode,
    };
    set({ ...inputs, ...compute(inputs) });
  };

  /** Replace the future of the timeline with an operation + retries of waiting/pending processes. */
  const branch = (makeFrame: (cur: ContiguousFrame) => ContiguousFrame) => {
    const { frames, frame, processes, strategy, mode } = get();
    const cur = frames[frame];
    if (!cur) return;
    const opFrame = makeFrame(cur);
    const queue = [...cur.waiting, ...pendingProcesses(frames, frame, processes)];
    const retries = placeAll(opFrame.blocks, queue, strategy, mode, opFrame.waiting).map((f) => ({
      ...f,
      description: cur.waiting.some((w) => w.pid === f.pid) ? `Retry → ${f.description}` : f.description,
    }));
    set({ frames: [...frames.slice(0, frame + 1), opFrame, ...retries], frame: frame + 1 });
  };

  return {
    ...initial,
    ...compute(initial),
    compactions: 0,

    setStrategy: (strategy) => update({ strategy }),
    setMode: (mode) => update({ mode }),
    updatePartition: (i, size) => update({ partitions: get().partitions.map((p, k) => (k === i ? size : p)) }),
    addPartition: (size = 250) => {
      if (get().partitions.length >= MAX_PARTITIONS) return;
      update({ partitions: [...get().partitions, size] });
    },
    removePartition: (i) => update({ partitions: get().partitions.filter((_, k) => k !== i) }),
    updateProcess: (i, patch) => update({ processes: get().processes.map((p, k) => (k === i ? { ...p, ...patch } : p)) }),
    addProcess: (size = 150) => {
      const { processes } = get();
      if (processes.length >= MAX_MEM_PROCESSES) return;
      const used = new Set(processes.map((p) => p.pid));
      let k = 1;
      while (used.has(`P${k}`)) k++;
      update({ processes: [...processes, { pid: `P${k}`, size }] });
    },
    removeProcess: (i) => update({ processes: get().processes.filter((_, k) => k !== i) }),
    loadPreset: (id) => {
      const preset = CONTIGUOUS_PRESETS.find((p) => p.id === id);
      if (preset) update({ partitions: [...preset.partitions], processes: preset.processes.map((p) => ({ ...p })) });
    },

    compactNow: () => {
      if (get().mode === 'fixed') return;
      branch((cur) => {
        const blocks = compact(cur.blocks);
        const free = blocks.find((b) => b.kind === 'free');
        return {
          kind: 'compact',
          blocks,
          waiting: cur.waiting,
          description: free
            ? `Compaction: processes shuffled to low memory; all holes merged into one ${free.size} KB block @ ${free.start}.`
            : 'Compaction: memory is completely full — nothing to merge.',
        };
      });
      set((s) => ({ compactions: s.compactions + 1 }));
    },

    releaseProcess: (pid) => {
      branch((cur) => {
        const victim = cur.blocks.find((b) => b.pid === pid);
        return {
          kind: 'release',
          pid,
          blocks: release(cur.blocks, pid),
          waiting: cur.waiting,
          description: `${pid} terminates → its ${victim?.size ?? 0} KB become a free hole (merged with adjacent holes).`,
        };
      });
    },

    step: () => {
      const { frame, frames } = get();
      if (frame >= frames.length - 1) return false;
      set({ frame: frame + 1 });
      return true;
    },
    back: () => {
      const { frame } = get();
      if (frame <= 0) return false;
      set({ frame: frame - 1 });
      return true;
    },
    reset: () => {
      const s = get();
      set(compute(s));
    },
    seek: (i) => set({ frame: Math.max(0, Math.min(get().frames.length - 1, i)) }),
  };
});
