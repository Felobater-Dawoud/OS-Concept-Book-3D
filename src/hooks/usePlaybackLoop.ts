import { useEffect } from 'react';
import { useUiStore } from '@/store/uiStore';
import { backActive, prepareForPlay, resetActive, stepActive } from '@/store/controller';

/**
 * Drives automatic stepping while `playing` is true, and wires global keyboard
 * shortcuts (Space = play/pause, Left/Right = step, R = reset).
 */
export function usePlaybackLoop(): void {
  const playing = useUiStore((s) => s.playing);
  const speed = useUiStore((s) => s.speed);
  const setPlaying = useUiStore((s) => s.setPlaying);

  useEffect(() => {
    if (!playing) return;
    const ms = Math.max(80, Math.round(1000 / speed));
    const id = window.setInterval(() => {
      const advanced = stepActive();
      if (!advanced) setPlaying(false);
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, setPlaying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        const currentlyPlaying = useUiStore.getState().playing;
        if (currentlyPlaying) {
          useUiStore.getState().setPlaying(false);
        } else if (prepareForPlay()) {
          useUiStore.getState().setPlaying(true);
        }
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        useUiStore.getState().setPlaying(false);
        stepActive();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        useUiStore.getState().setPlaying(false);
        backActive();
      } else if (e.key === 'r' || e.key === 'R') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          resetActive();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
