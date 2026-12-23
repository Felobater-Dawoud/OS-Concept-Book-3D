/**
 * Paging with a Translation Look-aside Buffer (TLB).
 *
 * Logical address  = (p, d)   where p = page number, d = page offset
 * Physical address = f * pageSize + d   where f = frame holding page p
 *
 * Translation:
 *   1. validate p < #pages and d < pageSize
 *   2. look p up in the TLB                 → TLB hit: frame found immediately
 *   3. on a TLB miss, read the page table   → valid entry: frame found
 *   4. invalid entry → page fault: the OS takes a frame from the free-frame list,
 *      updates the page table (demand paging)
 *   5. on a miss the (p, f) pair is inserted into the TLB; if the TLB is full the
 *      least-recently-used entry is evicted.
 */

export interface PagingConfig {
  /** Bytes per page/frame (power of two). */
  pageSize: number;
  /** Pages in the logical address space. */
  numPages: number;
  /** Frames in physical memory. */
  numFrames: number;
  /** TLB capacity (entries). */
  tlbSize: number;
}

export interface TlbEntry {
  page: number;
  frame: number;
  /** Logical clock value of the last access (for LRU). */
  lastUsed: number;
}

export interface PagingStats {
  accesses: number;
  tlbHits: number;
  tlbMisses: number;
  pageFaults: number;
}

export interface PagingState {
  config: PagingConfig;
  /** pageTable[p] = frame number, or null when the page is not in memory (invalid). */
  pageTable: (number | null)[];
  /** Free-frame list (FIFO). */
  freeFrames: number[];
  tlb: TlbEntry[];
  clock: number;
  stats: PagingStats;
}

export type PagingStepKind =
  | 'split'
  | 'tlb-lookup'
  | 'tlb-hit'
  | 'tlb-miss'
  | 'page-table'
  | 'page-fault'
  | 'tlb-update'
  | 'physical'
  | 'trap';

export interface PagingStep {
  kind: PagingStepKind;
  title: string;
  detail: string;
  /** System state as it is AFTER this step (TLB / page table may change). */
  state: PagingState;
  highlight: {
    tlbPage?: number;
    ptPage?: number;
    frame?: number;
    evictedPage?: number;
    allocatedFrame?: number;
  };
}

export type PagingOutcome = 'tlb-hit' | 'tlb-miss' | 'page-fault' | 'trap';

export interface PagingTranslation {
  p: number;
  d: number;
  steps: PagingStep[];
  outcome: PagingOutcome;
  frame?: number;
  physical?: number;
  message: string;
  finalState: PagingState;
}

export const isPowerOfTwo = (n: number) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;

/** Split a flat logical address into (p, d). */
export function splitAddress(address: number, pageSize: number): { p: number; d: number } {
  return { p: Math.floor(address / pageSize), d: address % pageSize };
}

const cloneState = (s: PagingState): PagingState => ({
  config: { ...s.config },
  pageTable: s.pageTable.slice(),
  freeFrames: s.freeFrames.slice(),
  tlb: s.tlb.map((e) => ({ ...e })),
  clock: s.clock,
  stats: { ...s.stats },
});

/** Frames that are neither mapped by this process nor free (OS / other processes). */
export function foreignFrames(state: PagingState): number[] {
  const mapped = new Set(state.pageTable.filter((f): f is number => f !== null));
  const free = new Set(state.freeFrames);
  const out: number[] = [];
  for (let f = 0; f < state.config.numFrames; f++) if (!mapped.has(f) && !free.has(f)) out.push(f);
  return out;
}

