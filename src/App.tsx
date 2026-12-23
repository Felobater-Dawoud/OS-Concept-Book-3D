import { motion } from 'framer-motion';
import { TopNav } from '@/components/layout/TopNav';
import { Viewport3D } from '@/components/scene/Viewport3D';
import { CpuDashboard } from '@/components/cpu/CpuDashboard';
import { MemoryDashboard } from '@/components/memory/MemoryDashboard';
import { useUiStore } from '@/store/uiStore';
import { usePlaybackLoop } from '@/hooks/usePlaybackLoop';

export default function App() {
  usePlaybackLoop();
  const module = useUiStore((s) => s.module);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0A0A0A] text-[#FAFAFA]">
      <TopNav />
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left/Center (55%): Studio-Grade 3D Hardware Viewport */}
        <section
          aria-label="3D Hardware Viewport"
          className="relative h-[42vh] w-full shrink-0 border-b border-white/[0.08] lg:h-full lg:w-[55%] lg:border-b-0 lg:border-r"
        >
          <Viewport3D />
        </section>

        {/* Right/Bottom (45%): Precision 2D Workbench */}
        <section
          aria-label="Simulation Controls and Analytics"
          className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-[#0A0A0A] lg:w-[45%]"
        >
          <motion.div
            key={module}
            initial={{ opacity: 0.01, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {module === 'cpu' ? <CpuDashboard /> : <MemoryDashboard />}
          </motion.div>
        </section>
      </main>
    </div>
  );
}
