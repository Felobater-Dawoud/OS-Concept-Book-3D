/**
 * Contiguous memory allocation: First-Fit, Best-Fit, Worst-Fit.
 *
 * Memory is modelled as an ordered list of blocks covering [0, total).
 * Each initial partition / hole is its own `region`; free blocks are only coalesced
 * with neighbours of the same region (the textbook holes are separated by memory
 * owned by other processes). Compaction moves everything into region 0.
 *
 * Two partitioning modes are supported:
 *  - 'variable' (dynamic partitions): a hole is SPLIT into [process | leftover hole].
 *    Leftover holes cause EXTERNAL fragmentation.
 *  - 'fixed': the whole partition is given to the process; the unused tail of the
 *    partition is INTERNAL fragmentation.
 */

export type FitStrategy = 'first' | 'best' | 'worst';
export type PartitionMode = 'variable' | 'fixed';

export interface MemProcess {
  pid: string;
  size: number;
}

export interface MemBlock {
  /** Stable id (used to animate blocks). Allocated blocks: `A:<pid>`, free blocks: `F:<region>:<start>`. */
  id: string;
  start: number;
  size: number;
  kind: 'free' | 'allocated';
  pid?: string;
  /** Bytes actually requested by the process (fixed mode: may be < size). */
  used?: number;
  region: number;
}

export interface HoleSearch {
  /** Index into `blocks` of the chosen hole, or -1. */
  index: number;
  /** Ids of the free blocks the algorithm inspected, in inspection order. */
  examined: string[];
}

export type FrameKind = 'init' | 'alloc' | 'wait' | 'compact' | 'release';

/** One replayable step of the contiguous allocation timeline. */
export interface ContiguousFrame {
  kind: FrameKind;
  blocks: MemBlock[];
  /** Processes that could not be placed yet (in arrival order). */
  waiting: MemProcess[];
  description: string;
  pid?: string;
  /** Free block that was selected (before splitting). */
  chosenId?: string;
  /** Free blocks inspected while searching. */
  examined?: string[];
}

export interface FragmentationStats {
  total: number;
  /** Bytes requested by allocated processes. */
  used: number;
  /** Sum of all free holes. */
  free: number;
  holes: number;
  largestHole: number;
  /** Fixed mode: wasted space inside allocated partitions. */
  internal: number;
  /**
   * External fragmentation: total free memory when a waiting process could fit in the
   * total free space but NOT in any single hole; 0 otherwise.
   */
  external: number;
  /** 1 - largestHole / free, in [0, 1] (0 = all free memory is one hole). */
  externalIndex: number;
  utilization: number;
}

const freeId = (region: number, start: number) => `F:${region}:${start}`;
const allocId = (pid: string) => `A:${pid}`;

export const STRATEGY_LABEL: Record<FitStrategy, string> = {
  first: 'First-Fit',
  best: 'Best-Fit',
  worst: 'Worst-Fit',
};

export function validateMemoryInput(partitions: number[], processes: MemProcess[]): string[] {
  const errors: string[] = [];
  if (partitions.length === 0) errors.push('Add at least one memory partition.');
  partitions.forEach((s, i) => {
    if (!Number.isInteger(s) || s <= 0) errors.push(`Partition #${i + 1} must be a positive integer.`);
  });
  const seen = new Set<string>();
  processes.forEach((p) => {
    if (!p.pid.trim()) errors.push('Every process needs a name.');
    else if (seen.has(p.pid)) errors.push(`Duplicate process "${p.pid}".`);
    seen.add(p.pid);
    if (!Number.isInteger(p.size) || p.size <= 0) errors.push(`${p.pid || 'Process'}: size must be a positive integer.`);
  });
  return errors;
}

/** Lay out the partitions back-to-back starting at address 0. */
export function createLayout(partitions: number[]): MemBlock[] {
  let start = 0;
  return partitions.map((size, region) => {
    const block: MemBlock = { id: freeId(region, start), start, size, kind: 'free', region };
    start += size;
    return block;
  });
}

export function totalSize(blocks: MemBlock[]): number {
  return blocks.reduce((s, b) => s + b.size, 0);
}

/**
 * Select a hole for a request of `size` bytes.
 * - First-Fit: first hole (lowest address) that is big enough; stops searching there.
 * - Best-Fit: smallest hole that is big enough (scans every hole).
 * - Worst-Fit: largest hole (scans every hole); it must still be big enough.
 * Ties between equally sized holes are broken by the lowest address.
 */
export function findHole(blocks: MemBlock[], size: number, strategy: FitStrategy): HoleSearch {
  const examined: string[] = [];
  let index = -1;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind !== 'free') continue;
    examined.push(b.id);
    if (b.size < size) continue;
    if (strategy === 'first') return { index: i, examined };
    if (index === -1) index = i;
    else if (strategy === 'best' && b.size < blocks[index].size) index = i;
    else if (strategy === 'worst' && b.size > blocks[index].size) index = i;
  }
  return { index, examined };
}

export interface AllocationResult {
  blocks: MemBlock[];
  success: boolean;
  chosenId?: string;
  examined: string[];
}