export function createPagingState(
  config: PagingConfig,
  mapping: Record<number, number>,
  freeFrames: number[],
  tlbPages: number[] = [],
): PagingState {
  const pageTable: (number | null)[] = Array.from({ length: config.numPages }, (_, p) => (p in mapping ? mapping[p] : null));
  let clock = 0;
  const tlb: TlbEntry[] = [];
  for (const page of tlbPages.slice(0, config.tlbSize)) {
    const frame = pageTable[page];
    if (frame !== null && frame !== undefined) tlb.push({ page, frame, lastUsed: ++clock });
  }
  return {
    config: { ...config },
    pageTable,
    freeFrames: freeFrames.filter((f) => f >= 0 && f < config.numFrames),
    tlb,
    clock,
    stats: { accesses: 0, tlbHits: 0, tlbMisses: 0, pageFaults: 0 },
  };
}

/**
 * Deterministic default layout for any configuration: roughly half the pages are
 * resident, frame 0 belongs to the OS, a few frames belong to other processes and the
 * rest form the free-frame list.
 */
export function generateDefaultPaging(config: PagingConfig): PagingState {
  // Simple LCG for a reproducible shuffle.
  let seed = config.numFrames * 31 + config.numPages * 7 + config.pageSize;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const frames = Array.from({ length: config.numFrames - 1 }, (_, i) => i + 1); // frame 0 = OS
  for (let i = frames.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [frames[i], frames[j]] = [frames[j], frames[i]];
  }
  const resident = Math.min(Math.ceil(config.numPages / 2) + 1, frames.length);
  const mapping: Record<number, number> = {};
  const residentPages = Array.from({ length: config.numPages }, (_, p) => p).filter((p) => p % 2 === 0 || p === 1).slice(0, resident);
  residentPages.forEach((p, i) => (mapping[p] = frames[i]));
  const remaining = frames.slice(residentPages.length);
  const freeCount = Math.max(1, Math.floor(remaining.length * 0.6));
  const free = remaining.slice(0, freeCount).sort((a, b) => a - b);
  return createPagingState(config, mapping, free, residentPages.slice(0, Math.min(2, config.tlbSize)));
}

export const DEFAULT_PAGING_CONFIG: PagingConfig = { pageSize: 1024, numPages: 8, numFrames: 16, tlbSize: 4 };

/** Hand-crafted default used on first load. */
export function defaultPagingState(): PagingState {
  return createPagingState(
    DEFAULT_PAGING_CONFIG,
    { 0: 5, 1: 2, 2: 13, 4: 7, 6: 10 },
    [1, 4, 9, 11, 14],
    [0, 2],
  );
}

function touchTlb(state: PagingState, page: number, frame: number): number | undefined {
  state.clock++;
  const existing = state.tlb.find((e) => e.page === page);
  if (existing) {
    existing.lastUsed = state.clock;
    existing.frame = frame;
    return undefined;
  }
  let evicted: number | undefined;
  if (state.tlb.length >= state.config.tlbSize) {
    const lru = state.tlb.reduce((a, b) => (b.lastUsed < a.lastUsed ? b : a));
    evicted = lru.page;
    state.tlb = state.tlb.filter((e) => e !== lru);
  }
  state.tlb.push({ page, frame, lastUsed: state.clock });
  return evicted;
}

