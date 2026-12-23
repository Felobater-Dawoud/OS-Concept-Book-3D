import { create } from 'zustand';
import { runScheduler, validateProcesses, type CpuAlgorithm, type Process, type ScheduleResult } from '@/algorithms/cpu';
import { CPU_PRESETS, DEFAULT_CPU_PRESET } from '@/algorithms/cpu/presets';
import { comparePid } from '@/algorithms/cpu/engine';

interface CpuState {
  processes: Process[];
  algorithm: CpuAlgorithm;
  quantum: number;
  preemptive: boolean;
  presetId: string | null;
  result: ScheduleResult | null;
  errors: string[];
  /** Current simulation time, 0 … makespan. */
  time: number;

  setAlgorithm: (a: CpuAlgorithm) => void;
  setQuantum: (q: number) => void;
  setPreemptive: (p: boolean) => void;
  addProcess: (p?: Partial<Process>) => void;
  updateProcess: (index: number, patch: Partial<Process>) => void;
  removeProcess: (index: number) => void;
  clearProcesses: () => void;
  loadPreset: (id: string) => void;
  randomize: () => void;

  step: () => boolean;
  back: () => boolean;
  reset: () => void;
  seek: (t: number) => void;
}

type Inputs = Pick<CpuState, 'processes' | 'algorithm' | 'quantum' | 'preemptive'>;

function compute(inputs: Inputs): Pick<CpuState, 'result' | 'errors' | 'time'> {
  const errors = validateProcesses(inputs.processes);
  if (inputs.algorithm === 'RR' && (!Number.isInteger(inputs.quantum) || inputs.quantum < 1)) errors.push('Time quantum must be an integer ≥ 1.');
  if (errors.length) return { result: null, errors, time: 0 };
  try {
    const result = runScheduler(inputs.algorithm, inputs.processes, { quantum: inputs.quantum, preemptive: inputs.preemptive });
    return { result, errors: [], time: 0 };
  } catch (e) {
    return { result: null, errors: [(e as Error).message], time: 0 };
  }
}

function nextPid(processes: Process[]): string {
  const used = new Set(processes.map((p) => p.pid));
  let i = processes.length + 1;
  for (let k = 1; k <= processes.length + 1; k++) {
    if (!used.has(`P${k}`)) {
      i = k;
      break;
    }
  }
  return `P${i}`;
}

const initialInputs: Inputs = {
  processes: DEFAULT_CPU_PRESET.processes,
  algorithm: DEFAULT_CPU_PRESET.suggested?.algorithm ?? 'FCFS',
  quantum: 4,
  preemptive: false,
};

export const MAX_PROCESSES = 12;

export const useCpuStore = create<CpuState>((set, get) => {
  const update = (patch: Partial<Inputs> & { presetId?: string | null }) => {
    const s = get();
    const inputs: Inputs = {
      processes: patch.processes ?? s.processes,
      algorithm: patch.algorithm ?? s.algorithm,
      quantum: patch.quantum ?? s.quantum,
      preemptive: patch.preemptive ?? s.preemptive,
    };
    set({ ...inputs, ...compute(inputs), presetId: patch.presetId === undefined ? s.presetId : patch.presetId });
  };

  return {
    ...initialInputs,
    presetId: DEFAULT_CPU_PRESET.id,
    ...compute(initialInputs),

    setAlgorithm: (algorithm) => update({ algorithm }),
    setQuantum: (quantum) => update({ quantum }),
    setPreemptive: (preemptive) => update({ preemptive }),
    addProcess: (p = {}) => {
      const { processes } = get();
      if (processes.length >= MAX_PROCESSES) return;
      const last = processes[processes.length - 1];
      const proc: Process = {
        pid: p.pid ?? nextPid(processes),
        arrival: p.arrival ?? (last ? last.arrival + 1 : 0),
        burst: p.burst ?? 4,
        priority: p.priority ?? 1,
      };
      update({ processes: [...processes, proc], presetId: null });
    },
    updateProcess: (index, patch) => {
      const processes = get().processes.map((p, i) => (i === index ? { ...p, ...patch } : p));
      update({ processes, presetId: null });
    },
    removeProcess: (index) => update({ processes: get().processes.filter((_, i) => i !== index), presetId: null }),
    clearProcesses: () => update({ processes: [], presetId: null }),
    loadPreset: (id) => {
      const preset = CPU_PRESETS.find((p) => p.id === id);
      if (!preset) return;
      update({
        processes: preset.processes.map((p) => ({ ...p })),
        algorithm: preset.suggested?.algorithm ?? get().algorithm,
        quantum: preset.suggested?.quantum ?? get().quantum,
        preemptive: preset.suggested?.preemptive ?? get().preemptive,
        presetId: id,
      });
    },
    randomize: () => {
      const n = 4 + Math.floor(Math.random() * 3);
      const processes: Process[] = Array.from({ length: n }, (_, i) => ({
        pid: `P${i + 1}`,
        arrival: i === 0 ? 0 : Math.floor(Math.random() * 12),
        burst: 1 + Math.floor(Math.random() * 9),
        priority: 1 + Math.floor(Math.random() * 5),
      })).sort((a, b) => a.arrival - b.arrival || comparePid(a.pid, b.pid));
      update({ processes, presetId: null });
    },

    step: () => {
      const { time, result } = get();
      if (!result || time >= result.makespan) return false;
      set({ time: time + 1 });
      return true;
    },
    back: () => {
      const { time } = get();
      if (time <= 0) return false;
      set({ time: time - 1 });
      return true;
    },
    reset: () => set({ time: 0 }),
    seek: (t) => {
      const { result } = get();
      if (!result) return;
      set({ time: Math.max(0, Math.min(result.makespan, Math.round(t))) });
    },
  };
});
