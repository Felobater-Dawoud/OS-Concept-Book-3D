import { byArrivalThenPid, createKeyPolicy, simulate } from './engine';
import type { Process, ScheduleResult } from './types';

/**
 * First-Come, First-Served (non-preemptive).
 * The ready process with the earliest arrival time runs to completion.
 * Ties (same arrival) are broken by PID.
 */
export function fcfs(processes: Process[]): ScheduleResult {
  const policy = createKeyPolicy(byArrivalThenPid, false, (p) => `AT=${p.arrival}`);
  return simulate('FCFS', processes, policy);
}