/** Translate (p, d). Pure: the input state is never mutated. */
export function translatePaged(input: PagingState, p: number, d: number): PagingTranslation {
  const { pageSize, numPages } = input.config;
  const steps: PagingStep[] = [];
  let s = cloneState(input);
  const push = (step: Omit<PagingStep, 'state'>) => steps.push({ ...step, state: cloneState(s) });

  const offsetBits = Math.log2(pageSize);
  push({
    kind: 'split',
    title: 'Split logical address',
    detail: `p = ${p}, d = ${d}  (page size ${pageSize} B → ${offsetBits}-bit offset)`,
    highlight: {},
  });

  if (!Number.isInteger(p) || p < 0 || p >= numPages || !Number.isInteger(d) || d < 0 || d >= pageSize) {
    const why = p < 0 || p >= numPages || !Number.isInteger(p) ? `page ${p} ≥ ${numPages} pages` : `offset ${d} ≥ page size ${pageSize}`;
    push({ kind: 'trap', title: 'Trap: invalid address', detail: `Address out of the logical space (${why}).`, highlight: {} });
    return { p, d, steps, outcome: 'trap', message: 'Trap: invalid logical address', finalState: input };
  }

  s.stats.accesses++;
  push({ kind: 'tlb-lookup', title: 'TLB lookup', detail: `Search ${s.tlb.length} TLB entr${s.tlb.length === 1 ? 'y' : 'ies'} for page ${p} (parallel, associative)`, highlight: {} });

  const hit = s.tlb.find((e) => e.page === p);
  if (hit) {
    s.stats.tlbHits++;
    touchTlb(s, p, hit.frame);
    push({ kind: 'tlb-hit', title: 'TLB Hit', detail: `Page ${p} → frame ${hit.frame} (no page-table access needed)`, highlight: { tlbPage: p, frame: hit.frame } });
    const physical = hit.frame * pageSize + d;
    push({ kind: 'physical', title: 'Physical address', detail: `f × size + d = ${hit.frame} × ${pageSize} + ${d} = ${physical}`, highlight: { tlbPage: p, frame: hit.frame } });
    return { p, d, steps, outcome: 'tlb-hit', frame: hit.frame, physical, message: `TLB Hit → Physical Address = ${physical}`, finalState: s };
  }

  s.stats.tlbMisses++;
  push({ kind: 'tlb-miss', title: 'TLB Miss', detail: `Page ${p} is not cached in the TLB → consult the page table in memory`, highlight: {} });

  let frame = s.pageTable[p];
  let outcome: PagingOutcome = 'tlb-miss';
  if (frame === null) {
    if (s.freeFrames.length === 0) {
      push({ kind: 'trap', title: 'Page fault — no free frame', detail: `Page ${p} is invalid and the free-frame list is empty (page replacement required).`, highlight: { ptPage: p } });
      return { p, d, steps, outcome: 'trap', message: 'Trap: page fault with no free frames', finalState: s };
    }
    s = cloneState(s);
    const allocated = s.freeFrames.shift() as number;
    s.pageTable[p] = allocated;
    s.stats.pageFaults++;
    frame = allocated;
    outcome = 'page-fault';
    push({
      kind: 'page-fault',
      title: 'Page fault',
      detail: `Page ${p} not resident (valid bit = 0). OS takes frame ${allocated} from the free-frame list and loads the page.`,
      highlight: { ptPage: p, frame: allocated, allocatedFrame: allocated },
    });
  } else {
    push({ kind: 'page-table', title: 'Page table lookup', detail: `pageTable[${p}] = frame ${frame} (valid)`, highlight: { ptPage: p, frame } });
  }

  const evicted = touchTlb(s, p, frame);
  push({
    kind: 'tlb-update',
    title: 'Update TLB',
    detail: evicted !== undefined ? `TLB full → evict LRU page ${evicted}; insert (${p} → ${frame})` : `Insert (${p} → ${frame}) into the TLB`,
    highlight: { tlbPage: p, ptPage: p, frame, evictedPage: evicted },
  });

  const physical = frame * pageSize + d;
  push({ kind: 'physical', title: 'Physical address', detail: `f × size + d = ${frame} × ${pageSize} + ${d} = ${physical}`, highlight: { ptPage: p, frame } });
  return {
    p,
    d,
    steps,
    outcome,
    frame,
    physical,
    message: `${outcome === 'page-fault' ? 'Page fault handled' : 'TLB Miss'} → Physical Address = ${physical}`,
    finalState: s,
  };
}

/**
 * Effective Access Time.
 *   EAT = α (ε + m) + (1 − α)(ε + 2m)
 * α = TLB hit ratio, m = memory access time, ε = TLB lookup time (0 in the newer
 * textbook formulation, e.g. α = 0.8, m = 10 ns → EAT = 12 ns).
 */
export function effectiveAccessTime(alpha: number, memoryAccess: number, tlbLookup = 0): number {
  const a = Math.min(1, Math.max(0, alpha));
  return a * (tlbLookup + memoryAccess) + (1 - a) * (tlbLookup + 2 * memoryAccess);
}
