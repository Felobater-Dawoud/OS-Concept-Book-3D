/**
 * Segmentation address translation.
 *
 * A logical address is a pair <s, d>. The hardware:
 *   1. checks that s is a valid segment number (s < STLR, the segment-table length);
 *   2. reads the entry (limit, base) from the segment table;
 *   3. checks d < limit — otherwise it traps to the OS (addressing error);
 *   4. computes the physical address = base + d.
 */

export interface Segment {
  segment: number;
  /** Length of the segment. */
  limit: number;
  /** Starting physical address. */
  base: number;
  name?: string;
}

export type SegStepKind = 'input' | 'check-s' | 'lookup' | 'compare' | 'result' | 'trap';

export interface SegStep {
  kind: SegStepKind;
  title: string;
  detail: string;
  ok: boolean;
}

export type SegTrap = 'INVALID_SEGMENT' | 'ADDRESSING_ERROR';

export interface SegTranslation {
  s: number;
  d: number;
  steps: SegStep[];
  valid: boolean;
  physical?: number;
  segment?: Segment;
  trap?: SegTrap;
  message: string;
}

export function translateSegmented(table: Segment[], s: number, d: number): SegTranslation {
  const steps: SegStep[] = [
    { kind: 'input', title: 'Logical address', detail: `CPU issues <s, d> = <${s}, ${d}>`, ok: true },
  ];

  const segment = table.find((e) => e.segment === s);
  if (!Number.isInteger(s) || s < 0 || !segment) {
    steps.push({ kind: 'check-s', title: 'Segment number check', detail: `s = ${s} is not in the segment table (STLR = ${table.length})`, ok: false });
    steps.push({ kind: 'trap', title: 'Trap: invalid segment', detail: 'Hardware traps to the operating system.', ok: false });
    return { s, d, steps, valid: false, trap: 'INVALID_SEGMENT', message: `Trap: segment ${s} does not exist` };
  }
  steps.push({ kind: 'check-s', title: 'Segment number check', detail: `s = ${s} < STLR = ${table.length} ✓`, ok: true });
  steps.push({ kind: 'lookup', title: 'Segment table lookup', detail: `Entry ${s}: limit = ${segment.limit}, base = ${segment.base}`, ok: true });

  const inRange = Number.isInteger(d) && d >= 0 && d < segment.limit;
  steps.push({
    kind: 'compare',
    title: 'Limit check (d < limit)',
    detail: `${d} < ${segment.limit} ? ${inRange ? 'YES' : 'NO'}`,
    ok: inRange,
  });
  if (!inRange) {
    steps.push({ kind: 'trap', title: 'Trap: addressing error', detail: `Offset ${d} is outside segment ${s} (limit ${segment.limit}).`, ok: false });
    return { s, d, steps, valid: false, segment, trap: 'ADDRESSING_ERROR', message: 'Trap: Addressing Error' };
  }

  const physical = segment.base + d;
  steps.push({ kind: 'result', title: 'Physical address', detail: `base + d = ${segment.base} + ${d} = ${physical}`, ok: true });
  return { s, d, steps, valid: true, physical, segment, message: `Physical Address = ${physical}` };
}

export interface SegmentIssue {
  segment: number;
  message: string;
}

export function validateSegments(table: Segment[]): SegmentIssue[] {
  const issues: SegmentIssue[] = [];
  const seen = new Set<number>();
  for (const seg of table) {
    if (seen.has(seg.segment)) issues.push({ segment: seg.segment, message: `Duplicate segment #${seg.segment}` });
    seen.add(seg.segment);
    if (!Number.isInteger(seg.limit) || seg.limit <= 0) issues.push({ segment: seg.segment, message: `Segment ${seg.segment}: limit must be > 0` });
    if (!Number.isInteger(seg.base) || seg.base < 0) issues.push({ segment: seg.segment, message: `Segment ${seg.segment}: base must be ≥ 0` });
  }
  const sorted = [...table].sort((a, b) => a.base - b.base);
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    if (prev.base + prev.limit > sorted[i].base) {
      issues.push({ segment: sorted[i].segment, message: `Segments ${prev.segment} and ${sorted[i].segment} overlap in physical memory` });
    }
  }
  return issues;
}

/** Smallest "nice" memory size that holds every segment. */
export function physicalMemorySize(table: Segment[]): number {
  const top = table.reduce((m, s) => Math.max(m, s.base + s.limit), 0);
  const step = 1000;
  return Math.max(step, Math.ceil((top + 1) / step) * step);
}

/** Classic Silberschatz segment table (Figure "Example of segmentation"). */
export const DEFAULT_SEGMENTS: Segment[] = [
  { segment: 0, limit: 1000, base: 1400, name: 'subroutine' },
  { segment: 1, limit: 400, base: 6300, name: 'stack' },
  { segment: 2, limit: 400, base: 4300, name: 'main program' },
  { segment: 3, limit: 1100, base: 3200, name: 'symbol table' },
  { segment: 4, limit: 1000, base: 4700, name: 'sqrt' },
];
