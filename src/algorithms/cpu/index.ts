import { fcfs } from './fcfs';
import { sjf } from './sjf';
import { srtf } from './srtf';
import { priority } from './priority';
import { roundRobin } from './roundRobin';
import { mlfq } from './mlfq';
import type { CpuAlgorithm, Process, ScheduleResult, SchedulerOptions } from './types';

export * from './types';
export { validateProcesses, comparePid } from './engine';
export { fcfs, sjf, srtf, priority, roundRobin, mlfq };

export interface AlgorithmInfo {
  id: CpuAlgorithm;
  short: string;
  name: string;
  preemptive: 'yes' | 'no' | 'optional';
  description: string;
}

export const CPU_ALGORITHMS: AlgorithmInfo[] = [
  {
    id: 'FCFS',
    short: 'FCFS',
    name: 'First-Come, First-Served',
    preemptive: 'no',
    description: 'Processes run in order of arrival until completion. Simple, but short jobs can wait behind long ones (convoy effect).',
  },
  {
    id: 'SJF',
    short: 'SJF',
    name: 'Shortest-Job-First',
    preemptive: 'no',
    description: 'When the CPU is free, the ready process with the smallest burst runs to completion. Optimal average waiting time among non-preemptive policies.',
  },
  {
    id: 'SRTF',
    short: 'SRTF',
    name: 'Shortest-Remaining-Time-First',
    preemptive: 'yes',
    description: 'Preemptive SJF: a newly arrived process preempts the running one if its burst is strictly shorter than the remaining time.',
  },
  {
    id: 'PRIORITY',
    short: 'Priority',
    name: 'Priority Scheduling',
    preemptive: 'optional',
    description: 'The process with the highest priority (LOWEST number) runs first. Can be preemptive or non-preemptive.',
  },
  {
    id: 'RR',
    short: 'RR',
    name: 'Round Robin',
    preemptive: 'yes',
    description: 'Each process gets at most q time units, then goes to the tail of the FIFO ready queue.',
  },
  {
    id: 'MLFQ',
    short: 'MLFQ',
    name: 'Multilevel Feedback Queue',
    preemptive: 'yes',
    description: 'Q0: RR q=8 → Q1: RR q=16 → Q2: FCFS. New processes enter Q0; using a full quantum demotes a process; higher queues preempt lower ones.',
  },
];

/** Single entry point used by the UI. */
export function runScheduler(
  algorithm: CpuAlgorithm,
  processes: Process[],
  options: SchedulerOptions = {},
): ScheduleResult {
  switch (algorithm) {
    case 'FCFS':
      return fcfs(processes);
    case 'SJF':
      return sjf(processes);
    case 'SRTF':
      return srtf(processes);
    case 'PRIORITY':
      return priority(processes, options.preemptive ?? false);
    case 'RR':
      return roundRobin(processes, options.quantum ?? 4);
    case 'MLFQ':
      return mlfq(processes, options.mlfqQuanta ?? [8, 16]);
  }
}