/** Allocate one process. Pure: returns a new block list. */
export function allocate(
  blocks: MemBlock[],
  proc: MemProcess,
  strategy: FitStrategy,
  mode: PartitionMode,
): AllocationResult {
  const { index, examined } = findHole(blocks, proc.size, strategy);
  if (index === -1) return { blocks, success: false, examined };
  const hole = blocks[index];
  const next = blocks.slice();
  if (mode === 'fixed') {
    next[index] = { id: allocId(proc.pid), start: hole.start, size: hole.size, kind: 'allocated', pid: proc.pid, used: proc.size, region: hole.region };
  } else {
    const replacement: MemBlock[] = [
      { id: allocId(proc.pid), start: hole.start, size: proc.size, kind: 'allocated', pid: proc.pid, used: proc.size, region: hole.region },
    ];
    const leftover = hole.size - proc.size;
    if (leftover > 0) {
      const start = hole.start + proc.size;
      replacement.push({ id: freeId(hole.region, start), start, size: leftover, kind: 'free', region: hole.region });
    }
    next.splice(index, 1, ...replacement);
  }
  return { blocks: next, success: true, chosenId: hole.id, examined };
}

/** Merge adjacent free blocks that belong to the same region. */
export function coalesce(blocks: MemBlock[]): MemBlock[] {
  const out: MemBlock[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (last && last.kind === 'free' && b.kind === 'free' && last.region === b.region && last.start + last.size === b.start) {
      out[out.length - 1] = { ...last, size: last.size + b.size };
    } else {
      out.push({ ...b });
    }
  }
  return out;
}

/** Free the memory of `pid`. In fixed mode the whole partition becomes free again. */
export function release(blocks: MemBlock[], pid: string): MemBlock[] {
  const freed = blocks.map((b) =>
    b.kind === 'allocated' && b.pid === pid ? { id: freeId(b.region, b.start), start: b.start, size: b.size, kind: 'free' as const, region: b.region } : b,
  );
  return coalesce(freed);
}

/**
 * Compaction: shuffle all allocated blocks towards address 0 (keeping their order)
 * and merge every free byte into a single hole at the top of memory.
 */
export function compact(blocks: MemBlock[]): MemBlock[] {
  const total = totalSize(blocks);
  let cursor = 0;
  const out: MemBlock[] = [];
  for (const b of blocks) {
    if (b.kind !== 'allocated') continue;
    out.push({ ...b, start: cursor, region: 0 });
    cursor += b.size;
  }
  if (cursor < total) out.push({ id: freeId(0, cursor), start: cursor, size: total - cursor, kind: 'free', region: 0 });
  return out;
}

/** Try to place each process; returns one frame per process. */
export function placeAll(
  initial: MemBlock[],
  processes: MemProcess[],
  strategy: FitStrategy,
  mode: PartitionMode,
  initialWaiting: MemProcess[] = [],
): ContiguousFrame[] {
  const frames: ContiguousFrame[] = [];
  let blocks = initial;
  let waiting = initialWaiting.slice();
  for (const proc of processes) {
    const res = allocate(blocks, proc, strategy, mode);
    waiting = waiting.filter((w) => w.pid !== proc.pid);
    if (res.success) {
      const hole = blocks.find((b) => b.id === res.chosenId) as MemBlock;
      blocks = res.blocks;
      const leftover = hole.size - proc.size;
      const tail =
        mode === 'fixed'
          ? leftover > 0 ? ` Internal fragmentation: ${leftover} KB.` : ''
          : leftover > 0 ? ` Hole split → ${leftover} KB remains free.` : ' Exact fit.';
      frames.push({
        kind: 'alloc',
        blocks,
        waiting: waiting.slice(),
        pid: proc.pid,
        chosenId: res.chosenId,
        examined: res.examined,
        description: `${STRATEGY_LABEL[strategy]}: ${proc.pid} (${proc.size} KB) → ${hole.size} KB hole @ ${hole.start}.${tail}`,
      });
    } else {
      waiting.push(proc);
      frames.push({
        kind: 'wait',
        blocks,
        waiting: waiting.slice(),
        pid: proc.pid,
        examined: res.examined,
        description: `${proc.pid} (${proc.size} KB) cannot be allocated — no hole is large enough. It must wait.`,
      });
    }
  }
  return frames;
}

/** Full timeline: initial layout followed by one frame per incoming process. */
export function runContiguous(
  partitions: number[],
  processes: MemProcess[],
  strategy: FitStrategy,
  mode: PartitionMode,
): ContiguousFrame[] {
  const blocks = createLayout(partitions);
  const init: ContiguousFrame = {
    kind: 'init',
    blocks,
    waiting: [],
    description: `Initial memory: ${partitions.length} free partitions, ${totalSize(blocks)} KB total. Strategy: ${STRATEGY_LABEL[strategy]} (${mode} partitions).`,
  };
  return [init, ...placeAll(blocks, processes, strategy, mode)];
}

export function fragmentationStats(blocks: MemBlock[], waiting: MemProcess[]): FragmentationStats {
  const total = totalSize(blocks);
  const freeBlocks = blocks.filter((b) => b.kind === 'free');
  const allocated = blocks.filter((b) => b.kind === 'allocated');
  const free = freeBlocks.reduce((s, b) => s + b.size, 0);
  const largestHole = freeBlocks.reduce((m, b) => Math.max(m, b.size), 0);
  const used = allocated.reduce((s, b) => s + (b.used ?? b.size), 0);
  const internal = allocated.reduce((s, b) => s + (b.size - (b.used ?? b.size)), 0);
  const blocked = waiting.some((w) => w.size > largestHole && w.size <= free);
  return {
    total,
    used,
    free,
    holes: freeBlocks.length,
    largestHole,
    internal,
    external: blocked ? free : 0,
    externalIndex: free > 0 ? 1 - largestHole / free : 0,
    utilization: total > 0 ? used / total : 0,
  };
}
