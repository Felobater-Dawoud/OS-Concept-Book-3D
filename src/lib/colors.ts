/**
 * Muted architectural / anodized aluminum color palette used strictly to
 * differentiate individual processes, memory segments, and pages.
 * All UI chrome remains monochrome (#0A0A0A, #141414, #FAFAFA, #71717A).
 */
export const PALETTE = [
  '#5E8AD6', // Anodized Cobalt
  '#4E9A7A', // Sage Titanium
  '#D0884A', // Warm Brass / Terracotta
  '#9079C4', // Muted Iris
  '#C46C7C', // Dusty Rose Alloy
  '#5596A1', // Slate Teal
  '#A59B58', // Olive Brass
  '#7D8AD4', // Steel Periwinkle
  '#C17A5A', // Muted Copper
  '#6A9A6C', // Moss Anodized
  '#A4769E', // Matte Plum
  '#7B8B99', // Gunmetal Blue
];

/** Restrained hardware & semantic indicators. */
export const COLORS = {
  ink: '#FAFAFA',
  muted: '#71717A',
  graphite: '#141414',
  aluminum: '#2A2A2E',
  ok: '#4ADE80',
  warn: '#EAB308',
  fault: '#EF4444',
  idle: '#27272A',
  free: '#1A1A1E',
};

export function colorAt(index: number): string {
  return PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

/** Stable architectural color for a PID given the ordered list of PIDs. */
export function colorForPid(pid: string | null | undefined, pids: string[]): string {
  if (!pid) return COLORS.idle;
  const i = pids.indexOf(pid);
  return i === -1 ? COLORS.muted : colorAt(i);
}

/** Hex color → rgba string with alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
