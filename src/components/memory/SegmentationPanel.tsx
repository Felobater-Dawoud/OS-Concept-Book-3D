import { useMemo } from 'react';
import { AlertOctagon, AlertTriangle, ArrowRight, BookOpen, CheckCircle2, Play, Plus, Trash2 } from 'lucide-react';
import { validateSegments } from '@/algorithms/memory';
import { useSegStore } from '@/store/segStore';
import { useUiStore } from '@/store/uiStore';
import { colorAt } from '@/lib/colors';
import { cn, toInt } from '@/lib/format';

export function SegmentationPanel() {
  const segments = useSegStore((s) => s.segments);
  const s = useSegStore((st) => st.s);
  const d = useSegStore((st) => st.d);
  const translation = useSegStore((st) => st.translation);
  const stepIdx = useSegStore((st) => st.step);
  const history = useSegStore((st) => st.history);

  const setS = useSegStore((st) => st.setS);
  const setD = useSegStore((st) => st.setD);
  const updateSegment = useSegStore((st) => st.updateSegment);
  const addSegment = useSegStore((st) => st.addSegment);
  const removeSegment = useSegStore((st) => st.removeSegment);
  const loadDefault = useSegStore((st) => st.loadDefault);
  const translate = useSegStore((st) => st.translate);
  const setPlaying = useUiStore((st) => st.setPlaying);

  const issues = useMemo(() => validateSegments(segments), [segments]);
  const visibleSteps = translation ? translation.steps.slice(0, stepIdx + 1) : [];
  const currentStep = translation ? translation.steps[stepIdx] : null;
  const isTrap = Boolean(currentStep && !currentStep.ok);

  const runAnimated = (sArg?: number, dArg?: number) => {
    translate(sArg, dArg);
    setPlaying(true);
  };

  return (
    <div className="flex flex-col">
      {/* 1. Logical Address Input */}
      <section className="workbench-section">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="section-heading">Logical Address &lt;s, d&gt;</span>
          <span className="font-mono text-[10px] text-[#71717A]">d &lt; Limit → PA = Base + d</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnimated();
          }}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]"
        >
          <div>
            <label className="field-label" htmlFor="seg-s">
              Segment # (s)
            </label>
            <input
              id="seg-s"
              type="number"
              min={0}
              max={99}
              value={s}
              onChange={(e) => setS(toInt(e.target.value, 0))}
              className="input"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="seg-d">
              Offset (d)
            </label>
            <input
              id="seg-d"
              type="number"
              min={0}
              max={99999}
              value={d}
              onChange={(e) => setD(toInt(e.target.value, 0))}
              className="input"
            />
          </div>
          <div className="flex items-end">
            <button type="submit" className="btn btn-primary w-full sm:w-auto">
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Translate</span>
            </button>
          </div>
        </form>

        {/* Quick tests */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">Test</span>
          {[
            { label: '<2, 53> Valid', s: 2, d: 53, ok: true },
            { label: '<3, 852> Valid', s: 3, d: 852, ok: true },
            { label: '<0, 1222> Trap', s: 0, d: 1222, ok: false },
            { label: '<4, 1000> Limit', s: 4, d: 1000, ok: false },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => runAnimated(q.s, q.d)}
              className="chip transition-colors hover:border-white/25 hover:bg-[#1C1C1F]"
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', q.ok ? 'bg-emerald-400' : 'bg-red-500')} />
              <span>{q.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 2. MMU Hardware Trace */}
      {translation && (
        <section className={cn('workbench-section', isTrap && 'animate-shake bg-red-500/[0.04]')}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="section-heading">MMU Hardware Trace</span>
            <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
              Stage {stepIdx + 1} / {translation.steps.length}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {visibleSteps.map((st, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex items-start gap-2.5 rounded-md border px-3 py-2 text-xs',
                  !st.ok
                    ? 'border-red-500/40 bg-red-500/10 text-red-200'
                    : st.kind === 'result'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/[0.08] bg-[#141414] text-[#E4E4E7]',
                )}
              >
                {!st.ok ? (
                  <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" strokeWidth={1.5} />
                ) : st.kind === 'result' ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={1.5} />
                ) : (
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717A]" strokeWidth={1.5} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-[#FAFAFA]">{st.title}</div>
                  <div className="font-mono text-[11px] tabular-nums opacity-85">{st.detail}</div>
                </div>
              </div>
            ))}
          </div>

          {stepIdx === translation.steps.length - 1 && (
            <div
              className={cn(
                'mt-3 rounded-md border px-3 py-2 font-mono text-xs font-semibold tabular-nums',
                translation.valid
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/50 bg-red-500/15 text-red-300',
              )}
            >
              {translation.valid
                ? `Physical Address = ${translation.segment!.base} + ${translation.d} = ${translation.physical}`
                : 'TRAP: ADDRESSING ERROR — Offset exceeds segment limit or segment does not exist.'}
            </div>
          )}
        </section>
      )}

      {/* 3. Interactive Segment Table */}
      <section className="workbench-section">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="section-heading">Segment Table (STLR = {segments.length})</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={loadDefault} className="btn h-7 px-2.5 text-[11px]">
              <BookOpen className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
              <span>Default</span>
            </button>
            <button type="button" onClick={addSegment} className="btn btn-primary h-7 px-2.5 text-[11px]">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Add</span>
            </button>
          </div>
        </div>

        {issues.length > 0 && (
          <div className="mb-3 flex items-start gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" strokeWidth={1.5} />
            <ul className="list-disc space-y-0.5 pl-4">
              {issues.map((iss, i) => (
                <li key={i}>{iss.message}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="table-os min-w-[400px]">
            <thead>
              <tr>
                <th className="w-16">Seg #</th>
                <th>Label</th>
                <th className="w-24">Limit</th>
                <th className="w-24">Base</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {segments.map((seg, i) => {
                const color = colorAt(i);
                const isActive = translation?.segment?.segment === seg.segment && stepIdx >= 2;
                return (
                  <tr key={i} className={isActive ? 'bg-white/[0.05]' : undefined}>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                        <span className="font-semibold text-[#FAFAFA]">{seg.segment}</span>
                      </div>
                    </td>
                    <td>
                      <input
                        type="text"
                        value={seg.name ?? ''}
                        onChange={(e) => updateSegment(i, { name: e.target.value })}
                        className="input h-7"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        value={seg.limit}
                        onChange={(e) => updateSegment(i, { limit: toInt(e.target.value, 100) })}
                        className="input h-7"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={seg.base}
                        onChange={(e) => updateSegment(i, { base: toInt(e.target.value, 0) })}
                        className="input h-7"
                      />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => removeSegment(i)}
                        disabled={segments.length <= 1}
                        className="btn-icon btn-danger h-7 w-7"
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

        {history.length > 0 && (
          <div className="mt-4">
            <div className="field-label">Recent Lookups</div>
            <div className="flex flex-wrap gap-1.5">
              {history.map((h, i) => (
                <span key={i} className="chip text-[10px]">
                  <span className={cn('h-1.5 w-1.5 rounded-full', h.valid ? 'bg-emerald-400' : 'bg-red-500')} />
                  &lt;{h.s},{h.d}&gt; → {h.valid ? h.physical : 'TRAP'}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
