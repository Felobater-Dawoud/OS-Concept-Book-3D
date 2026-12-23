/**
 * Discrete-time scheduling engine.
 *
 * Every algorithm is expressed as a `ReadyPolicy` – an object that owns the
 * ready structure (a queue, a sorted pool, several queues...) and decides which
 * process runs during the next tick. The engine handles everything that is common
 * to all algorithms:
 *
 *   for t = 0, 1, 2, ...
 *     1. admit processes whose arrival time == t        (policy.admit)
 *     2. ask the policy who runs during [t, t + 1)      (policy.select)
 *     3. execute one unit, record snapshot + Gantt chart
 *     4. if the process finished, record its completion time = t + 1
 *
 * Conventions (applied uniformly to every algorithm):
 *   - Arrivals at time t are admitted BEFORE the process whose quantum expired at t
 *     is put back into the ready queue (standard textbook convention for RR).
 *   - Ties are broken by arrival time, then by PID (natural order: P2 < P10).
 *   - A context switch is counted each time the CPU is dispatched to a process
 *     different from the last process that ran (idle gaps are not processes; the
 *     very first dispatch is not a switch).
 */
import type {
  CpuAlgorithm,
  GanttSegment,
  Process,
  ProcessMetrics,
  ScheduleResult,
  TickSnapshot,
} from './types';

/** Mutable runtime view of a process used while simulating. */
export interface SimProcess extends Process {
  /** Index in the user's input list. */
  index: number;
  remaining: number;
  firstRun: number | null;
  completion: number | null;
}

export interface DispatchContext {
  /** Current time (start of the tick being scheduled). */
  t: number;
  /** Units the running process has consumed in its current quantum. */
  sliceUsed: number;
}

export interface Dispatch {
  /** Process to run during [t, t + 1), or null to idle. */
  proc: SimProcess | null;
  /**
   * Optional override of the slice counter for `proc` before this tick runs.
   * - RR uses 0 to start a fresh quantum even when the same process continues.
   * - MLFQ uses it to restore a partially used quantum after a preemption.
   * Defaults: 0 if `proc` differs from the previous runner, unchanged otherwise.
   */
  sliceUsed?: number;
  /** Event descriptions to show in the log. */
  notes?: string[];
}

export interface ReadyPolicy {
  /** Add a newly arrived process to the ready structure. */
  admit(p: SimProcess, t: number): void;
  /**
   * Decide who runs next. `running` is the process that ran during the previous tick
   * and is not finished yet (null if the CPU was idle or the process completed).
   * If the policy does not return `running`, it must re-insert it into its ready structure.
   */
  select(running: SimProcess | null, ctx: DispatchContext): Dispatch;
  /** Ready processes (not including the running one), in dispatch order. */
  readyView(): SimProcess[];
  /** Multi-queue view (MLFQ). */
  queuesView?(): SimProcess[][];
  /** Queue level of a process (MLFQ). */
  levelOf?(p: SimProcess): number;
  /** Quantum length for a running process, if applicable. */
  sliceLimitOf?(p: SimProcess): number;
}

/** Safety net against runaway simulations (inputs are validated far below this). */
export const MAX_SIMULATION_TICKS = 20_000;

const pidCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Natural PID comparison: "P2" < "P10". */
export function comparePid(a: string, b: string): number {
  return pidCollator.compare(a, b);
}

/** Tie-breaker used by every algorithm: earlier arrival first, then lower PID. */
export function byArrivalThenPid(a: Process, b: Process): number {
  return a.arrival - b.arrival || comparePid(a.pid, b.pid);
}

/** Build a comparator `key(a) - key(b)` with the standard tie-breakers appended. */
export function byKeyThenArrival<T extends Process>(key: (p: T) => number) {
  return (a: T, b: T): number => key(a) - key(b) || byArrivalThenPid(a, b);
}

/** Validate user input. Returns a list of human readable problems (empty = valid). */
export function validateProcesses(processes: Process[]): string[] {
  const errors: string[] = [];
  if (processes.length === 0) errors.push('Add at least one process.');
  const seen = new Set<string>();
  for (const p of processes) {
    const label = p.pid || '(unnamed)';
    if (!p.pid || !p.pid.trim()) errors.push('Every process needs a PID.');
    else if (seen.has(p.pid)) errors.push(`Duplicate PID "${p.pid}".`);
    seen.add(p.pid);
    if (!Number.isInteger(p.arrival) || p.arrival < 0) errors.push(`${label}: arrival time must be an integer ≥ 0.`);
    if (!Number.isInteger(p.burst) || p.burst < 1) errors.push(`${label}: burst time must be an integer ≥ 1.`);
    if (!Number.isInteger(p.priority)) errors.push(`${label}: priority must be an integer.`);
  }
  return errors;
}

