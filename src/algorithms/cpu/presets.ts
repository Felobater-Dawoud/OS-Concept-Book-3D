import type { CpuAlgorithm, Process } from './types';

export interface CpuPreset {
  id: string;
  name: string;
  source: string;
  processes: Process[];
  /** Algorithm the example was designed for (selected when loading the preset). */
  suggested?: { algorithm: CpuAlgorithm; quantum?: number; preemptive?: boolean };
  expected?: string;
}

const P = (pid: string, arrival: number, burst: number, priority = 1): Process => ({ pid, arrival, burst, priority });

export const CPU_PRESETS: CpuPreset[] = [
  {
    id: 'textbook-mixed',
    name: 'Textbook mix (staggered arrivals)',
    source: 'Silberschatz-style example with arrivals and priorities',
    processes: [P('P1', 0, 8, 3), P('P2', 1, 4, 1), P('P3', 2, 9, 4), P('P4', 3, 5, 2)],
    suggested: { algorithm: 'SRTF' },
    expected: 'SRTF → avg WT = 6.5',
  },
  {
    id: 'fcfs-convoy',
    name: 'FCFS convoy effect',
    source: 'Silberschatz §5.3.1 (P1=24, P2=3, P3=3)',
    processes: [P('P1', 0, 24), P('P2', 0, 3), P('P3', 0, 3)],
    suggested: { algorithm: 'FCFS' },
    expected: 'FCFS → avg WT = 17',
  },
  {
    id: 'sjf-classic',
    name: 'SJF classic',
    source: 'Silberschatz §5.3.2 (6, 8, 7, 3)',
    processes: [P('P1', 0, 6), P('P2', 0, 8), P('P3', 0, 7), P('P4', 0, 3)],
    suggested: { algorithm: 'SJF' },
    expected: 'SJF → avg WT = 7',
  },
  {
    id: 'priority-classic',
    name: 'Priority classic',
    source: 'Silberschatz §5.3.4 (lower number = higher priority)',
    processes: [P('P1', 0, 10, 3), P('P2', 0, 1, 1), P('P3', 0, 2, 4), P('P4', 0, 1, 5), P('P5', 0, 5, 2)],
    suggested: { algorithm: 'PRIORITY', preemptive: false },
    expected: 'Priority → avg WT = 8.2',
  },
  {
    id: 'rr-classic',
    name: 'Round Robin (q = 4)',
    source: 'Silberschatz §5.3.3 (24, 3, 3 with q=4)',
    processes: [P('P1', 0, 24), P('P2', 0, 3), P('P3', 0, 3)],
    suggested: { algorithm: 'RR', quantum: 4 },
    expected: 'RR q=4 → avg WT ≈ 5.67',
  },
  {
    id: 'mlfq-demo',
    name: 'MLFQ demotion & preemption',
    source: 'Long CPU-bound jobs mixed with short interactive ones',
    processes: [P('P1', 0, 30, 1), P('P2', 2, 6, 1), P('P3', 10, 20, 1), P('P4', 26, 4, 1)],
    suggested: { algorithm: 'MLFQ' },
  },
  {
    id: 'idle-gaps',
    name: 'CPU idle gaps',
    source: 'Edge case: late arrivals leave the CPU idle',
    processes: [P('P1', 2, 3, 2), P('P2', 4, 2, 1), P('P3', 11, 4, 3), P('P4', 12, 1, 1)],
    suggested: { algorithm: 'FCFS' },
  },
  {
    id: 'ties',
    name: 'Tie-breaking (same arrival & burst)',
    source: 'Edge case: ties resolved by arrival time, then PID',
    processes: [P('P3', 0, 4, 2), P('P1', 0, 4, 2), P('P2', 0, 4, 2), P('P4', 1, 2, 1)],
    suggested: { algorithm: 'SJF' },
  },
];

export const DEFAULT_CPU_PRESET = CPU_PRESETS[0];
