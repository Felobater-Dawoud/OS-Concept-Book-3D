import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, N8AO } from '@react-three/postprocessing';
import { Compass } from 'lucide-react';
import { useUiStore, useViewKey, type ViewKey } from '@/store/uiStore';
import { useCpuStore } from '@/store/cpuStore';
import { useContiguousStore } from '@/store/contiguousStore';
import { useSegStore } from '@/store/segStore';
import { usePagingStore } from '@/store/pagingStore';
import { CameraRig } from './CameraRig';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { CpuScene } from '@/components/cpu/CpuScene';
import { ContiguousScene } from '@/components/memory/ContiguousScene';
import { SegmentationScene } from '@/components/memory/SegmentationScene';
import { PagingScene } from '@/components/memory/PagingScene';

const VIEW_META: Record<ViewKey, { title: string; subtitle: string }> = {
  cpu: {
    title: 'CPU Execution Die',
    subtitle: 'Ready Queue · Silicon Core · Completed Bay',
  },
  contiguous: {
    title: 'Contiguous Physical RAM',
    subtitle: 'Modular Partitions · Splitting · Compaction',
  },
  segmentation: {
    title: 'Segmentation MMU',
    subtitle: 'Bounds Comparator (d < Limit) · Physical RAM',
  },
  paging: {
    title: 'Paging & Associative TLB',
    subtitle: 'TLB Cache · Page Table · Physical Frame Rack',
  },
};

function ActiveScene({ viewKey }: { viewKey: ViewKey }) {
  switch (viewKey) {
    case 'cpu':
      return <CpuScene />;
    case 'contiguous':
      return <ContiguousScene />;
    case 'segmentation':
      return <SegmentationScene />;
    case 'paging':
      return <PagingScene />;
  }
}

/** Local procedural studio environment fallback in case remote HDR fetch is slow/blocked. */
function StudioFallbackEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <group rotation={[-Math.PI / 3, 0, 1]}>
        <Lightformer form="rect" intensity={2.2} position={[0, 8, 4]} scale={[12, 6, 1]} color="#FFFFFF" />
        <Lightformer form="rect" intensity={1.1} position={[-8, 4, -2]} rotation={[0, Math.PI / 2, 0]} scale={[10, 4, 1]} color="#E2E8F0" />
        <Lightformer form="rect" intensity={0.9} position={[8, 3, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 4, 1]} color="#F4F4F5" />
        <Lightformer form="ring" intensity={0.7} position={[0, -5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={16} color="#27272A" />
      </group>
    </Environment>
  );
}

function LiveTelemetryBar({ viewKey }: { viewKey: ViewKey }) {
  const cpuResult = useCpuStore((s) => s.result);
  const cpuTime = useCpuStore((s) => s.time);
  const contFrames = useContiguousStore((s) => s.frames);
  const contFrame = useContiguousStore((s) => s.frame);
  const segTranslation = useSegStore((s) => s.translation);
  const segStep = useSegStore((s) => s.step);
  const pagTranslation = usePagingStore((s) => s.translation);
  const pagStep = usePagingStore((s) => s.step);

  let text = 'Idle — press Run or Step to advance hardware simulation.';
  let dot = 'bg-[#71717A]';

  if (viewKey === 'cpu' && cpuResult) {
    if (cpuTime === 0) {
      text = `${cpuResult.algorithm} ready (${cpuResult.makespan} ticks). Press Run or Step.`;
      dot = 'bg-[#A1A1AA]';
    } else if (cpuTime >= cpuResult.makespan) {
      text = `Completed ${cpuResult.metrics.length} processes at t=${cpuResult.makespan} · Avg WT ${cpuResult.averages.waiting.toFixed(2)}`;
      dot = 'bg-emerald-400';
    } else {
      const snap = cpuResult.ticks[cpuTime - 1];
      text = snap.events.length ? `t=${snap.time} · ${snap.events.join(' · ')}` : `t=${snap.time} · Running ${snap.running ?? 'IDLE'}`;
      dot = snap.running ? 'bg-[#FAFAFA]' : 'bg-amber-400';
    }
  } else if (viewKey === 'contiguous') {
    const f = contFrames[contFrame];
    if (f) {
      text = f.description;
      dot = f.kind === 'wait' ? 'bg-amber-400' : f.kind === 'compact' ? 'bg-emerald-400' : 'bg-[#FAFAFA]';
    }
  } else if (viewKey === 'segmentation') {
    if (segTranslation) {
      const st = segTranslation.steps[segStep];
      text = `${st.title} — ${st.detail}`;
      dot = !st.ok ? 'bg-red-500' : st.kind === 'result' ? 'bg-emerald-400' : 'bg-[#FAFAFA]';
    } else {
      text = 'Enter logical address <s, d> and run Translate to verify bounds check.';
    }
  } else if (viewKey === 'paging') {
    if (pagTranslation) {
      const st = pagTranslation.steps[pagStep];
      text = `${st.title} — ${st.detail}`;
      dot =
        st.kind === 'trap'
          ? 'bg-red-500'
          : st.kind === 'tlb-hit' || st.kind === 'physical'
            ? 'bg-emerald-400'
            : st.kind === 'tlb-miss' || st.kind === 'page-fault'
              ? 'bg-amber-400'
              : 'bg-[#FAFAFA]';
    } else {
      text = 'Enter (p, d) or a flat logical address to trace TLB and Page Table.';
    }
  }

  return (
    <div className="pointer-events-none flex items-center gap-2.5 rounded-md border border-white/[0.08] bg-[#0A0A0A]/85 px-3 py-1.5 backdrop-blur-md">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span className="truncate font-mono text-[11px] tabular-nums text-[#E4E4E7]">{text}</span>
    </div>
  );
}

