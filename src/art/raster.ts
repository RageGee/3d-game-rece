/**
 * Shared pixel raster primitives for procedural art (creatures, characters,
 * world sprites). Pure typed-array math — safe in Node and the browser.
 */

export const W = 64; // default canvas; masks may be any size

export interface SpriteBuffer {
  w: number;
  h: number;
  /** RGBA8888 */
  data: Uint8ClampedArray;
}

export type RGB = [number, number, number];

export const MAT = { empty: 0, body: 1, sec: 2, hard: 3, glow: 4 } as const;
export type Mat = 0 | 1 | 2 | 3 | 4;

export interface Mask {
  w: number;
  h: number;
  m: Uint8Array;
}

/* ----------------------------------------------------------- colours */

export function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
export function shade(c: RGB, f: number): RGB {
  return f >= 0 ? mix(c, [255, 255, 255], f) : mix(c, [0, 0, 0], -f);
}
export function lum(c: RGB): number {
  return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
}
export function rgbStr(c: RGB): string {
  const q = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${q(c[0])},${q(c[1])},${q(c[2])})`;
}

/* ---------------------------------------------------------------- rng */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ------------------------------------------------------------- raster */

export function makeMask(w: number, h: number): Mask {
  return { w, h, m: new Uint8Array(w * h) };
}
export function set(m: Mask, x: number, y: number, mat: Mat, under = false): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= m.w || yi >= m.h) return;
  const i = yi * m.w + xi;
  if (under && m.m[i] !== MAT.empty) return;
  m.m[i] = mat;
}
export function at(m: Mask, x: number, y: number): Mat {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return MAT.empty;
  return m.m[y * m.w + x] as Mat;
}
export function ellipse(m: Mask, cx: number, cy: number, rx: number, ry: number, mat: Mat, under = false): void {
  const x0 = Math.floor(cx - rx - 1);
  const x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1);
  const y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(m, x, y, mat, under);
    }
  }
}
export function seg(
  m: Mask, x0: number, y0: number, x1: number, y1: number, r: number, mat: Mat, under = false,
): void {
  const minX = Math.floor(Math.min(x0, x1) - r - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + r + 1);
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let t = ((px - x0) * vx + (py - y0) * vy) / len2;
      t = Math.max(0, Math.min(1, t));
      const dx = px - (x0 + vx * t);
      const dy = py - (y0 + vy * t);
      if (dx * dx + dy * dy <= r * r) set(m, x, y, mat, under);
    }
  }
}
export function tri(
  m: Mask, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, mat: Mat, under = false,
): void {
  const minX = Math.floor(Math.min(ax, bx, cx));
  const maxX = Math.ceil(Math.max(ax, bx, cx));
  const minY = Math.floor(Math.min(ay, by, cy));
  const maxY = Math.ceil(Math.max(ay, by, cy));
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-6) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w0 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area;
      const w1 = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / area;
      const w2 = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / area;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) set(m, x, y, mat, under);
    }
  }
}
export function rect(m: Mask, x: number, y: number, w: number, h: number, mat: Mat, under = false): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) set(m, xx, yy, mat, under);
  }
}
export function line(m: Mask, x0: number, y0: number, x1: number, y1: number, mat: Mat): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    set(m, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), mat);
  }
}

/** Colourize a material mask into an RGBA buffer, then outline it. */
export function finalizeMask(
  m: Mask,
  colorOf: (mat: Mat, x: number, y: number) => RGB,
  outline: RGB,
): SpriteBuffer {
  const data = new Uint8ClampedArray(m.w * m.h * 4);
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x;
      const o = i * 4;
      const mat = m.m[i];
      if (mat === MAT.empty) {
        const touch =
          at(m, x - 1, y) !== MAT.empty || at(m, x + 1, y) !== MAT.empty ||
          at(m, x, y - 1) !== MAT.empty || at(m, x, y + 1) !== MAT.empty;
        if (touch) {
          data[o] = outline[0];
          data[o + 1] = outline[1];
          data[o + 2] = outline[2];
          data[o + 3] = 255;
        }
        continue;
      }
      const c = colorOf(mat as Mat, x, y);
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  }
  return { w: m.w, h: m.h, data };
}

/** Stable content hash of a rendered buffer (tests + caching). */
export function spriteHash(buf: SpriteBuffer): number {
  let h = 2166136261;
  for (let i = 3; i < buf.data.length; i += 4) {
    h ^= buf.data[i] === 0 ? 7 : (buf.data[i - 3] + buf.data[i - 2] * 3 + buf.data[i - 1] * 7);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
