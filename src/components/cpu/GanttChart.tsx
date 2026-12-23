import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import { useCpuStore } from '@/store/cpuStore';
import { useUiStore } from '@/store/uiStore';
import { colorForPid, withAlpha } from '@/lib/colors';
import type { GanttSegment } from '@/algorithms/cpu';

export function GanttChart() {
  const processes = useCpuStore((s) => s.processes);
  const result = useCpuStore((s) => s.result);
  const time = useCpuStore((s) => s.time);
  const seek = useCpuStore((s) => s.seek);
  const setPlaying = useUiStore((s) => s.setPlaying);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);

  if (!result || result.makespan === 0) {
    return (
      <section className="workbench-section">
        <div className="section-heading mb-2">
          <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Execution Timeline</span>
        </div>
        <p className="text-xs text-[#71717A]">Resolve process input errors to compute the schedule.</p>
      </section>
    );
  }

  const total = result.makespan;

  const executed: GanttSegment[] = [];
  for (const seg of result.gantt) {
    if (seg.start >= time) break;
    executed.push({ ...seg, end: Math.min(seg.end, time) });
  }

  const step = total <= 20 ? 1 : total <= 45 ? 2 : total <= 90 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = 0; t <= total; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] !== total) ticks.push(total);

  const currentSnap = time > 0 && time <= result.ticks.length ? result.ticks[time - 1] : null;

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setPlaying(false);
    seek(Math.round(ratio * total));
  };

  return (
    <section className="workbench-section">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="section-heading">
          <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Gantt Timeline</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="hidden text-[#71717A] sm:inline">Click bar to scrub</span>
          <span className="rounded border border-white/[0.09] bg-[#141414] px-2 py-0.5 text-[#FAFAFA]">
            t = {time} / {total}
          </span>
        </div>
      </div>

      {/* High-Contrast Gantt Track */}
      <div
        role="slider"
        aria-label="Gantt timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={time}
        tabIndex={0}
        onClick={handleBarClick}
        className="relative h-12 w-full cursor-pointer overflow-hidden rounded-md border border-white/[0.1] bg-[#101010] select-none"
      >
        {/* Subtle full-schedule ghost guide */}
        {result.gantt.map((seg, i) => {
          const left = (seg.start / total) * 100;
          const width = ((seg.end - seg.start) / total) * 100;
          const color = colorForPid(seg.pid, pids);
          return (
            <div
              key={`ghost-${i}`}
              style={{
                left: `${left}%`,
                width: `${width}%`,
                backgroundColor: seg.pid ? withAlpha(color, 0.1) : 'rgba(255,255,255,0.02)',
              }}
              className="absolute inset-y-0 border-r border-white/[0.05]"
            />
          );
        })}

        {/* Executed active blocks */}
        {executed.map((seg, i) => {
          const left = (seg.start / total) * 100;
          const width = ((seg.end - seg.start) / total) * 100;
          const color = colorForPid(seg.pid, pids);
          const wideEnough = width >= 4.5;
          return (
            <motion.div
              key={`exec-${seg.start}-${seg.pid ?? 'idle'}-${i}`}
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1, width: `${width}%` }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              title={`${seg.pid ?? 'IDLE'} [${seg.start} → ${seg.end}]${seg.queue !== undefined ? ` (Q${seg.queue})` : ''}`}
              style={{
                left: `${left}%`,
                backgroundColor: seg.pid ? color : '#18181B',
                backgroundImage: !seg.pid
                  ? 'repeating-linear-gradient(45deg, rgba(255,255,255,0.06) 0 5px, transparent 5px 10px)'
                  : undefined,
              }}
              className="absolute inset-y-1 flex flex-col items-center justify-center overflow-hidden rounded-[4px] border border-black/35"
            >
              {wideEnough && (
                <div className="flex items-baseline gap-1 px-1">
                  <span
                    className="font-mono text-[11px] font-semibold leading-none tracking-tight"
                    style={{ color: seg.pid ? '#FAFAFA' : '#71717A' }}
                  >
                    {seg.pid ?? 'IDLE'}
                  </span>
                  {seg.queue !== undefined && width >= 8.5 && (
                    <span className="font-mono text-[9px] font-medium text-white/75">Q{seg.queue}</span>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}

        {/* Precision Monochrome Playhead */}
        <motion.div
          animate={{ left: `${(time / total) * 100}%` }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] -translate-x-1/2 bg-[#FAFAFA]"
        />
      </div>

      {/* Aligned Time Ruler */}
      <div className="relative mt-1.5 h-4 w-full">
        {ticks.map((t) => (
          <span
            key={t}
            style={{ left: `${(t / total) * 100}%` }}
            className="absolute -translate-x-1/2 font-mono text-[10px] tabular-nums text-[#71717A]"
          >
            {t}
          </span>
        ))}
      </div>

      {/* Single-line Tick Telemetry */}
      <div className="mt-2.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#A1A1AA]">
        {time === 0 ? (
          <span className="text-[#71717A]">t=0 — Initial ready state. Press Run or Step to dispatch.</span>
        ) : time >= total ? (
          <span className="text-[#FAFAFA]">
            Complete at t={total} · Context switches: {result.contextSwitches} · Idle ticks: {result.idleTime}
          </span>
        ) : currentSnap ? (
          <>
            <span className="font-semibold text-[#FAFAFA]">
              t={currentSnap.time}→{currentSnap.time + 1}
            </span>
            <span className="text-[#52525B]">|</span>
            <span className="truncate">
              {currentSnap.events.length ? currentSnap.events.join(' · ') : `Executing ${currentSnap.running ?? 'IDLE'}`}
            </span>
          </>
        ) : null}
      </div>
    </section>
  );
}
