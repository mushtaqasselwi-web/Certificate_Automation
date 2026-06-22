// Common id + math helpers used across engines.

let counter = 0;
export function uid(prefix = "id"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}_${counter}`;
}

export interface BBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function union(...boxes: BBox[]): BBox {
  if (boxes.length === 0) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  return boxes.reduce((acc, b) => ({
    x0: Math.min(acc.x0, b.x0),
    y0: Math.min(acc.y0, b.y0),
    x1: Math.max(acc.x1, b.x1),
    y1: Math.max(acc.y1, b.y1),
  }));
}

export function center(b: BBox) {
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
}

export function width(b: BBox) {
  return b.x1 - b.x0;
}

export function height(b: BBox) {
  return b.y1 - b.y0;
}

export function area(b: BBox) {
  return width(b) * height(b);
}

// Vertical gap between two boxes (negative => overlap).
export function vGap(a: BBox, b: BBox): number {
  if (a.y1 < b.y0) return b.y0 - a.y1;
  if (b.y1 < a.y0) return a.y0 - b.y1;
  return -Math.min(a.y1, b.y1) + Math.max(a.y0, b.y0);
}

// Horizontal gap between two boxes (negative => overlap).
export function hGap(a: BBox, b: BBox): number {
  if (a.x1 < b.x0) return b.x0 - a.x1;
  if (b.x1 < a.x0) return a.x0 - b.x1;
  return -Math.min(a.x1, b.x1) + Math.max(a.x0, b.x0);
}

// True if box a vertically overlaps box b.
export function vOverlap(a: BBox, b: BBox): boolean {
  return a.y0 < b.y1 && b.y0 < a.y1;
}

export function hOverlap(a: BBox, b: BBox): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
