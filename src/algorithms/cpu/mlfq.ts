import { simulate, type ReadyPolicy, type SimProcess } from './engine';
import type { Process, ScheduleResult } from './types';

export const MLFQ_LEVELS = 3;

/**
 * Multilevel Feedback Queue with three levels:
 *
 *   Q0: Round Robin, q = 8   (highest priority — every new process enters here)
 *   Q1: Round Robin, q = 16
 *   Q2: FCFS                 (lowest priority)
 *
 * Rules
 *  1. The scheduler always serves the highest non-empty queue.
 *  2. A process that uses its whole quantum without finishing is demoted one level
 *     (to the tail of the next queue).
 *  3. A process running from Q1/Q2 is preempted as soon as a process is waiting in a
 *     higher queue. The preempted process returns to the FRONT of its own queue and
 *     keeps the unused part of its quantum (so Q2 stays strictly FCFS).
 */
export function mlfq(processes: Process[], quanta: [number, number] = [8, 16]): ScheduleResult {
  if (quanta.some((q) => !Number.isInteger(q) || q < 1)) throw new Error('MLFQ quanta must be integers ≥ 1.');
  const limits = [quanta[0], quanta[1], Infinity];
  const queues: SimProcess[][] = [[], [], []];
  const level = new Map<string, number>();
  /** Quantum consumed before a preemption, restored when the process resumes. */
  const savedSlice = new Map<string, number>();

  const pickHighest = (): SimProcess | null => {
    for (const q of queues) if (q.length) return q.shift() as SimProcess;
    return null;
  };
  const resume = (p: SimProcess | null) => {
    if (!p) return undefined;
    const used = savedSlice.get(p.pid) ?? 0;
    savedSlice.delete(p.pid);
    return used;
  };

  const policy: ReadyPolicy = {
    admit(p) {
      level.set(p.pid, 0);
      queues[0].push(p);
    },
    select(running, { sliceUsed }) {
      const notes: string[] = [];
      if (running) {
        const L = level.get(running.pid) as number;
        if (sliceUsed >= limits[L]) {
          const newLevel = Math.min(L + 1, MLFQ_LEVELS - 1);
          level.set(running.pid, newLevel);
          queues[newLevel].push(running);
          notes.push(`${running.pid} used its full quantum in Q${L} → demoted to Q${newLevel}`);
        } else if (queues.slice(0, L).some((q) => q.length > 0)) {
          savedSlice.set(running.pid, sliceUsed);
          queues[L].unshift(running);
          notes.push(`${running.pid} (Q${L}) preempted by a higher-priority queue`);
        } else {
          return { proc: running };
        }
      }
      const next = pickHighest();
      return { proc: next, sliceUsed: resume(next) ?? 0, notes };
    },
    readyView() {
      return queues.flat();
    },
    queuesView() {
      return queues.map((q) => [...q]);
    },
    levelOf(p) {
      return level.get(p.pid) ?? 0;
    },
    sliceLimitOf(p) {
      return limits[level.get(p.pid) ?? 0];
    },
  };

  return simulate('MLFQ', processes, policy);
}
