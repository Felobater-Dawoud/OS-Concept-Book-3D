export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '∞';
  return Number.isInteger(n) ? String(n) : n.toFixed(digits);
}

export function pct(n: number, digits = 1): string {
  return `${(n * 100).toFixed(digits)}%`;
}

export function kb(n: number): string {
  return `${n} KB`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Parse an integer from an input field; returns `fallback` for empty/invalid input. */
export function toInt(value: string, fallback = 0): number {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
}
