import { useMemo } from 'react';
import { AlertCircle, BookOpen, Cpu, Plus, Shuffle, Sliders, Trash2 } from 'lucide-react';
import { CPU_ALGORITHMS, type CpuAlgorithm } from '@/algorithms/cpu';
import { CPU_PRESETS, DEFAULT_CPU_PRESET } from '@/algorithms/cpu/presets';
import { MAX_PROCESSES, useCpuStore } from '@/store/cpuStore';
import { useUiStore } from '@/store/uiStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { colorForPid } from '@/lib/colors';
import { cn, toInt } from '@/lib/format';
import { GanttChart } from './GanttChart';
import { MetricsTable } from './MetricsTable';

export function CpuDashboard() {
  const processes = useCpuStore((s) => s.processes);
  const algorithm = useCpuStore((s) => s.algorithm);
  const quantum = useCpuStore((s) => s.quantum);
  const preemptive = useCpuStore((s) => s.preemptive);
  const presetId = useCpuStore((s) => s.presetId);
  const errors = useCpuStore((s) => s.errors);
  const setAlgorithm = useCpuStore((s) => s.setAlgorithm);
  const setQuantum = useCpuStore((s) => s.setQuantum);
  const setPreemptive = useCpuStore((s) => s.setPreemptive);
  const addProcess = useCpuStore((s) => s.addProcess);
  const updateProcess = useCpuStore((s) => s.updateProcess);
  const removeProcess = useCpuStore((s) => s.removeProcess);
  const loadPreset = useCpuStore((s) => s.loadPreset);
  const randomize = useCpuStore((s) => s.randomize);
  const setPlaying = useUiStore((s) => s.setPlaying);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);
  const algoInfo = CPU_ALGORITHMS.find((a) => a.id === algorithm) ?? CPU_ALGORITHMS[0];

  const stopAnd = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => {
    setPlaying(false);
    fn(...args);
  };

  return (
    <div className="flex flex-col pb-10">
      {/* 1. Algorithm Selection */}
      <section className="workbench-section">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="section-heading">
            <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Scheduling Policy</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
            {algoInfo.preemptive === 'yes'
              ? 'Preemptive'
              : algoInfo.preemptive === 'no'
                ? 'Non-Preemptive'
                : preemptive
                  ? 'Preemptive'
                  : 'Non-Preemptive'}
          </span>
        </div>

        <SegmentedControl<CpuAlgorithm>
          layoutId="cpu-algo-tab"
          fullWidth
          size="sm"
          value={algorithm}
          onChange={stopAnd(setAlgorithm)}
          options={CPU_ALGORITHMS.map((a) => ({ value: a.id, label: a.short }))}
        />

        <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">{algoInfo.description}</p>

        {/* Conditional Policy Parameters */}
        {algorithm === 'RR' && (
          <div className="mt-3.5 flex items-center justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#141414] px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[#FAFAFA]">
              <Sliders className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.5} />
              <span className="font-medium">Time Quantum (q)</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={16}
                value={quantum}
                onChange={(e) => stopAnd(setQuantum)(toInt(e.target.value, 4))}
                className="range w-24"
                aria-label="Time quantum slider"
              />
              <input
                type="number"
                min={1}
                max={50}
                value={quantum}
                onChange={(e) => stopAnd(setQuantum)(Math.max(1, toInt(e.target.value, 1)))}
                className="input h-7 w-14 text-center"
                aria-label="Time quantum value"
              />
            </div>
          </div>
        )}

        {algorithm === 'PRIORITY' && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#141414] px-3.5 py-2">
            <span className="text-xs text-[#A1A1AA]">
              Mode <span className="text-[#71717A]">(lower value = higher priority)</span>
            </span>
            <SegmentedControl<'non' | 'pre'>
              layoutId="priority-mode"
              size="sm"
              value={preemptive ? 'pre' : 'non'}
              onChange={(v) => stopAnd(setPreemptive)(v === 'pre')}
              options={[
                { value: 'non', label: 'Non-Preemptive' },
                { value: 'pre', label: 'Preemptive' },
              ]}
            />
          </div>
        )}

        {algorithm === 'MLFQ' && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-[#141414] px-3.5 py-2 font-mono text-[11px] tabular-nums text-[#E4E4E7]">
            <span className="rounded border border-white/[0.08] bg-[#0A0A0A] px-2 py-0.5">Q0 · RR q=8</span>
            <span className="text-[#52525B]">→</span>
            <span className="rounded border border-white/[0.08] bg-[#0A0A0A] px-2 py-0.5">Q1 · RR q=16</span>
            <span className="text-[#52525B]">→</span>
            <span className="rounded border border-white/[0.08] bg-[#0A0A0A] px-2 py-0.5">Q2 · FCFS</span>
          </div>
        )}
      </section>

      {/* 2. Live Gantt Chart */}
      <GanttChart />

      {/* 3. Real-Time Metrics */}
      <MetricsTable />

      {/* 4. Process Queue Editor */}
      <section className="workbench-section">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="section-heading">
            <span>Process Queue</span>
            <span className="font-mono text-[10px] tabular-nums text-[#52525B]">
              {processes.length} / {MAX_PROCESSES}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => stopAnd(loadPreset)(DEFAULT_CPU_PRESET.id)}
              className="btn h-7 px-2.5 text-[11px]"
              title="Load classic textbook process set"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
              <span>Load Textbook Preset</span>
            </button>
            <select
              aria-label="Choose CPU preset"
              value={presetId ?? ''}
              onChange={(e) => e.target.value && stopAnd(loadPreset)(e.target.value)}
              className="input h-7 w-auto max-w-[160px] py-0 text-[11px]"
            >
              <option value="" disabled>
                Presets…
              </option>
              {CPU_PRESETS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#141414]">
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => stopAnd(randomize)()}
              className="btn h-7 w-7 px-0"
              title="Randomize workload"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => stopAnd(addProcess)()}
              disabled={processes.length >= MAX_PROCESSES}
              className="btn btn-primary h-7 px-2.5 text-[11px]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Add</span>
            </button>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="mb-3.5 flex items-start gap-2 rounded-md border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" strokeWidth={1.5} />
            <ul className="list-disc space-y-0.5 pl-4">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="table-os min-w-[420px]">
            <thead>
              <tr>
                <th className="w-[26%]">PID</th>
                <th className="w-[22%]">Arrival</th>
                <th className="w-[22%]">Burst</th>
                <th className="w-[22%]">Priority</th>
                <th className="w-[8%] text-right" />
              </tr>
            </thead>
            <tbody>
              {processes.map((proc, i) => {
                const color = colorForPid(proc.pid, pids);
                return (
                  <tr key={i}>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                        <input
                          type="text"
                          value={proc.pid}
                          onChange={(e) => stopAnd(updateProcess)(i, { pid: e.target.value })}
                          className="input h-7"
                          aria-label={`PID row ${i + 1}`}
                        />
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={proc.arrival}
                        onChange={(e) => stopAnd(updateProcess)(i, { arrival: toInt(e.target.value, 0) })}
                        className={cn('input h-7', proc.arrival < 0 && 'input-error')}
                        aria-label={`Arrival ${proc.pid}`}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={proc.burst}
                        onChange={(e) => stopAnd(updateProcess)(i, { burst: toInt(e.target.value, 1) })}
                        className={cn('input h-7', proc.burst < 1 && 'input-error')}
                        aria-label={`Burst ${proc.pid}`}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={proc.priority}
                        onChange={(e) => stopAnd(updateProcess)(i, { priority: toInt(e.target.value, 1) })}
                        className="input h-7"
                        aria-label={`Priority ${proc.pid}`}
                      />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => stopAnd(removeProcess)(i)}
                        disabled={processes.length <= 1}
                        className="btn-icon btn-danger h-7 w-7"
                        title={`Delete ${proc.pid}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
