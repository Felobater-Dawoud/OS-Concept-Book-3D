export * from './contiguous';
export * from './segmentation';
export * from './paging';

import type { MemProcess } from './contiguous';

/** Silberschatz exercise: partitions 100, 500, 200, 300, 600 KB; processes 212, 417, 112, 426 KB. */
export const DEFAULT_PARTITIONS = [100, 500, 200, 300, 600];
export const DEFAULT_MEM_PROCESSES: MemProcess[] = [
  { pid: 'P1', size: 212 },
  { pid: 'P2', size: 417 },
  { pid: 'P3', size: 112 },
  { pid: 'P4', size: 426 },
];

export interface ContiguousPreset {
  id: string;
  name: string;
  partitions: number[];
  processes: MemProcess[];
}

export const CONTIGUOUS_PRESETS: ContiguousPreset[] = [
  { id: 'textbook', name: 'Textbook (100/500/200/300/600)', partitions: DEFAULT_PARTITIONS, processes: DEFAULT_MEM_PROCESSES },
  {
    id: 'fragmented',
    name: 'Heavy external fragmentation',
    partitions: [120, 80, 150, 90, 110, 70],
    processes: [
      { pid: 'P1', size: 100 },
      { pid: 'P2', size: 140 },
      { pid: 'P3', size: 60 },
      { pid: 'P4', size: 200 },
      { pid: 'P5', size: 75 },
    ],
  },
  {
    id: 'insufficient',
    name: 'Insufficient memory',
    partitions: [200, 150, 250],
    processes: [
      { pid: 'P1', size: 240 },
      { pid: 'P2', size: 300 },
      { pid: 'P3', size: 180 },
      { pid: 'P4', size: 700 },
    ],
  },
];
