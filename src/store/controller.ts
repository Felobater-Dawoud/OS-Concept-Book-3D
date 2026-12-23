/**
 * Glue between the global simulation controls (Play / Pause / Step / Reset) and
 * whichever module / sub-tab is currently active.
 */
import { useCpuStore } from './cpuStore';
import { useContiguousStore } from './contiguousStore';
import { useSegStore } from './segStore';
import { usePagingStore } from './pagingStore';
import { useUiStore, type ViewKey } from './uiStore';

export function activeView(): ViewKey {
  const ui = useUiStore.getState();
  return ui.module === 'cpu' ? 'cpu' : ui.memoryTab;
}

/** Advance one step. Returns false when the active timeline is already at its end. */
export function stepActive(): boolean {
  switch (activeView()) {
    case 'cpu':
      return useCpuStore.getState().step();
    case 'contiguous':
      return useContiguousStore.getState().step();
    case 'segmentation':
      return useSegStore.getState().stepFwd();
    case 'paging':
      return usePagingStore.getState().stepFwd();
  }
}

export function backActive(): boolean {
  switch (activeView()) {
    case 'cpu':
      return useCpuStore.getState().back();
    case 'contiguous':
      return useContiguousStore.getState().back();
    case 'segmentation':
      return useSegStore.getState().back();
    case 'paging':
      return usePagingStore.getState().back();
  }
}

export function resetActive(): void {
  useUiStore.getState().setPlaying(false);
  switch (activeView()) {
    case 'cpu':
      return useCpuStore.getState().reset();
    case 'contiguous':
      return useContiguousStore.getState().reset();
    case 'segmentation':
      return useSegStore.getState().reset();
    case 'paging':
      return usePagingStore.getState().reset();
  }
}

/**
 * Called before Play. Restarts a finished timeline; for the address-translation tabs,
 * starts a new translation of the current input if none is in progress.
 */
export function prepareForPlay(): boolean {
  const view = activeView();
  if (view === 'cpu') {
    const s = useCpuStore.getState();
    if (!s.result) return false;
    if (s.time >= s.result.makespan) s.reset();
    return true;
  }
  if (view === 'contiguous') {
    const s = useContiguousStore.getState();
    if (!s.frames.length) return false;
    if (s.frame >= s.frames.length - 1) s.seek(0);
    return true;
  }
  if (view === 'segmentation') {
    const s = useSegStore.getState();
    if (!s.translation || s.step >= s.translation.steps.length - 1) s.translate();
    return true;
  }
  const s = usePagingStore.getState();
  if (!s.translation || s.step >= s.translation.steps.length - 1) s.translate();
  return true;
}

export interface Progress {
  position: number;
  length: number;
  label: string;
}

/** Reactive progress of the active timeline (for the control bar). */
export function useActiveProgress(): Progress {
  const view = useUiStore((s) => (s.module === 'cpu' ? 'cpu' : s.memoryTab));
  const cpu = [useCpuStore((s) => s.time), useCpuStore((s) => s.result?.makespan ?? 0)];
  const cont = [useContiguousStore((s) => s.frame), useContiguousStore((s) => s.frames.length)];
  const seg = [useSegStore((s) => s.step), useSegStore((s) => s.translation?.steps.length ?? 0)];
  const pag = [usePagingStore((s) => s.step), usePagingStore((s) => s.translation?.steps.length ?? 0)];

  switch (view) {
    case 'cpu':
      return { position: cpu[0], length: cpu[1], label: `t = ${cpu[0]} / ${cpu[1]}` };
    case 'contiguous':
      return { position: cont[0], length: Math.max(0, cont[1] - 1), label: `Step ${cont[0]} / ${Math.max(0, cont[1] - 1)}` };
    case 'segmentation':
      return { position: seg[0], length: Math.max(0, seg[1] - 1), label: seg[1] ? `Stage ${seg[0] + 1} / ${seg[1]}` : 'No translation' };
    case 'paging':
      return { position: pag[0], length: Math.max(0, pag[1] - 1), label: pag[1] ? `Stage ${pag[0] + 1} / ${pag[1]}` : 'No translation' };
  }
}