export function Viewport3D() {
  const viewKey = useViewKey();
  const fx = useUiStore((s) => s.fx);
  const [resetSignal, setResetSignal] = useState(0);
  const meta = VIEW_META[viewKey];

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0A0A]">
      <SceneErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0.2, 5.4, 10.6], fov: 40, near: 0.1, far: 80 }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: 1.05 }}
        >
          <color attach="background" args={['#0A0A0A']} />
          <fog attach="fog" args={['#0A0A0A', 17, 36]} />

          {/* Studio Lighting Rig */}
          <ambientLight intensity={0.28} />
          <directionalLight
            position={[7, 12, 8]}
            intensity={1.35}
            color="#FFFDF9"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-camera-near={1}
            shadow-camera-far={30}
            shadow-camera-left={-10}
            shadow-camera-right={10}
            shadow-camera-top={10}
            shadow-camera-bottom={-10}
          />
          <directionalLight position={[-8, 6, -6]} intensity={0.65} color="#CBD5E1" />
          <directionalLight position={[0, 4, -10]} intensity={0.45} color="#E4E4E7" />

          {/* Studio HDRI Environment (with local studio Lightformer fallback) */}
          <Suspense fallback={<StudioFallbackEnvironment />}>
            <Environment preset="studio" environmentIntensity={0.45} />
          </Suspense>

          {/* Matte Dark Anodized-Aluminum Desk Plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.22, 0]} receiveShadow>
            <planeGeometry args={[60, 60]} />
            <meshPhysicalMaterial
              color="#0F0F11"
              metalness={0.68}
              roughness={0.48}
              clearcoat={0.06}
              clearcoatRoughness={0.5}
            />
          </mesh>

          <ContactShadows
            position={[0, -2.2, 0]}
            opacity={0.72}
            scale={24}
            blur={2.1}
            far={6.5}
            resolution={512}
            color="#000000"
          />

          <Suspense fallback={null}>
            <ActiveScene viewKey={viewKey} />
          </Suspense>

          <CameraRig viewKey={viewKey} resetSignal={resetSignal} />

          {/* Physical Ambient Occlusion (N8AO) — zero neon bloom */}
          {fx && (
            <EffectComposer multisampling={4}>
              <N8AO aoRadius={0.55} intensity={1.7} distanceFalloff={0.8} quality="medium" halfRes />
            </EffectComposer>
          )}
        </Canvas>
      </SceneErrorBoundary>

      {/* Top-Left Minimal Hardware Plate */}
      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-0.5">
        <span className="text-xs font-medium tracking-tight text-[#FAFAFA]">{meta.title}</span>
        <span className="font-mono text-[10px] text-[#71717A]">{meta.subtitle}</span>
      </div>

      {/* Top-Right Reset Camera */}
      <div className="absolute right-4 top-4">
        <button
          type="button"
          onClick={() => setResetSignal((n) => n + 1)}
          className="btn h-7 bg-[#0A0A0A]/80 px-2.5 text-[11px] backdrop-blur-md"
          title="Reset 3D camera"
        >
          <Compass className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
          <span>Reset View</span>
        </button>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <LiveTelemetryBar viewKey={viewKey} />
        </div>
        <div className="pointer-events-none hidden shrink-0 rounded-md border border-white/[0.06] bg-[#0A0A0A]/80 px-2.5 py-1.5 font-mono text-[10px] text-[#71717A] backdrop-blur-md sm:block">
          Orbit · Zoom · Hover block to inspect
        </div>
      </div>
    </div>
  );
}
