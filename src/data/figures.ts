export interface DotGrid {
  readonly cols: number;
  readonly fullRows: number;
  readonly rest: number;
}

export function dotGrid(count: number, aspect = 4): DotGrid {
  if (count <= 0) return { cols: 0, fullRows: 0, rest: 0 };
  const cols = Math.ceil(Math.sqrt(count * aspect));
  return { cols, fullRows: Math.floor(count / cols), rest: count % cols };
}

export interface Offset {
  readonly dx: number;
  readonly dy: number;
}

export function gatherOffsets(count: number, cols: number): Offset[] {
  const rows = Math.ceil(count / cols);
  const midX = (cols - 1) / 2;
  const midY = (rows - 1) / 2;
  return Array.from({ length: count }, (_, i) => ({ dx: midX - (i % cols), dy: midY - Math.floor(i / cols) }));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function orbit(index: number, count: number, startDeg = -90): { x: number; y: number } {
  const angle = ((startDeg + (360 * index) / count) * Math.PI) / 180;
  return { x: round1(50 + 50 * Math.cos(angle)), y: round1(50 + 50 * Math.sin(angle)) };
}

export function percentOf(value: number, max: number): number {
  return max > 0 ? round1((value / max) * 100) : 0;
}

export function speedupValue(label: string): number {
  return Number.parseFloat(label) || 0;
}

export function splitList(text: string): string[] {
  return text.split(' · ').map((s) => s.trim()).filter(Boolean);
}
