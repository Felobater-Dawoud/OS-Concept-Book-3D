import type { ReactNode } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { cn } from '@/lib/format';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <LayoutGroup id={layoutId}>
      <div
        role="tablist"
        className={cn(
          'inline-flex items-center rounded-lg border border-white/[0.08] bg-[#0F0F0F] p-0.5',
          fullWidth && 'grid w-full',
          className,
        )}
        style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors',
                size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs',
                active ? 'text-[#FAFAFA]' : 'text-[#71717A] hover:text-[#D4D4D8]',
              )}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 -z-10 rounded-md border border-white/[0.1] bg-[#1F1F22]"
                />
              )}
              {opt.icon}
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
