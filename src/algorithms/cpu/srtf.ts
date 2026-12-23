import { byKeyThenArrival, createKeyPolicy, simulate } from './engine';
import type { Process, ScheduleResult } from './types';

/**
 * Shortest-Remaining-Time-First (preemptive SJF).
 * At every time unit the process with the smallest REMAINING burst runs.
 * A newly arrived process preempts the running one only if its remaining time is
 * strictly smaller (ties: earlier arrival, then PID — so the running process is
 * never preempted by an equal job that arrived later).
 */
export function srtf(processes: Process[]): ScheduleResult {
  const policy = createKeyPolicy(
    byKeyThenArrival((p) => p.remaining),
    true,
    (p) => `remaining ${p.remaining}`,
  );
  return simulate('SRTF', processes, policy);
}