function appendGantt(gantt: GanttSegment[], pid: string | null, t: number, queue?: number) {
  const last = gantt[gantt.length - 1];
  if (last && last.pid === pid && last.queue === queue && last.end === t) {
    last.end = t + 1;
  } else {
    gantt.push(queue === undefined ? { pid, start: t, end: t + 1 } : { pid, start: t, end: t + 1, queue });
  }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** Run a policy over a process set and collect the full, replayable trace. */
export function simulate(algorithm: CpuAlgorithm, input: Process[], policy: ReadyPolicy): ScheduleResult {
  const errors = validateProcesses(input);
  if (errors.length) throw new Error(errors.join(' '));

  const procs: SimProcess[] = input.map((p, index) => ({
    ...p,
    index,
    remaining: p.burst,
    firstRun: null,
    completion: null,
  }));
  const arrivalOrder = [...procs].sort(byArrivalThenPid);

  const ticks: TickSnapshot[] = [];
  const gantt: GanttSegment[] = [];
  const completionOrder: string[] = [];

  let nextArrival = 0;
  let running: SimProcess | null = null;
  let sliceUsed = 0;
  let lastDispatched: string | null = null;
  let contextSwitches = 0;
  let idleTime = 0;
  let t = 0;

  while (completionOrder.length < procs.length) {
    if (t > MAX_SIMULATION_TICKS) throw new Error('Simulation exceeded the maximum number of ticks.');
    const events: string[] = [];

    // 1. Admit arrivals.
    while (nextArrival < arrivalOrder.length && arrivalOrder[nextArrival].arrival <= t) {
      const p = arrivalOrder[nextArrival++];
      policy.admit(p, t);
      events.push(`${p.pid} arrives (burst ${p.burst})`);
    }

    // Capture remaining times before anything executes in this tick.
    const remaining: Record<string, number> = {};
    for (const p of procs) remaining[p.pid] = p.remaining;

    // 2. Dispatch.
    const previous: SimProcess | null = running;
    const decision = policy.select(running, { t, sliceUsed });
    const next = decision.proc;
    if (decision.notes) events.push(...decision.notes);

    if (decision.sliceUsed !== undefined) sliceUsed = decision.sliceUsed;
    else if (next !== previous) sliceUsed = 0;

    if (next && next.pid !== lastDispatched) {
      if (lastDispatched !== null) {
        contextSwitches++;
        events.push(`Context switch ${lastDispatched} → ${next.pid}`);
      } else {
        events.push(`Dispatch ${next.pid}`);
      }
      lastDispatched = next.pid;
    }

    const notArrived = arrivalOrder.slice(nextArrival).map((p) => p.pid);
    const level = next && policy.levelOf ? policy.levelOf(next) : undefined;

    if (!next) {
      idleTime++;
      events.push('CPU idle');
      ticks.push({
        time: t,
        running: null,
        ready: policy.readyView().map((p) => p.pid),
        queues: policy.queuesView?.().map((q) => q.map((p) => p.pid)),
        notArrived,
        completed: [...completionOrder],
        remaining,
        sliceUsed: 0,
        events,
      });
      appendGantt(gantt, null, t);
      running = null;
      t++;
      continue;
    }

    // 3. Execute one unit.
    if (next.firstRun === null) next.firstRun = t;
    sliceUsed++;

    const snapshot: TickSnapshot = {
      time: t,
      running: next.pid,
      ready: policy.readyView().map((p) => p.pid),
      queues: policy.queuesView?.().map((q) => q.map((p) => p.pid)),
      notArrived,
      completed: [...completionOrder],
      remaining,
      sliceUsed,
      sliceLimit: policy.sliceLimitOf?.(next),
      events,
    };
    if (level !== undefined) snapshot.runningQueue = level;
    ticks.push(snapshot);
    appendGantt(gantt, next.pid, t, level);

    next.remaining--;
    // 4. Completion.
    if (next.remaining === 0) {
      next.completion = t + 1;
      completionOrder.push(next.pid);
      events.push(`${next.pid} completes at t=${t + 1}`);
      running = null;
    } else {
      running = next;
    }
    t++;
  }

  const metrics: ProcessMetrics[] = procs.map((p) => {
    const completion = p.completion as number;
    const firstRun = p.firstRun as number;
    const turnaround = completion - p.arrival;
    return {
      pid: p.pid,
      arrival: p.arrival,
      burst: p.burst,
      priority: p.priority,
      firstRun,
      completion,
      turnaround,
      waiting: turnaround - p.burst,
      response: firstRun - p.arrival,
    };
  });

  const makespan = t;
  return {
    algorithm,
    gantt,
    metrics,
    averages: {
      completion: mean(metrics.map((m) => m.completion)),
      turnaround: mean(metrics.map((m) => m.turnaround)),
      waiting: mean(metrics.map((m) => m.waiting)),
      response: mean(metrics.map((m) => m.response)),
    },
    contextSwitches,
    makespan,
    idleTime,
    cpuUtilization: makespan > 0 ? (makespan - idleTime) / makespan : 0,
    throughput: makespan > 0 ? procs.length / makespan : 0,
    ticks,
    completionOrder,
  };
}

/**
 * Generic policy for algorithms that always pick the "best" ready process according
 * to a comparator (FCFS, SJF, SRTF, Priority).
 *
 * - Non-preemptive: once dispatched, a process keeps the CPU until it completes.
 * - Preemptive: at every tick the running process competes with the ready ones and
 *   is only replaced by a strictly better process (comparator includes tie-breakers,
 *   so the result is deterministic).
 */
export function createKeyPolicy(
  compare: (a: SimProcess, b: SimProcess) => number,
  preemptive: boolean,
  describe: (p: SimProcess) => string,
): ReadyPolicy {
  let ready: SimProcess[] = [];
  return {
    admit(p) {
      ready.push(p);
    },
    select(running) {
      if (running && !preemptive) return { proc: running };
      const pool = running ? [...ready, running] : ready;
      if (pool.length === 0) return { proc: null };
      const best = pool.reduce((a, b) => (compare(b, a) < 0 ? b : a));
      const notes: string[] = [];
      if (running && best !== running) {
        ready.push(running);
        notes.push(`${best.pid} (${describe(best)}) preempts ${running.pid} (${describe(running)})`);
      }
      ready = ready.filter((p) => p !== best);
      return { proc: best, notes };
    },
    readyView() {
      return [...ready].sort(compare);
    },
  };
}
