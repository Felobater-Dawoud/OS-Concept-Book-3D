import { useMemo } from 'react';
import { Activity } from 'lucide-react';
import { useCpuStore } from '@/store/cpuStore';
import { colorForPid } from '@/lib/colors';
import { fmt, pct } from '@/lib/format';

export function MetricsTable() {
  const processes = useCpuStore((s) => s.processes);
  const result = useCpuStore((s) => s.result);
  const time = useCpuStore((s) => s.time);

  const pids = useMemo(() => processes.map((p) => p.pid), [processes]);

  if (!result) return null;

  const snap = time > 0 && time < result.makespan ? result.ticks[time - 1] : null;
  const doneSet = new Set(time >= result.makespan ? result.completionOrder : snap?.completed ?? []);

  return (
    <section className="workbench-section">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="section-heading">
          <Activity className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Performance Metrics</span>
        </div>
        <span className="font-mono text-[10px] text-[#71717A]">
          TAT = CT − AT · WT = TAT − BT · RT = 1st − AT
        </span>
      </div>

      {/* Precision Monochrome KPI Strip */}
      <div className="mb-4 grid grid-cols-2 divide-y divide-white/[0.06] overflow-hidden rounded-lg border border-white/[0.08] bg-[#141414] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        <Kpi label="Avg Wait" value={fmt(result.averages.waiting)} />
        <Kpi label="Avg Turnaround" value={fmt(result.averages.turnaround)} />
        <Kpi label="Avg Response" value={fmt(result.averages.response)} />
        <Kpi label="Ctx Switches" value={String(result.contextSwitches)} />
        <Kpi label="CPU Util" value={pct(result.cpuUtilization, 0)} />
      </div>

      {/* Tabular Per-Process Table */}
      <div className="overflow-x-auto">
        <table className="table-os">
          <thead>
            <tr>
              <th>PID</th>
              <th>State</th>
              <th className="text-right">AT</th>
              <th className="text-right">BT</th>
              <th className="text-right">CT</th>
              <th className="text-right">TAT</th>
              <th className="text-right">WT</th>
              <th className="text-right">RT</th>
            </tr>
          </thead>
          <tbody>
            {result.metrics.map((m) => {
              const color = colorForPid(m.pid, pids);
              const isRunning = snap?.running === m.pid;
              const isDone = doneSet.has(m.pid) || (time > 0 && m.completion <= time);
              const hasStarted = time > 0 && m.firstRun < time;
              const isNotArrived = time < m.arrival;

              const state = isDone
                ? { label: 'Done', dot: 'bg-emerald-400', text: 'text-[#A1A1AA]' }
                : isRunning
                  ? { label: 'Running', dot: 'bg-[#FAFAFA]', text: 'text-[#FAFAFA]' }
                  : isNotArrived
                    ? { label: 'Pending', dot: 'bg-[#3F3F46]', text: 'text-[#71717A]' }
                    : { label: 'Ready', dot: 'bg-amber-400/80', text: 'text-[#D4D4D8]' };

              return (
                <tr key={m.pid} className={isRunning ? 'bg-white/[0.04]' : undefined}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                      <span className="font-semibold text-[#FAFAFA]">{m.pid}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`inline-flex items-center gap-1.5 font-sans text-[11px] font-medium ${state.text}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${state.dot}`} />
                      {state.label}
                    </span>
                  </td>
                  <td className="text-right text-[#A1A1AA]">{m.arrival}</td>
                  <td className="text-right text-[#A1A1AA]">{m.burst}</td>
                  <td className="text-right">
                    <span className={isDone ? 'text-[#FAFAFA]' : 'text-[#52525B]'}>{m.completion}</span>
                  </td>
                  <td className="text-right">
                    <span className={isDone ? 'text-[#FAFAFA]' : 'text-[#52525B]'}>{m.turnaround}</span>
                  </td>
                  <td className="text-right">
                    <span className={isDone ? 'font-semibold text-[#FAFAFA]' : 'text-[#52525B]'}>{m.waiting}</span>
                  </td>
                  <td className="text-right">
                    <span className={hasStarted || isDone ? 'text-[#E4E4E7]' : 'text-[#52525B]'}>{m.response}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#141414]/80 font-semibold">
              <td colSpan={4} className="font-sans text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A]">
                Average ({result.metrics.length})
              </td>
              <td className="text-right text-[#FAFAFA]">{fmt(result.averages.completion)}</td>
              <td className="text-right text-[#FAFAFA]">{fmt(result.averages.turnaround)}</td>
              <td className="text-right text-[#FAFAFA]">{fmt(result.averages.waiting)}</td>
              <td className="text-right text-[#FAFAFA]">{fmt(result.averages.response)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-2.5">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#71717A]">{label}</div>
      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#FAFAFA]">{value}</div>
    </div>
  );
}
