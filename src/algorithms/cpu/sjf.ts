import { byKeyThenArrival, createKeyPolicy, simulate } from './engine';
import type { Process, ScheduleResult } from './types';

/**
 * Shortest-Job-First (non-preemptive).
 * When the CPU becomes free, the ready process with the smallest TOTAL burst runs
 * to completion. Ties: earlier arrival, then PID.
 */
export function sjf(processes: Process[]): ScheduleResult {
  const policy = createKeyPolicy(
    byKeyThenArrival((p) => p.burst),
    false,
    (p) => `BT=${p.burst}`,
  );
  return simulate('SJF', processes, policy);
}
