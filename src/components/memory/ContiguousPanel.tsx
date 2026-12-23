import { useMemo } from 'react';
import { AlertCircle, AlertTriangle, BookOpen, Minimize2, Plus, Trash2, Unlock } from 'lucide-react';
import {
  CONTIGUOUS_PRESETS,
  STRATEGY_LABEL,
  fragmentationStats,
  type FitStrategy,
  type PartitionMode,
} from '@/algorithms/memory';
import { MAX_MEM_PROCESSES, MAX_PARTITIONS, useContiguousStore } from '@/store/contiguousStore';
import { useUiStore } from '@/store/uiStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { colorForPid } from '@/lib/colors';
import { kb, pct, toInt } from '@/lib/format';

export function ContiguousPanel() {
  const partitions = useContiguousStore((s) => s.partitions);
  const processes = useContiguousStore((s) => s.processes);
  const strategy = useContiguousStore((s) => s.strategy);
  const mode = useContiguousStore((s) => s.mode);
  const frames = useContiguousStore((s) => s.frames);
  const frameIdx = useContiguousStore((s) => s.frame);
  const errors = useContiguousStore((s) => s.errors);

  const setStrategy = useContiguousStore((s) => s.setStrategy);
  const setMode = useContiguousStore((s) => s.setMode);
  const updatePartition = useContiguousStore((s) => s.updatePartition);
  const addPartition = useContiguousStore((s) => s.addPartition);
  const removePartition = useContiguousStore((s) => s.removePartition);
  const updateProcess = useContiguousStore((s) => s.updateProcess);
  const addProcess = useContiguousStore((s) => s.addProcess);
  const removeProcess = useContiguousStore((s) => s.removeProcess);
  const loadPreset = useContiguousStore((s) => s.loadPreset);
  const compactNow = useContiguousStore((s) => s.compactNow);
  const releaseProcess = useContiguousStore((s) => s.releaseProcess);
  const seek = useContiguousStore((s) => s.seek);
  const setPlaying = useUiStore((s) => s.setPlaying);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);
  const current = frames[frameIdx];
  const stats = useMemo(
    () => (current ? fragmentationStats(current.blocks, current.waiting) : null),
    [current],
  );
  const allocated = useMemo(
    () => (current ? current.blocks.filter((b) => b.kind === 'allocated') : []),
    [current],
  );

  const stopAnd = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => {
    setPlaying(false);
    fn(...args);
  };

  const canCompact = mode === 'variable' && (stats?.holes ?? 0) > 1;

  return (
    <div className="flex flex-col">
      {/* 1. Strategy, Mode & Compaction */}
      <section className="workbench-section">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="section-heading">Allocation Policy</span>
          <SegmentedControl<PartitionMode>
            layoutId="contiguous-mode"
            size="sm"
            value={mode}
            onChange={stopAnd(setMode)}
            options={[
              { value: 'variable', label: 'Variable' },
              { value: 'fixed', label: 'Fixed' },
            ]}
          />
        </div>

        <SegmentedControl<FitStrategy>
          layoutId="contiguous-strategy"
          fullWidth
          size="sm"
          value={strategy}
          onChange={stopAnd(setStrategy)}
          options={[
            { value: 'first', label: STRATEGY_LABEL.first },
            { value: 'best', label: STRATEGY_LABEL.best },
            { value: 'worst', label: STRATEGY_LABEL.worst },
          ]}
        />

        {/* Actions */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stopAnd(compactNow)()}
            disabled={!canCompact}
            title={
              mode === 'fixed'
                ? 'Compaction requires variable partitioning'
                : (stats?.holes ?? 0) <= 1
                  ? 'Free space is already contiguous'
                  : 'Merge all free holes into one contiguous block'
            }
            className="btn btn-primary h-7 px-3 text-[11px]"
          >
            <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Compact Memory</span>
          </button>

          <div className="flex items-center gap-2">
            <BookOpen className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.5} />
            <select
              aria-label="Load contiguous memory preset"
              onChange={(e) => e.target.value && stopAnd(loadPreset)(e.target.value)}
              defaultValue="textbook"
              className="input h-7 w-auto py-0 text-[11px]"
            >
              {CONTIGUOUS_PRESETS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#141414]">
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Timeline Scrubber */}
        {frames.length > 1 && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#71717A]">
              <span>
                Step {frameIdx} / {frames.length - 1}
              </span>
              <span className="uppercase">{current?.kind}</span>
            </div>
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={frameIdx}
              onChange={(e) => stopAnd(seek)(toInt(e.target.value, 0))}
              className="range"
              aria-label="Allocation timeline step"
            />
            <p className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">{current?.description}</p>
          </div>
        )}
      </section>

      {/* 2. Memory & Fragmentation Telemetry */}
      {stats && (
        <section className="workbench-section">
          <div className="mb-3 flex items-center justify-between">
            <span className="section-heading">Fragmentation Telemetry</span>
            <span className="font-mono text-[11px] tabular-nums text-[#FAFAFA]">
              Utilization {pct(stats.utilization, 1)}
            </span>
          </div>

          <div className="grid grid-cols-2 divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-[#141414] sm:grid-cols-3 sm:divide-x">
            <StatCell label="Used / Total" value={`${stats.used} / ${stats.total} KB`} />
            <StatCell label="Free Space" value={`${kb(stats.free)} (${stats.holes})`} />
            <StatCell label="Largest Hole" value={kb(stats.largestHole)} />
            <StatCell
              label="Internal Frag"
              value={kb(stats.internal)}
              tone={stats.internal > 0 ? 'warn' : 'normal'}
            />
            <StatCell
              label="External Frag"
              value={stats.external > 0 ? kb(stats.external) : '0 KB'}
              tone={stats.external > 0 ? 'warn' : 'normal'}
            />
            <StatCell label="Frag Index" value={pct(stats.externalIndex, 0)} />
          </div>

          {/* Waiting Processes */}
          {current && current.waiting.length > 0 && (
            <div className="mt-3.5 rounded-md border border-amber-500/30 bg-amber-500/[0.07] px-3 py-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.5} />
                <span>Waiting Processes — Insufficient Contiguous Hole</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {current.waiting.map((w) => (
                  <span key={w.pid} className="chip border-amber-500/30 bg-[#0A0A0A] text-amber-200">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: colorForPid(w.pid, pids) }}
                    />
                    {w.pid} · {kb(w.size)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Allocated Blocks (Click to Release) */}
          {allocated.length > 0 && (
            <div className="mt-3.5">
              <div className="field-label">Allocated Blocks (click to free & coalesce)</div>
              <div className="flex flex-wrap gap-1.5">
                {allocated.map((b) => {
                  const color = colorForPid(b.pid, pids);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => b.pid && stopAnd(releaseProcess)(b.pid)}
                      className="chip transition-colors hover:border-white/25 hover:bg-[#1C1C1F]"
                      title={`Release ${b.pid} (${b.size} KB @ ${b.start})`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      <span>{b.pid}</span>
                      <span className="text-[10px] text-[#71717A]">@{b.start}</span>
                      <Unlock className="h-3 w-3 text-[#71717A]" strokeWidth={1.5} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Partitions & Incoming Processes Configuration */}
      <section className="workbench-section">
        {errors.length > 0 && (
          <div className="mb-4 flex items-start gap-2 rounded-md border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" strokeWidth={1.5} />
            <ul className="list-disc space-y-0.5 pl-4">
              {errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Memory Holes */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="section-heading">
                Partitions ({partitions.length}/{MAX_PARTITIONS})
              </span>
              <button
                type="button"
                onClick={() => stopAnd(addPartition)()}
                disabled={partitions.length >= MAX_PARTITIONS}
                className="btn h-6 px-2 text-[11px]"
              >
                <Plus className="h-3 w-3" strokeWidth={1.5} />
                <span>Add</span>
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {partitions.map((size, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-7 font-mono text-[11px] tabular-nums text-[#71717A]">H{i + 1}</span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={size}
                    onChange={(e) => stopAnd(updatePartition)(i, toInt(e.target.value, 100))}
                    className="input h-7 flex-1"
                  />
                  <span className="font-mono text-[10px] text-[#71717A]">KB</span>
                  <button
                    type="button"
                    onClick={() => stopAnd(removePartition)(i)}
                    disabled={partitions.length <= 1}
                    className="btn-icon btn-danger h-7 w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Incoming Processes */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="section-heading">
                Processes ({processes.length}/{MAX_MEM_PROCESSES})
              </span>
              <button
                type="button"
                onClick={() => stopAnd(addProcess)()}
                disabled={processes.length >= MAX_MEM_PROCESSES}
                className="btn h-6 px-2 text-[11px]"
              >
                <Plus className="h-3 w-3" strokeWidth={1.5} />
                <span>Add</span>
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {processes.map((proc, i) => {
                const color = colorForPid(proc.pid, pids);
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <input
                      type="text"
                      value={proc.pid}
                      onChange={(e) => stopAnd(updateProcess)(i, { pid: e.target.value })}
                      className="input h-7 w-14"
                    />
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={proc.size}
                      onChange={(e) => stopAnd(updateProcess)(i, { size: toInt(e.target.value, 64) })}
                      className="input h-7 flex-1"
                    />
                    <span className="font-mono text-[10px] text-[#71717A]">KB</span>
                    <button
                      type="button"
                      onClick={() => stopAnd(removeProcess)(i)}
                      disabled={processes.length <= 1}
                      className="btn-icon btn-danger h-7 w-7"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCell({
  label,
  value,
  tone = 'normal',
}: {
  label: string;
  value: string;
  tone?: 'normal' | 'warn';
}) {
  return (
    <div className="px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#71717A]">{label}</div>
      <div
        className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
          tone === 'warn' ? 'text-amber-300' : 'text-[#FAFAFA]'
        }`}
      >
        {value}
      </div>
    </div>
  );
}
