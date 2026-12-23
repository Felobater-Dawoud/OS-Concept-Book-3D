import { byKeyThenArrival, createKeyPolicy, simulate } from './engine';
import type { Process, ScheduleResult } from './types';

/**
 * Priority scheduling. LOWER number = HIGHER priority.
 * - Non-preemptive: the highest-priority ready process runs to completion.
 * - Preemptive: an arriving process with a strictly higher priority (smaller number)
 *   preempts the running process.
 * Ties: earlier arrival, then PID.
 */
export function priority(processes: Process[], preemptive = false): ScheduleResult {
  const policy = createKeyPolicy(
    byKeyThenArrival((p) => p.priority),
    preemptive,
    (p) => `priority ${p.priority}`,
  );
  return simulate('PRIORITY', processes, policy);
}
