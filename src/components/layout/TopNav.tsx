import { Cpu, Layers, Pause, Play, RotateCcw, SkipBack, SkipForward, SlidersHorizontal } from 'lucide-react';
import { useUiStore, type ModuleId } from '@/store/uiStore';
import { backActive, prepareForPlay, resetActive, stepActive, useActiveProgress } from '@/store/controller';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cn } from '@/lib/format';

export function TopNav() {
  const module = useUiStore((s) => s.module);
  const setModule = useUiStore((s) => s.setModule);
  const playing = useUiStore((s) => s.playing);
  const setPlaying = useUiStore((s) => s.setPlaying);
  const speed = useUiStore((s) => s.speed);
  const setSpeed = useUiStore((s) => s.setSpeed);
  const fx = useUiStore((s) => s.fx);
  const toggleFx = useUiStore((s) => s.toggleFx);
  const progress = useActiveProgress();

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else if (prepareForPlay()) {
      setPlaying(true);
    }
  };

  const handleStep = () => {
    setPlaying(false);
    if (!stepActive()) {
      const ui = useUiStore.getState();
      if (ui.module === 'memory' && (ui.memoryTab === 'segmentation' || ui.memoryTab === 'paging')) {
        prepareForPlay();
      }
    }
  };

  const handleBack = () => {
    setPlaying(false);
    backActive();
  };

  return (
    <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0A0A0A] px-5">
      {/* Brand + Module Switcher */}
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.12] bg-[#141414]">
            <Cpu className="h-3.5 w-3.5 text-[#FAFAFA]" strokeWidth={1.5} />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-[13px] font-semibold tracking-tight text-[#FAFAFA]">OS Lab</span>
            <span className="font-mono text-[10px] font-medium tracking-wider text-[#71717A]">3D</span>
          </div>
        </div>

        <div className="h-4 w-px bg-white/[0.08]" />

        <SegmentedControl<ModuleId>
          layoutId="top-module-tab"
          value={module}
          onChange={setModule}
          options={[
            {
              value: 'cpu',
              label: 'CPU Scheduling',
              icon: <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} />,
            },
            {
              value: 'memory',
              label: 'Main Memory',
              icon: <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />,
            },
          ]}
        />
      </div>

      {/* Compact Hardware Transport Bar */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#141414] p-0.5">
          <button
            type="button"
            onClick={handleBack}
            title="Step Back (←)"
            className="btn-icon h-7 w-7"
          >
            <SkipBack className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            title={playing ? 'Pause (Space)' : 'Play (Space)'}
            className={cn(
              'mx-0.5 inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
              playing
                ? 'bg-[#262629] text-[#FAFAFA] hover:bg-[#303036]'
                : 'bg-[#FAFAFA] text-[#0A0A0A] hover:bg-[#E4E4E7]',
            )}
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{playing ? 'Pause' : 'Run'}</span>
          </button>

          <button
            type="button"
            onClick={handleStep}
            title="Next Tick / Step (→)"
            className="btn-icon h-7 w-7"
          >
            <SkipForward className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />

          <button
            type="button"
            onClick={resetActive}
            title="Reset Simulation (R)"
            className="btn-icon h-7 w-7"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Speed Control */}
        <div className="hidden items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#141414] px-3 py-1.5 sm:flex">
          <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#71717A]">Rate</span>
          <input
            type="range"
            min={0.25}
            max={6}
            step={0.25}
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            className="range w-16"
            aria-label="Simulation speed"
          />
          <span className="w-8 text-right font-mono text-[11px] font-medium tabular-nums text-[#FAFAFA]">
            {speed.toFixed(2).replace(/\.00$/, '')}×
          </span>
        </div>

        {/* Tick / Progress Telemetry */}
        <div className="hidden items-center gap-2 rounded-lg border border-white/[0.08] bg-[#141414] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#A1A1AA] md:flex">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full transition-colors',
              playing ? 'bg-emerald-400' : 'bg-[#52525B]',
            )}
          />
          <span className="text-[#FAFAFA]">{progress.label}</span>
        </div>

        {/* Ambient Occlusion Toggle */}
        <button
          type="button"
          onClick={toggleFx}
          title={fx ? 'Disable N8AO Ambient Occlusion' : 'Enable N8AO Ambient Occlusion'}
          className={cn(
            'btn h-8 px-2.5 font-mono text-[11px]',
            fx ? 'border-white/[0.18] bg-[#1D1D20] text-[#FAFAFA]' : 'text-[#71717A]',
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden xl:inline">AO</span>
        </button>
      </div>
    </header>
  );
}
