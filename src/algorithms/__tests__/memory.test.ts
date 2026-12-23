import { describe, expect, it } from 'vitest';
import {
  compact,
  createLayout,
  defaultPagingState,
  effectiveAccessTime,
  fragmentationStats,
  release,
  runContiguous,
  splitAddress,
  translatePaged,
  translateSegmented,
  DEFAULT_MEM_PROCESSES,
  DEFAULT_PARTITIONS,
  DEFAULT_SEGMENTS,
  type MemBlock,
} from '../memory';

const placement = (blocks: MemBlock[]) =>
  blocks.filter((b) => b.kind === 'allocated').map((b) => `${b.pid}@${b.start}`).join(' ');

describe('Contiguous allocation — textbook exercise', () => {
  // Partition start addresses: 100@0, 500@100, 200@600, 300@800, 600@1100
  it('First-Fit: 212→500, 417→600, 112→288 leftover, 426 waits', () => {
    const frames = runContiguous(DEFAULT_PARTITIONS, DEFAULT_MEM_PROCESSES, 'first', 'variable');
    const last = frames[frames.length - 1];
    expect(placement(last.blocks)).toBe('P1@100 P3@312 P2@1100');
    expect(last.waiting.map((w) => w.pid)).toEqual(['P4']);
    const stats = fragmentationStats(last.blocks, last.waiting);
    expect(stats.free).toBe(1700 - 212 - 417 - 112);
    expect(stats.largestHole).toBe(300);
    expect(stats.external).toBe(959); // 426 fits in the total free space but not in a hole
  });

  it('Best-Fit: 212→300, 417→500, 112→200, 426→600', () => {
    const frames = runContiguous(DEFAULT_PARTITIONS, DEFAULT_MEM_PROCESSES, 'best', 'variable');
    const last = frames[frames.length - 1];
    expect(placement(last.blocks)).toBe('P2@100 P3@600 P1@800 P4@1100');
    expect(last.waiting).toHaveLength(0);
  });

  it('Worst-Fit: 212→600, 417→500, 112→388 leftover, 426 waits', () => {
    const frames = runContiguous(DEFAULT_PARTITIONS, DEFAULT_MEM_PROCESSES, 'worst', 'variable');
    const last = frames[frames.length - 1];
    expect(placement(last.blocks)).toBe('P2@100 P1@1100 P3@1312');
    expect(last.waiting.map((w) => w.pid)).toEqual(['P4']);
  });

  it('Fixed partitions produce internal fragmentation', () => {
    const frames = runContiguous(DEFAULT_PARTITIONS, DEFAULT_MEM_PROCESSES, 'first', 'fixed');
    const last = frames[frames.length - 1];
    expect(placement(last.blocks)).toBe('P1@100 P3@600 P2@1100');
    const stats = fragmentationStats(last.blocks, last.waiting);
    expect(stats.internal).toBe(500 - 212 + (200 - 112) + (600 - 417));
  });

  it('compaction merges every hole into one and lets the waiting process fit', () => {
    const frames = runContiguous(DEFAULT_PARTITIONS, DEFAULT_MEM_PROCESSES, 'first', 'variable');
    const compacted = compact(frames[frames.length - 1].blocks);
    const holes = compacted.filter((b) => b.kind === 'free');
    expect(holes).toHaveLength(1);
    expect(holes[0]).toMatchObject({ start: 741, size: 959 });
    expect(placement(compacted)).toBe('P1@0 P3@212 P2@324');
  });

  it('release coalesces neighbours within the same region only', () => {
    const frames = runContiguous([100, 500], [{ pid: 'A', size: 200 }], 'first', 'variable');
    const freed = release(frames[frames.length - 1].blocks, 'A');
    expect(freed.map((b) => `${b.kind}:${b.start}+${b.size}`)).toEqual(['free:0+100', 'free:100+500']);
  });

  it('createLayout places partitions back to back', () => {
    expect(createLayout([10, 20, 30]).map((b) => b.start)).toEqual([0, 10, 30]);
  });
});

describe('Segmentation', () => {
  it('translates valid addresses (base + d)', () => {
    expect(translateSegmented(DEFAULT_SEGMENTS, 2, 53).physical).toBe(4353);
    expect(translateSegmented(DEFAULT_SEGMENTS, 3, 852).physical).toBe(4052);
    expect(translateSegmented(DEFAULT_SEGMENTS, 0, 999).physical).toBe(2399);
  });

  it('traps when d >= limit', () => {
    const r = translateSegmented(DEFAULT_SEGMENTS, 0, 1222);
    expect(r.valid).toBe(false);
    expect(r.trap).toBe('ADDRESSING_ERROR');
    expect(translateSegmented(DEFAULT_SEGMENTS, 0, 1000).trap).toBe('ADDRESSING_ERROR');
  });

  it('traps on an unknown segment', () => {
    expect(translateSegmented(DEFAULT_SEGMENTS, 9, 0).trap).toBe('INVALID_SEGMENT');
  });
});

describe('Paging & TLB', () => {
  it('splits a flat address', () => {
    expect(splitAddress(2100, 1024)).toEqual({ p: 2, d: 52 });
  });

  it('TLB hit for a preloaded page', () => {
    const r = translatePaged(defaultPagingState(), 0, 100);
    expect(r.outcome).toBe('tlb-hit');
    expect(r.physical).toBe(5 * 1024 + 100);
  });

  it('TLB miss falls back to the page table and caches the entry', () => {
    const r = translatePaged(defaultPagingState(), 1, 10);
    expect(r.outcome).toBe('tlb-miss');
    expect(r.frame).toBe(2);
    expect(r.finalState.tlb.some((e) => e.page === 1)).toBe(true);
    expect(translatePaged(r.finalState, 1, 10).outcome).toBe('tlb-hit');
  });

  it('page fault takes a frame from the free-frame list', () => {
    const r = translatePaged(defaultPagingState(), 3, 0);
    expect(r.outcome).toBe('page-fault');
    expect(r.frame).toBe(1);
    expect(r.finalState.freeFrames).not.toContain(1);
    expect(r.finalState.pageTable[3]).toBe(1);
  });

  it('evicts the LRU TLB entry when full', () => {
    let s = defaultPagingState(); // TLB: [0, 2], capacity 4
    s = translatePaged(s, 1, 0).finalState; // [0,2,1]
    s = translatePaged(s, 4, 0).finalState; // [0,2,1,4]
    s = translatePaged(s, 0, 0).finalState; // touch 0 → LRU is now 2
    const r = translatePaged(s, 6, 0);
    expect(r.finalState.tlb.map((e) => e.page).sort()).toEqual([0, 1, 4, 6]);
  });

  it('traps on out-of-range offsets / pages', () => {
    expect(translatePaged(defaultPagingState(), 8, 0).outcome).toBe('trap');
    expect(translatePaged(defaultPagingState(), 0, 1024).outcome).toBe('trap');
  });

  it('computes EAT', () => {
    expect(effectiveAccessTime(0.8, 10)).toBeCloseTo(12);
    expect(effectiveAccessTime(0.99, 10)).toBeCloseTo(10.1);
    expect(effectiveAccessTime(0.8, 100, 20)).toBeCloseTo(140);
  });
});
