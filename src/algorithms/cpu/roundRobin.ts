import { simulate, type ReadyPolicy, type SimProcess } from './engine';
import type { Process, ScheduleResult } from './types';

/**
 * Round Robin with time quantum q.
 *
 * - The ready queue is a FIFO.
 * - A process runs for at most q units; if unfinished it goes to the TAIL of the queue.
 * - Processes that arrive at the exact instant a quantum expires are enqueued BEFORE
 *   the preempted process (the engine admits arrivals before calling `select`).
 * - If a quantum expires and nobody else is ready, the same process gets a new quantum
 *   (no context switch is counted).
 */
export function roundRobin(processes: Process[], quantum = 4): ScheduleResult {
  if (!Number.isInteger(quantum) || quantum < 1) throw new Error('Time quantum must be an integer ≥ 1.');
  const queue: SimProcess[] = [];

  const policy: ReadyPolicy = {
    admit(p) {
      queue.push(p);
    },
    select(running, { sliceUsed }) {
      if (running) {
        if (sliceUsed < quantum) return { proc: running };
        // Quantum expired: back to the tail of the ready queue.
        queue.push(running);
        const next = queue.shift() as SimProcess;
        const notes =
          next === running
            ? [`${running.pid} quantum expired — no other ready process, continues`]
            : [`${running.pid} quantum (q=${quantum}) expired → tail of ready queue`];
        return { proc: next, sliceUsed: 0, notes };
      }
      return { proc: queue.shift() ?? null, sliceUsed: 0 };
    },
    readyView() {
      return [...queue];
    },
    sliceLimitOf() {
      return quantum;
    },
  };

  return simulate('RR', processes, policy);
}
