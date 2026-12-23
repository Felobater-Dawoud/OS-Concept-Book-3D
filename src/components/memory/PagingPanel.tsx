import { AlertOctagon, Calculator, CheckCircle2, Flame, Play, RotateCcw, Shuffle, Zap } from 'lucide-react';
import { effectiveAccessTime } from '@/algorithms/memory';
import { usePagingStore, usePagingView } from '@/store/pagingStore';
import { useUiStore } from '@/store/uiStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { colorAt } from '@/lib/colors';
import { cn, fmt, pct, toInt } from '@/lib/format';

export function PagingPanel() {
  const view = usePagingView();
  const committed = usePagingStore((s) => s.state);
  const translation = usePagingStore((s) => s.translation);
  const stepIdx = usePagingStore((s) => s.step);
  const inputMode = usePagingStore((s) => s.inputMode);
  const p = usePagingStore((s) => s.p);
  const d = usePagingStore((s) => s.d);
  const address = usePagingStore((s) => s.address);
  const alpha = usePagingStore((s) => s.alpha);
  const mat = usePagingStore((s) => s.mat);
  const tlbTime = usePagingStore((s) => s.tlbTime);

  const setInputMode = usePagingStore((s) => s.setInputMode);
  const setP = usePagingStore((s) => s.setP);
  const setD = usePagingStore((s) => s.setD);
  const setAddress = usePagingStore((s) => s.setAddress);
  const setAlpha = usePagingStore((s) => s.setAlpha);
  const setMat = usePagingStore((s) => s.setMat);
  const setTlbTime = usePagingStore((s) => s.setTlbTime);
  const translate = usePagingStore((s) => s.translate);
  const randomAccess = usePagingStore((s) => s.randomAccess);
  const flushTlb = usePagingStore((s) => s.flushTlb);
  const resetAll = usePagingStore((s) => s.resetAll);
  const setPlaying = useUiStore((s) => s.setPlaying);

  const currentStep = translation ? translation.steps[stepIdx] : null;
  const visibleSteps = translation ? translation.steps.slice(0, stepIdx + 1) : [];
  const hl = currentStep?.highlight ?? {};

  const eat = effectiveAccessTime(alpha, mat, tlbTime);
  const overhead = mat > 0 ? (eat - mat) / mat : 0;
  const observedAlpha =
    committed.stats.accesses > 0 ? committed.stats.tlbHits / committed.stats.accesses : null;

  const runTranslate = () => {
    translate();
    setPlaying(true);
  };

  const runRandom = () => {
    randomAccess();
    setPlaying(true);
  };

  return (
    <div className="flex flex-col">
      {/* 1. Logical Address Translation */}
      <section className="workbench-section">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="section-heading">Address Translation</span>
          <SegmentedControl<'pd' | 'flat'>
            layoutId="paging-input-mode"
            size="sm"
            value={inputMode}
            onChange={setInputMode}
            options={[
              { value: 'pd', label: '(p, d)' },
              { value: 'flat', label: 'Flat Addr' },
            ]}
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runTranslate();
          }}
          className="flex flex-wrap items-end gap-2"
        >
          {inputMode === 'pd' ? (
            <>
              <div className="min-w-[90px] flex-1">
                <label className="field-label" htmlFor="pg-p">
                  Page # (0..{view.config.numPages - 1})
                </label>
                <input
                  id="pg-p"
                  type="number"
                  min={0}
                  max={view.config.numPages + 2}
                  value={p}
                  onChange={(e) => setP(toInt(e.target.value, 0))}
                  className="input"
                />
              </div>
              <div className="min-w-[100px] flex-1">
                <label className="field-label" htmlFor="pg-d">
                  Offset d (0..{view.config.pageSize - 1})
                </label>
                <input
                  id="pg-d"
                  type="number"
                  min={0}
                  max={view.config.pageSize + 100}
                  value={d}
                  onChange={(e) => setD(toInt(e.target.value, 0))}
                  className="input"
                />
              </div>
            </>
          ) : (
            <div className="min-w-[160px] flex-1">
              <label className="field-label" htmlFor="pg-flat">
                Logical Address (0..{view.config.numPages * view.config.pageSize - 1})
              </label>
              <input
                id="pg-flat"
                type="number"
                min={0}
                value={address}
                onChange={(e) => setAddress(toInt(e.target.value, 0))}
                className="input"
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Translate</span>
          </button>
          <button type="button" onClick={runRandom} className="btn w-8 px-0" title="Random logical address">
            <Shuffle className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              flushTlb();
            }}
            className="btn px-2.5 text-[11px]"
            title="Flush TLB cache"
          >
            <Flame className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
            <span>Flush</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              resetAll();
            }}
            className="btn w-8 px-0"
            title="Reset tables & free frames"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
          </button>
        </form>

        {/* Step-by-step Trace */}
        {translation && (
          <div className="mt-3.5 flex flex-col gap-1.5">
            {visibleSteps.map((st, idx) => {
              const tone =
                st.kind === 'tlb-hit' || st.kind === 'physical'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : st.kind === 'tlb-miss' || st.kind === 'page-fault'
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    : st.kind === 'trap'
                      ? 'border-red-500/45 bg-red-500/10 text-red-200'
                      : 'border-white/[0.08] bg-[#141414] text-[#E4E4E7]';
              return (
                <div key={idx} className={cn('flex items-start gap-2.5 rounded-md border px-3 py-2 text-xs', tone)}>
                  {st.kind === 'trap' ? (
                    <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" strokeWidth={1.5} />
                  ) : st.kind === 'tlb-hit' || st.kind === 'physical' ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={1.5} />
                  ) : (
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" strokeWidth={1.5} />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-[#FAFAFA]">{st.title}: </span>
                    <span className="font-mono text-[11px] tabular-nums opacity-90">{st.detail}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. TLB Cache, Free-Frame List & Page Table */}
      <section className="workbench-section">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Left column: TLB + Free Frames */}
          <div className="flex flex-col gap-5">
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="section-heading">
                  TLB Cache ({view.tlb.length}/{view.config.tlbSize})
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
                  Hits {committed.stats.tlbHits}/{committed.stats.accesses}
                </span>
              </div>
              <table className="table-os">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th>Frame</th>
                    <th className="text-right">LRU</th>
                  </tr>
                </thead>
                <tbody>
                  {view.tlb.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-3 text-center text-[#71717A]">
                        TLB empty
                      </td>
                    </tr>
                  ) : (
                    view.tlb.map((entry) => {
                      const active = hl.tlbPage === entry.page;
                      const color = colorAt(entry.page);
                      return (
                        <tr key={entry.page} className={active ? 'bg-emerald-500/10' : undefined}>
                          <td>
                            <div className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                              <span className="font-semibold text-[#FAFAFA]">P{entry.page}</span>
                            </div>
                          </td>
                          <td className="font-medium text-[#FAFAFA]">F{entry.frame}</td>
                          <td className="text-right text-[#71717A]">#{entry.lastUsed}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="section-heading">Free-Frame List</span>
                <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
                  {view.freeFrames.length} available
                </span>
              </div>
              {view.freeFrames.length === 0 ? (
                <p className="font-mono text-[11px] text-amber-300">Empty — next page fault will trap.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {view.freeFrames.map((f, idx) => (
                    <span
                      key={f}
                      className={cn('chip', idx === 0 && 'border-white/30 bg-[#1D1D20]')}
                      title={idx === 0 ? 'Next frame allocated on page fault' : undefined}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
                      F{f}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column: Page Table */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="section-heading">Page Table ({view.config.numPages})</span>
              <span className="font-mono text-[10px] tabular-nums text-[#71717A]">
                {view.config.pageSize} B/page
              </span>
            </div>
            <div className="max-h-[260px] overflow-y-auto scroll-thin">
              <table className="table-os">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th>Frame</th>
                    <th className="text-right">Valid</th>
                  </tr>
                </thead>
                <tbody>
                  {view.pageTable.map((frame, pageIdx) => {
                    const active = hl.ptPage === pageIdx;
                    const color = colorAt(pageIdx);
                    return (
                      <tr key={pageIdx} className={active ? 'bg-white/[0.06]' : undefined}>
                        <td>
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                            <span className="font-semibold text-[#FAFAFA]">P{pageIdx}</span>
                          </div>
                        </td>
                        <td className={frame !== null ? 'font-medium text-[#FAFAFA]' : 'text-[#52525B]'}>
                          {frame !== null ? `F${frame}` : '—'}
                        </td>
                        <td className="text-right">
                          <span
                            className={cn(
                              'font-mono text-[11px] font-semibold',
                              frame !== null ? 'text-emerald-400' : 'text-[#52525B]',
                            )}
                          >
                            {frame !== null ? 'v' : 'i'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Effective Access Time (EAT) Calculator */}
      <section className="workbench-section">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="section-heading">
            <Calculator className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Effective Access Time (EAT)</span>
          </div>
          {observedAlpha !== null && (
            <button
              type="button"
              onClick={() => setAlpha(Number(observedAlpha.toFixed(2)))}
              className="btn h-6 px-2 text-[10px]"
            >
              Use Observed α ({pct(observedAlpha, 0)})
            </button>
          )}
        </div>

        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex justify-between font-mono text-[11px] tabular-nums">
              <span className="text-[#A1A1AA]">TLB Hit Ratio (α)</span>
              <span className="font-semibold text-[#FAFAFA]">
                {pct(alpha, 0)} ({alpha.toFixed(2)})
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={alpha}
              onChange={(e) => setAlpha(parseFloat(e.target.value))}
              className="range"
              aria-label="TLB hit ratio alpha"
            />
          </div>

          <div>
            <div className="mb-1.5 flex justify-between font-mono text-[11px] tabular-nums">
              <span className="text-[#A1A1AA]">Memory Access Time (MAT)</span>
              <span className="font-semibold text-[#FAFAFA]">{mat} ns</span>
            </div>
            <input
              type="range"
              min={1}
              max={200}
              step={1}
              value={mat}
              onChange={(e) => setMat(toInt(e.target.value, 10))}
              className="range"
              aria-label="Memory access time"
            />
          </div>

          <div>
            <div className="mb-1.5 flex justify-between font-mono text-[11px] tabular-nums">
              <span className="text-[#A1A1AA]">TLB Lookup Time (ε)</span>
              <span className="font-semibold text-[#FAFAFA]">{tlbTime} ns</span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              step={1}
              value={tlbTime}
              onChange={(e) => setTlbTime(toInt(e.target.value, 0))}
              className="range"
              aria-label="TLB lookup time"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#141414] px-3.5 py-2.5">
            <div className="font-mono text-[11px] tabular-nums text-[#71717A]">
              {alpha.toFixed(2)}×({tlbTime}+{mat}) + {(1 - alpha).toFixed(2)}×({tlbTime}+2×{mat})
            </div>
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-sm font-semibold text-[#FAFAFA]">{fmt(eat, 2)} ns</span>
              <span className="text-[11px] text-[#71717A]">(+{pct(overhead, 1)})</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
