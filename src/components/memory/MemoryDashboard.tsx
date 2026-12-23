import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Boxes, Cpu, LayoutGrid, RotateCcw } from 'lucide-react';
import { useUiStore, type MemoryTab } from '@/store/uiStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ContiguousPanel } from './ContiguousPanel';
import { SegmentationPanel } from './SegmentationPanel';
import { PagingPanel } from './PagingPanel';

class PanelErrorBoundary extends React.Component<
  { resetKey: string; children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="workbench-section flex flex-col items-start gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-red-300">
            <AlertTriangle className="h-4 w-4 text-red-400" strokeWidth={1.5} />
            <span>Panel render error: {this.state.error.message}</span>
          </div>
          <button type="button" onClick={() => this.setState({ error: null })} className="btn">
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function ActiveMemoryPanel({ tab }: { tab: MemoryTab }) {
  switch (tab) {
    case 'contiguous':
      return <ContiguousPanel />;
    case 'segmentation':
      return <SegmentationPanel />;
    case 'paging':
      return <PagingPanel />;
    default:
      return <ContiguousPanel />;
  }
}

export function MemoryDashboard() {
  const memoryTab = useUiStore((s) => s.memoryTab);
  const setMemoryTab = useUiStore((s) => s.setMemoryTab);

  return (
    <div className="flex flex-col pb-10">
      <div className="border-b border-white/[0.08] px-6 py-4">
        <SegmentedControl<MemoryTab>
          layoutId="memory-sub-tab"
          fullWidth
          value={memoryTab}
          onChange={setMemoryTab}
          options={[
            {
              value: 'contiguous',
              label: 'Contiguous',
              icon: <Boxes className="h-3.5 w-3.5" strokeWidth={1.5} />,
            },
            {
              value: 'segmentation',
              label: 'Segmentation',
              icon: <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} />,
            },
            {
              value: 'paging',
              label: 'Paging & TLB',
              icon: <Cpu className="h-3.5 w-3.5" strokeWidth={1.5} />,
            },
          ]}
        />
      </div>

      {/* Render active sub-tab directly without AnimatePresence mode="wait" so layoutId children never stall exit */}
      <PanelErrorBoundary resetKey={memoryTab}>
        <motion.div
          key={memoryTab}
          initial={{ opacity: 0.01, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
        >
          <ActiveMemoryPanel tab={memoryTab} />
        </motion.div>
      </PanelErrorBoundary>
    </div>
  );
}
