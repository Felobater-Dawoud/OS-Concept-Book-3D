/**
 * Core types shared by every CPU scheduling algorithm.
 *
 * Time is discrete: all arrival / burst values are non-negative integers and the
 * simulator advances in unit ticks. Tick `t` represents the interval [t, t + 1).
 */

export interface Process {
  /** Unique process identifier, e.g. "P1". */
  pid: string;
  /** Time at which the process enters the ready queue (>= 0). */
  arrival: number;
  /** Total CPU time required (>= 1). */
  burst: number;
  /** Static priority. LOWER number = HIGHER priority. */
  priority: number;
}

export type CpuAlgorithm = 'FCFS' | 'SJF' | 'SRTF' | 'PRIORITY' | 'RR' | 'MLFQ';

export interface SchedulerOptions {
  /** Round Robin time quantum (default 4). */
  quantum?: number;
  /** Priority scheduling: preemptive (true) or non-preemptive (false, default). */
  preemptive?: boolean;
  /** MLFQ quanta for Q0 and Q1. Q2 is always FCFS. Default [8, 16]. */
  mlfqQuanta?: [number, number];
}

/** A contiguous block of the Gantt chart. `pid === null` means the CPU is idle. */
export interface GanttSegment {
  pid: string | null;
  start: number;
  end: number;
  /** MLFQ only: the queue level the process was running from. */
  queue?: number;
}

export interface ProcessMetrics {
  pid: string;
  arrival: number;
  burst: number;
  priority: number;
  /** First time the process got the CPU. */
  firstRun: number;
  /** CT: time the process finished. */
  completion: number;
  /** TAT = CT - AT */
  turnaround: number;
  /** WT = TAT - BT */
  waiting: number;
  /** RT = first run - AT */
  response: number;
}

/**
 * State of the system during tick `time` (i.e. the interval [time, time + 1)),
 * captured right after the dispatcher made its decision.
 */
export interface TickSnapshot {
  time: number;
  /** Process executing during this tick (null = idle). */
  running: string | null;
  /** MLFQ: level of the running process. */
  runningQueue?: number;
  /** Ready processes (excluding the running one), in the order they will be dispatched. */
  ready: string[];
  /** MLFQ: content of each queue level (excluding the running process). */
  queues?: string[][];
  /** Processes that have not arrived yet. */
  notArrived: string[];
  /** Processes that completed at or before `time`, in completion order. */
  completed: string[];
  /** Remaining burst of every process BEFORE this tick executes. */
  remaining: Record<string, number>;
  /** RR / MLFQ: time units consumed in the current quantum, including this tick. */
  sliceUsed: number;
  /** RR / MLFQ: size of the current quantum (Infinity for FCFS levels). */
  sliceLimit?: number;
  /** Human readable events that happened at the start of / during this tick. */
  events: string[];
}

export interface ScheduleAverages {
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
}

export interface ScheduleResult {
  algorithm: CpuAlgorithm;
  gantt: GanttSegment[];
  /** Per-process metrics, in the same order as the input. */
  metrics: ProcessMetrics[];
  averages: ScheduleAverages;
  /** Number of times the dispatcher switched from one process to a different one. */
  contextSwitches: number;
  /** Time at which the last process completed. */
  makespan: number;
  idleTime: number;
  /** busy time / makespan, in [0, 1]. */
  cpuUtilization: number;
  /** processes per time unit. */
  throughput: number;
  ticks: TickSnapshot[];
  completionOrder: string[];
}
