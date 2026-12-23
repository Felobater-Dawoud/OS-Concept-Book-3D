import { describe, expect, it } from 'vitest';
import { fcfs, mlfq, priority, roundRobin, sjf, srtf, runScheduler, validateProcesses, type Process, type ScheduleResult } from '../cpu';

const P = (pid: string, arrival: number, burst: number, prio = 1): Process => ({ pid, arrival, burst, priority: prio });
const gantt = (r: ScheduleResult) => r.gantt.map((g) => `${g.pid ?? 'idle'}:${g.start}-${g.end}`).join(' ');
const waits = (r: ScheduleResult) => Object.fromEntries(r.metrics.map((m) => [m.pid, m.waiting]));

describe('FCFS', () => {
  it('reproduces the convoy example (avg WT = 17)', () => {
    const r = fcfs([P('P1', 0, 24), P('P2', 0, 3), P('P3', 0, 3)]);
    expect(gantt(r)).toBe('P1:0-24 P2:24-27 P3:27-30');
    expect(waits(r)).toEqual({ P1: 0, P2: 24, P3: 27 });
    expect(r.averages.waiting).toBe(17);
    expect(r.contextSwitches).toBe(2);
  });

  it('handles idle gaps and does not count them as context switches', () => {
    const r = fcfs([P('P1', 2, 3), P('P2', 10, 2)]);
    expect(gantt(r)).toBe('idle:0-2 P1:2-5 idle:5-10 P2:10-12');
    expect(r.idleTime).toBe(7);
    expect(r.contextSwitches).toBe(1);
    expect(r.metrics.map((m) => m.response)).toEqual([0, 0]);
    expect(r.cpuUtilization).toBeCloseTo(5 / 12);
  });

  it('breaks arrival ties by natural PID order', () => {
    const r = fcfs([P('P10', 0, 1), P('P2', 0, 1), P('P1', 0, 1)]);
    expect(gantt(r)).toBe('P1:0-1 P2:1-2 P10:2-3');
  });
});

describe('SJF (non-preemptive)', () => {
  it('reproduces the textbook example (avg WT = 7)', () => {
    const r = sjf([P('P1', 0, 6), P('P2', 0, 8), P('P3', 0, 7), P('P4', 0, 3)]);
    expect(gantt(r)).toBe('P4:0-3 P1:3-9 P3:9-16 P2:16-24');
    expect(r.averages.waiting).toBe(7);
  });

  it('does not preempt the running job', () => {
    const r = sjf([P('P1', 0, 8), P('P2', 1, 4), P('P3', 2, 9), P('P4', 3, 5)]);
    expect(gantt(r)).toBe('P1:0-8 P2:8-12 P4:12-17 P3:17-26');
    expect(r.averages.waiting).toBe(7.75);
  });
});

describe('SRTF', () => {
  it('reproduces the textbook example (avg WT = 6.5)', () => {
    const r = srtf([P('P1', 0, 8), P('P2', 1, 4), P('P3', 2, 9), P('P4', 3, 5)]);
    expect(gantt(r)).toBe('P1:0-1 P2:1-5 P4:5-10 P1:10-17 P3:17-26');
    expect(waits(r)).toEqual({ P1: 9, P2: 0, P3: 15, P4: 2 });
    expect(r.averages.waiting).toBe(6.5);
    expect(r.contextSwitches).toBe(4);
  });

  it('does not preempt on equal remaining time', () => {
    const r = srtf([P('P1', 0, 4), P('P2', 1, 3)]);
    // At t=1 P1 has 3 left, P2 needs 3 → tie → earlier arrival (P1) keeps the CPU.
    expect(gantt(r)).toBe('P1:0-4 P2:4-7');
  });
});

describe('Priority', () => {
  const procs = [P('P1', 0, 10, 3), P('P2', 0, 1, 1), P('P3', 0, 2, 4), P('P4', 0, 1, 5), P('P5', 0, 5, 2)];
  it('non-preemptive textbook example (avg WT = 8.2)', () => {
    const r = priority(procs, false);
    expect(gantt(r)).toBe('P2:0-1 P5:1-6 P1:6-16 P3:16-18 P4:18-19');
    expect(r.averages.waiting).toBeCloseTo(8.2);
  });

  it('preemptive: higher-priority arrival preempts', () => {
    const r = priority([P('P1', 0, 5, 3), P('P2', 2, 2, 1), P('P3', 3, 1, 2)], true);
    expect(gantt(r)).toBe('P1:0-2 P2:2-4 P3:4-5 P1:5-8');
    expect(r.metrics.find((m) => m.pid === 'P1')?.response).toBe(0);
  });

  it('non-preemptive ignores higher-priority arrivals while running', () => {
    const r = priority([P('P1', 0, 5, 3), P('P2', 2, 2, 1), P('P3', 3, 1, 2)], false);
    expect(gantt(r)).toBe('P1:0-5 P2:5-7 P3:7-8');
  });
});

