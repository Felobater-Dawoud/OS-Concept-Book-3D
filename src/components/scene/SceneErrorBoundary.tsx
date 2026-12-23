import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  error: Error | null;
}

export class SceneErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#0A0A0A] p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#141414] text-[#A1A1AA]">
            <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div className="max-w-sm space-y-1">
            <h3 className="text-xs font-semibold text-[#FAFAFA]">3D Viewport Unavailable</h3>
            <p className="text-xs text-[#71717A]">
              WebGL context could not initialize ({this.state.error.message}). All 2D simulation controls remain active.
            </p>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="btn"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Retry Viewport
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