describe('Round Robin', () => {
  it('reproduces the textbook example with q=4 (avg WT ≈ 5.67)', () => {
    const r = roundRobin([P('P1', 0, 24), P('P2', 0, 3), P('P3', 0, 3)], 4);
    expect(gantt(r)).toBe('P1:0-4 P2:4-7 P3:7-10 P1:10-30');
    expect(waits(r)).toEqual({ P1: 6, P2: 4, P3: 7 });
    expect(r.averages.waiting).toBeCloseTo(17 / 3);
    // P1 continues alone after t=10 → no extra switches.
    expect(r.contextSwitches).toBe(3);
  });

  it('enqueues arrivals before the preempted process', () => {
    // q=2: P1 runs 0-2; P2 arrives at 2 exactly when P1's quantum expires → P2 goes first.
    const r = roundRobin([P('P1', 0, 4), P('P2', 2, 2)], 2);
    expect(gantt(r)).toBe('P1:0-2 P2:2-4 P1:4-6');
  });

  it('computes response time on first dispatch', () => {
    const r = roundRobin([P('P1', 0, 5), P('P2', 1, 3), P('P3', 2, 1)], 2);
    expect(gantt(r)).toBe('P1:0-2 P2:2-4 P3:4-5 P1:5-7 P2:7-8 P1:8-9');
    expect(r.metrics.map((m) => m.response)).toEqual([0, 1, 2]);
  });
});

describe('MLFQ', () => {
  it('demotes a CPU-bound process through Q0 → Q1 → Q2', () => {
    const r = mlfq([P('A', 0, 30)]);
    expect(r.gantt.map((g) => `${g.pid}@Q${g.queue}:${g.start}-${g.end}`).join(' ')).toBe('A@Q0:0-8 A@Q1:8-24 A@Q2:24-30');
    expect(r.contextSwitches).toBe(0);
  });

  it('higher queue preempts lower; preempted process keeps its remaining quantum', () => {
    const r = mlfq([P('A', 0, 30), P('B', 10, 5)]);
    expect(r.gantt.map((g) => `${g.pid}@Q${g.queue}:${g.start}-${g.end}`).join(' ')).toBe(
      'A@Q0:0-8 A@Q1:8-10 B@Q0:10-15 A@Q1:15-29 A@Q2:29-35',
    );
  });
});

describe('Engine invariants', () => {
  const mixed = [P('P1', 0, 7, 2), P('P2', 2, 4, 1), P('P3', 4, 1, 3), P('P4', 5, 4, 2), P('P5', 20, 3, 1)];
  const algos = [
    ['FCFS', {}],
    ['SJF', {}],
    ['SRTF', {}],
    ['PRIORITY', { preemptive: false }],
    ['PRIORITY', { preemptive: true }],
    ['RR', { quantum: 3 }],
    ['MLFQ', {}],
  ] as const;

  for (const [algo, opts] of algos) {
    it(`${algo} ${JSON.stringify(opts)}: metrics are consistent`, () => {
      const r = runScheduler(algo, mixed, opts);
      const busy = r.gantt.filter((g) => g.pid).reduce((s, g) => s + g.end - g.start, 0);
      expect(busy).toBe(mixed.reduce((s, p) => s + p.burst, 0));
      expect(r.ticks).toHaveLength(r.makespan);
      for (const m of r.metrics) {
        expect(m.turnaround).toBe(m.completion - m.arrival);
        expect(m.waiting).toBe(m.turnaround - m.burst);
        expect(m.waiting).toBeGreaterThanOrEqual(0);
        expect(m.response).toBeGreaterThanOrEqual(0);
        expect(m.response).toBeLessThanOrEqual(m.waiting);
      }
      // No process runs before it arrives.
      for (const g of r.gantt) {
        if (!g.pid) continue;
        expect(g.start).toBeGreaterThanOrEqual(mixed.find((p) => p.pid === g.pid)!.arrival);
      }
    });
  }

  it('validates input', () => {
    expect(validateProcesses([])).not.toHaveLength(0);
    expect(validateProcesses([P('P1', 0, 0)])).not.toHaveLength(0);
    expect(validateProcesses([P('P1', 0, 2), P('P1', 1, 2)])).toContain('Duplicate PID "P1".');
    expect(() => fcfs([P('P1', -1, 2)])).toThrow();
  });
});
