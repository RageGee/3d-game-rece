/**
 * Procedural creature renderer: ArtRecipe → 64×64 pixel sprite.
 *
 * Pure module — the raster works on plain typed arrays so it is fully unit
 * testable outside a browser; `spriteToCanvas` is a thin DOM wrapper.
 *
 * Pipeline: plan silhouette → anatomy features → patterning + shading →
 * outline → eyes. Materials: 1 body, 2 secondary, 3 hard, 4 glow.
 */
import type { ArtRecipe } from '../content/schema.ts';
import {
  at, ellipse, hexToRgb, hashStr, line, lum, MAT, mix, mulberry32, rect, rgbStr, seg, shade, tri,
  type Mask, type RGB, type SpriteBuffer,
} from './raster.ts';

export { spriteHash, type SpriteBuffer } from './raster.ts';

const W = 64;
const H = 64;

/* ------------------------------------------------------------- frame */

interface Frame {
  head: { cx: number; cy: number; r: number };
  torso: { x: number; y: number; w: number; h: number };
  eyes: 'front' | 'side';
  feet: { x: number; y: number }[];
  tailTip?: { x: number; y: number; dx: number; dy: number };
}

const underFeatures = new Set(['wings', 'mane', 'ears', 'leafEars', 'tentacles']);

/* -------------------------------------------------------------- plan */

type Rng = () => number;

function buildPlan(plan: string, m: Mask): Frame {
  switch (plan) {
    case 'quadruped': {
      ellipse(m, 32, 44, 14, 10, MAT.body);
      ellipse(m, 32, 27, 10, 9.5, MAT.body);
      seg(m, 26, 48, 25, 55, 3, MAT.body);
      seg(m, 38, 48, 39, 55, 3, MAT.body);
      ellipse(m, 25, 56, 4.5, 3, MAT.body);
      ellipse(m, 39, 56, 4.5, 3, MAT.body);
      seg(m, 45, 42, 50, 34, 2.2, MAT.body, true);
      return {
        head: { cx: 32, cy: 27, r: 9.5 }, torso: { x: 18, y: 34, w: 28, h: 22 },
        eyes: 'front', feet: [{ x: 25, y: 57 }, { x: 39, y: 57 }],
        tailTip: { x: 51, y: 33, dx: 4, dy: -4 },
      };
    }
    case 'feline': {
      ellipse(m, 32, 44, 12, 9.5, MAT.body);
      ellipse(m, 32, 27, 9, 8.5, MAT.body);
      seg(m, 27, 48, 26, 55, 2.4, MAT.body);
      seg(m, 37, 48, 38, 55, 2.4, MAT.body);
      ellipse(m, 26, 56, 4, 2.6, MAT.body);
      ellipse(m, 38, 56, 4, 2.6, MAT.body);
      seg(m, 44, 44, 52, 40, 1.8, MAT.body, true);
      return {
        head: { cx: 32, cy: 27, r: 8.5 }, torso: { x: 20, y: 35, w: 24, h: 20 },
        eyes: 'front', feet: [{ x: 26, y: 57 }, { x: 38, y: 57 }],
        tailTip: { x: 53, y: 39, dx: 4, dy: -2 },
      };
    }
    case 'biped': {
      seg(m, 28, 42, 27, 55, 3.6, MAT.body);
      seg(m, 36, 42, 37, 55, 3.6, MAT.body);
      ellipse(m, 26.5, 56, 4.6, 3, MAT.body);
      ellipse(m, 37.5, 56, 4.6, 3, MAT.body);
      ellipse(m, 32, 35, 11, 12, MAT.body);
      seg(m, 21, 30, 17, 44, 3, MAT.body);
      seg(m, 43, 30, 47, 44, 3, MAT.body);
      ellipse(m, 32, 17, 8.5, 8, MAT.body);
      return {
        head: { cx: 32, cy: 17, r: 8 }, torso: { x: 21, y: 24, w: 22, h: 24 },
        eyes: 'front', feet: [{ x: 26, y: 57 }, { x: 38, y: 57 }],
      };
    }
    case 'serpent': {
      ellipse(m, 47, 51, 9, 6.5, MAT.body, true);
      ellipse(m, 35, 47, 15, 9.5, MAT.body);
      ellipse(m, 30, 36, 12, 8, MAT.body);
      seg(m, 26, 34, 22, 25, 5.5, MAT.body);
      ellipse(m, 19, 21, 7.5, 6.5, MAT.body);
      seg(m, 52, 52, 58, 45, 2.6, MAT.body, true);
      return {
        head: { cx: 19, cy: 21, r: 6.5 }, torso: { x: 14, y: 26, w: 44, h: 30 },
        eyes: 'side', feet: [],
        tailTip: { x: 59, y: 44, dx: 4, dy: -3 },
      };
    }
    case 'avian': {
      ellipse(m, 32, 39, 11, 12, MAT.body);
      ellipse(m, 32, 22, 8, 7.5, MAT.body);
      seg(m, 29, 50, 29, 55, 1.6, MAT.body);
      seg(m, 35, 50, 35, 55, 1.6, MAT.body);
      ellipse(m, 28.5, 56, 3, 2, MAT.body);
      ellipse(m, 35.5, 56, 3, 2, MAT.body);
      return {
        head: { cx: 32, cy: 22, r: 7.5 }, torso: { x: 21, y: 27, w: 22, h: 24 },
        eyes: 'front', feet: [{ x: 28, y: 56 }, { x: 36, y: 56 }],
      };
    }
    case 'blob': {
      ellipse(m, 32, 41, 17, 14, MAT.body);
      ellipse(m, 32, 28, 11, 10, MAT.body);
      ellipse(m, 24, 53, 5, 3.4, MAT.body);
      ellipse(m, 40, 53, 5, 3.4, MAT.body);
      return {
        head: { cx: 32, cy: 28, r: 10.5 }, torso: { x: 15, y: 30, w: 34, h: 26 },
        eyes: 'front', feet: [{ x: 24, y: 55 }, { x: 40, y: 55 }],
      };
    }
    case 'insectoid': {
      ellipse(m, 32, 47, 11, 8.5, MAT.body);
      ellipse(m, 32, 34, 8.5, 7.5, MAT.body);
      ellipse(m, 32, 24, 6.5, 6, MAT.body);
      for (const [sx, y1, y2] of [[24, 37, 44], [23, 44, 51], [24, 50, 56]] as const) {
        seg(m, sx, y1, sx - 9, y2, 1.5, MAT.body);
        seg(m, 64 - sx, y1, 64 - sx + 9, y2, 1.5, MAT.body);
      }
      return {
        head: { cx: 32, cy: 24, r: 6 }, torso: { x: 20, y: 28, w: 24, h: 28 },
        eyes: 'front', feet: [],
      };
    }
    case 'aquatic': {
      ellipse(m, 55, 37, 7, 9, MAT.sec, true);
      ellipse(m, 34, 38, 17, 11, MAT.body);
      ellipse(m, 18, 36, 8.5, 7.5, MAT.body);
      tri(m, 30, 46, 26, 55, 37, 49, MAT.sec);
      tri(m, 36, 27, 40, 22, 43, 29, MAT.sec);
      return {
        head: { cx: 18, cy: 36, r: 8 }, torso: { x: 12, y: 26, w: 42, h: 24 },
        eyes: 'side', feet: [],
        tailTip: { x: 60, y: 37, dx: 5, dy: 0 },
      };
    }
    case 'draconic': {
      tri(m, 34, 24, 61, 15, 46, 44, MAT.sec, true);
      tri(m, 26, 24, 4, 16, 20, 40, MAT.sec, true);
      seg(m, 44, 44, 58, 51, 3.4, MAT.body, true);
      ellipse(m, 34, 43, 14, 11, MAT.body);
      seg(m, 26, 40, 20, 27, 5.4, MAT.body);
      ellipse(m, 17, 23, 7.5, 6.5, MAT.body);
      ellipse(m, 14, 26, 5, 3.5, MAT.body);
      seg(m, 30, 51, 30, 55, 3, MAT.body);
      seg(m, 41, 51, 41, 55, 3, MAT.body);
      ellipse(m, 29.5, 56.5, 4, 2.6, MAT.body);
      ellipse(m, 41.5, 56.5, 4, 2.6, MAT.body);
      return {
        head: { cx: 17, cy: 23, r: 7 }, torso: { x: 18, y: 32, w: 34, h: 24 },
        eyes: 'side', feet: [{ x: 30, y: 57 }, { x: 42, y: 57 }],
        tailTip: { x: 59, y: 52, dx: 4, dy: 2 },
      };
    }
    case 'plant': {
      ellipse(m, 25, 55, 5.5, 3.4, MAT.body);
      ellipse(m, 39, 55, 5.5, 3.4, MAT.body);
      ellipse(m, 32, 43, 13, 11.5, MAT.body);
      rect(m, 30, 29, 4, 8, MAT.body);
      ellipse(m, 32, 24, 8.5, 8, MAT.body);
      return {
        head: { cx: 32, cy: 24, r: 8 }, torso: { x: 19, y: 31, w: 26, h: 26 },
        eyes: 'front', feet: [{ x: 25, y: 56 }, { x: 39, y: 56 }],
      };
    }
    case 'spectral': {
      ellipse(m, 32, 34, 11, 12.5, MAT.body);
      ellipse(m, 32, 44, 7, 6.5, MAT.body);
      ellipse(m, 32, 51, 4, 4, MAT.body);
      ellipse(m, 32, 56, 2, 2, MAT.body);
      ellipse(m, 32, 25, 9.5, 8.5, MAT.body);
      return {
        head: { cx: 32, cy: 25, r: 9 }, torso: { x: 21, y: 30, w: 22, h: 24 },
        eyes: 'front', feet: [],
      };
    }
    case 'armored': {
      ellipse(m, 24, 54, 5, 4, MAT.body);
      ellipse(m, 40, 54, 5, 4, MAT.body);
      ellipse(m, 32, 43, 17, 12, MAT.body);
      ellipse(m, 32, 35, 15, 8.5, MAT.sec);
      ellipse(m, 32, 36, 7.5, 7, MAT.body);
      return {
        head: { cx: 32, cy: 36, r: 7 }, torso: { x: 15, y: 30, w: 34, h: 26 },
        eyes: 'front', feet: [{ x: 24, y: 57 }, { x: 40, y: 57 }],
      };
    }
    case 'crustacean': {
      for (const s of [-1, 1]) {
        seg(m, 32 + s * 12, 44, 32 + s * 20, 51, 1.5, MAT.body);
        seg(m, 32 + s * 10, 48, 32 + s * 17, 56, 1.5, MAT.body);
      }
      ellipse(m, 32, 45, 15, 10, MAT.body);
      ellipse(m, 32, 37, 13, 7.5, MAT.body);
      ellipse(m, 32, 36, 7, 6.5, MAT.body);
      for (const s of [-1, 1]) {
        seg(m, 32 + s * 15, 42, 32 + s * 21, 36, 2.4, MAT.body);
        ellipse(m, 32 + s * 23, 33, 5, 4.4, MAT.body);
      }
      return {
        head: { cx: 32, cy: 36, r: 6.5 }, torso: { x: 17, y: 34, w: 30, h: 24 },
        eyes: 'front', feet: [],
      };
    }
    case 'golem':
    default: {
      rect(m, 22, 47, 9, 9, MAT.body);
      rect(m, 33, 47, 9, 9, MAT.body);
      rect(m, 21, 54, 11, 4, MAT.body);
      rect(m, 32, 54, 11, 4, MAT.body);
      ellipse(m, 32, 36, 14, 14, MAT.body);
      seg(m, 18, 31, 14, 48, 4.6, MAT.body);
      seg(m, 46, 31, 50, 48, 4.6, MAT.body);
      ellipse(m, 13, 51, 5.5, 5, MAT.body);
      ellipse(m, 51, 51, 5.5, 5, MAT.body);
      rect(m, 26, 14, 12, 9, MAT.body);
      ellipse(m, 32, 15.5, 6, 4.5, MAT.body);
      return {
        head: { cx: 32, cy: 18, r: 6 }, torso: { x: 18, y: 24, w: 28, h: 26 },
        eyes: 'front', feet: [{ x: 26, y: 57 }, { x: 38, y: 57 }],
      };
    }
  }
}

/* ---------------------------------------------------------- features */

function applyFeature(id: string, f: Frame, m: Mask, rng: Rng): void {
  const { head: hd, eyes } = f;
  const side = eyes === 'side';
  const mirror = (fn: (s: number) => void): void => { fn(-1); fn(1); };
  switch (id) {
    case 'ears':
      mirror((s) => ellipse(m, hd.cx + s * hd.r * 0.72, hd.cy - hd.r * 0.8, 2.8, 3.6, MAT.body, true));
      break;
    case 'leafEars':
      mirror((s) => tri(m,
        hd.cx + s * hd.r * 0.6, hd.cy - hd.r * 0.5,
        hd.cx + s * (hd.r + 6), hd.cy - hd.r * 1.3,
        hd.cx + s * hd.r * 0.75, hd.cy - hd.r * 1.1, MAT.sec));
      break;
    case 'horns':
      mirror((s) => tri(m,
        hd.cx + s * hd.r * 0.45, hd.cy - hd.r * 0.7,
        hd.cx + s * hd.r * 0.2, hd.cy - hd.r * 2.1,
        hd.cx + s * hd.r * 0.8, hd.cy - hd.r * 0.85, MAT.hard));
      break;
    case 'tusks':
      mirror((s) => tri(m,
        hd.cx + s * hd.r * 0.5, hd.cy + hd.r * 0.4,
        hd.cx + s * hd.r * 0.85, hd.cy + hd.r * 1.6,
        hd.cx + s * hd.r * 0.75, hd.cy + hd.r * 0.5, MAT.hard));
      break;
    case 'crest':
      tri(m, hd.cx, hd.cy - hd.r * 1.7, hd.cx - 4, hd.cy - hd.r * 0.7, hd.cx + 4, hd.cy - hd.r * 0.7, MAT.sec);
      break;
    case 'plume':
      mirror((s) => tri(m,
        hd.cx + s * 1.5, hd.cy - hd.r * 0.95,
        hd.cx + s * 4.5, hd.cy - hd.r * 2.0,
        hd.cx + s * 4, hd.cy - hd.r * 0.8, MAT.sec));
      break;
    case 'mane':
      for (let a = 195; a <= 345; a += 25) {
        const rad = (a * Math.PI) / 180;
        ellipse(m, hd.cx + Math.cos(rad) * (hd.r + 1.5), hd.cy + Math.sin(rad) * (hd.r + 1.5), 3.4, 3.4, MAT.sec, true);
      }
      break;
    case 'frill':
      for (let a = 200; a <= 340; a += 28) {
        const rad = (a * Math.PI) / 180;
        const bx = hd.cx + Math.cos(rad) * hd.r * 0.85;
        const by = hd.cy + Math.sin(rad) * hd.r * 0.85;
        tri(m, bx, by,
          hd.cx + Math.cos(rad) * (hd.r + 6), hd.cy + Math.sin(rad) * (hd.r + 6),
          hd.cx + Math.cos(rad + 0.35) * hd.r * 0.8, hd.cy + Math.sin(rad + 0.35) * hd.r * 0.8, MAT.sec);
      }
      break;
    case 'spikes': {
      const t = f.torso;
      for (let i = 0; i < 5; i++) {
        const x = t.x + 3 + (i * (t.w - 6)) / 4;
        tri(m, x - 3, t.y + 3, x, t.y - 5 - (i % 2) * 2, x + 3, t.y + 3, MAT.hard);
      }
      break;
    }
    case 'wings':
      mirror((s) => {
        tri(m, hd.cx + s * 6, hd.cy + 8, hd.cx + s * 30, hd.cy + 2, hd.cx + s * 22, hd.cy + 26, MAT.sec, true);
      });
      break;
    case 'shell':
      ellipse(m, f.torso.x + f.torso.w / 2, f.torso.y + 4, f.torso.w * 0.46, 8, MAT.sec);
      break;
    case 'fin':
      tri(m, hd.cx + 2, hd.cy + hd.r * 0.2, hd.cx + 8, hd.cy - hd.r * 1.4, hd.cx + 9, hd.cy + hd.r * 0.6, MAT.sec);
      break;
    case 'whiskers':
      mirror((s) => {
        line(m, hd.cx + s * hd.r * 0.5, hd.cy + hd.r * 0.3, hd.cx + s * (hd.r + 6), hd.cy + hd.r * 0.05, MAT.sec);
        line(m, hd.cx + s * hd.r * 0.5, hd.cy + hd.r * 0.55, hd.cx + s * (hd.r + 5), hd.cy + hd.r * 0.75, MAT.sec);
      });
      break;
    case 'claws':
      for (const ft of f.feet) {
        mirror((s) => tri(m, ft.x + s * 1.5, ft.y - 3, ft.x + s * 5, ft.y, ft.x + s * 1, ft.y, MAT.hard));
      }
      break;
    case 'bladeArms':
      mirror((s) => tri(m, hd.cx + s * (f.torso.w * 0.5 + 6), f.torso.y + f.torso.h * 0.7,
        hd.cx + s * (f.torso.w * 0.5 + 13), f.torso.y + f.torso.h * 0.45,
        hd.cx + s * (f.torso.w * 0.5 + 5), f.torso.y + f.torso.h * 0.4, MAT.hard));
      break;
    case 'tailBlade':
      if (f.tailTip) {
        const tt = f.tailTip;
        tri(m, tt.x, tt.y, tt.x + tt.dx * 2.4, tt.y + tt.dy * 2.4 - 3, tt.x + tt.dx * 1.6, tt.y + tt.dy * 1.6 + 4, MAT.hard);
      }
      break;
    case 'tentacles':
      for (let i = 0; i < 4; i++) {
        const x = f.torso.x + 5 + (i * (f.torso.w - 10)) / 3;
        const yb = f.torso.y + f.torso.h;
        seg(m, x, yb - 3, x + (i % 2 ? 4 : -4), yb + 9, 2, MAT.sec, true);
      }
      break;
    case 'lantern':
      seg(m, hd.cx + hd.r, hd.cy + 1, hd.cx + hd.r + 5, hd.cy + 5, 1, MAT.sec);
      ellipse(m, hd.cx + hd.r + 7, hd.cy + 8, 3.6, 4.2, MAT.glow);
      break;
    case 'orb':
      ellipse(m, hd.cx, hd.cy - hd.r - 5, 4, 4, MAT.glow);
      break;
    case 'bulb':
      ellipse(m, hd.cx, hd.cy - hd.r + 1, 4.5, 4, MAT.sec);
      break;
    case 'bloom':
      ellipse(m, hd.cx, hd.cy - hd.r - 3, 2.6, 2.6, MAT.glow);
      for (let a = 0; a < 360; a += 72) {
        const rad = (a * Math.PI) / 180;
        ellipse(m, hd.cx + Math.cos(rad) * 4, hd.cy - hd.r - 3 + Math.sin(rad) * 4, 2.6, 2.6, MAT.sec);
      }
      ellipse(m, hd.cx, hd.cy - hd.r - 3, 2, 2, MAT.glow);
      break;
    case 'mask':
      rect(m, hd.cx - hd.r - 1, hd.cy - 2.5, hd.r * 2 + 2, 5, MAT.sec);
      break;
    case 'antennae':
      mirror((s) => {
        line(m, hd.cx + s * 2.5, hd.cy - hd.r * 0.8, hd.cx + s * (5 + rng() * 3), hd.cy - hd.r - 7, MAT.sec);
        ellipse(m, hd.cx + s * (5 + 2), hd.cy - hd.r - 8, 1.6, 1.6, MAT.glow);
      });
      break;
    case 'spout':
      line(m, hd.cx, hd.cy - hd.r, hd.cx - 3, hd.cy - hd.r - 7, MAT.sec);
      ellipse(m, hd.cx - 5, hd.cy - hd.r - 9, 2, 2, MAT.glow);
      ellipse(m, hd.cx + 1, hd.cy - hd.r - 11, 1.6, 1.6, MAT.glow);
      break;
    case 'eyesBig':
    case 'eyesGlow':
      break; // consumed by the eye pass
    default:
      break;
  }
  void side; void mirror;
}

/* ------------------------------------------------------------- color */

interface Pal {
  primary: RGB; secondary: RGB; accent: RGB; eye: RGB;
}

function patternColor(
  px: number, py: number, t: Frame, pat: string, pal: Pal, spots: { x: number; y: number; r: number }[],
): RGB {
  const primary = pal.primary;
  const secondary = pal.secondary;
  switch (pat) {
    case 'belly':
      return py > t.torso.y + t.torso.h * 0.6 ? secondary : primary;
    case 'stripes': {
      if (py >= t.torso.y && py < t.torso.y + t.torso.h) {
        const wob = Math.round(Math.sin(py * 0.55) * 1.5);
        const band = Math.floor((px + wob - t.torso.x) / 5.5);
        if (band % 2 !== 0) return secondary;
      }
      return primary;
    }
    case 'banded':
      if (py >= t.torso.y && py < t.torso.y + t.torso.h && Math.floor(py / 6.5) % 2 === 1) return secondary;
      return primary;
    case 'gradient': {
      const g = Math.max(0, Math.min(1, py / 63));
      return mix(primary, secondary, g * 0.85);
    }
    case 'spots': {
      for (const s of spots) {
        const dx = px - s.x; const dy = py - s.y;
        if (dx * dx + dy * dy <= s.r * s.r) return secondary;
      }
      return primary;
    }
    default:
      return primary;
  }
}

function rimShade(data: Uint8ClampedArray, m: Mask, i: number, x: number, y: number, style: string): void {
  if (style === 'flat') return;
  const R = style === 'hard' ? 4 : 2;
  const lightT = style === 'hard' ? 0.16 : 0.09;
  const darkT = style === 'hard' ? 0.26 : 0.13;
  let emptyUp = false; let emptyDown = false; let emptyRight = false;
  for (let d = 1; d <= R; d++) {
    if (at(m, x, y - d) === MAT.empty) emptyUp = true;
    if (at(m, x, y + d) === MAT.empty) emptyDown = true;
    if (at(m, x + d, y) === MAT.empty) emptyRight = true;
  }
  let c: RGB = [data[i], data[i + 1], data[i + 2]];
  if (emptyUp) c = mix(c, [255, 255, 255], lightT);
  if (emptyDown || emptyRight) c = mix(c, [0, 0, 0], darkT);
  data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
}

/* ------------------------------------------------------------ render */

export interface RenderOpts {
  /** 'back' omits eyes and dims slightly (player-side battle view). */
  facing?: 'front' | 'back';
}

export function renderCreature(recipe: ArtRecipe, opts: RenderOpts = {}): SpriteBuffer {
  const rng = mulberry32(recipe.seed ^ hashStr(recipe.plan));
  const pal: Pal = {
    primary: hexToRgb(recipe.palette[0] ?? '#888888'),
    secondary: hexToRgb(recipe.palette[1] ?? '#555555'),
    accent: hexToRgb(recipe.palette[2] ?? '#cccccc'),
    eye: hexToRgb(recipe.palette[3] ?? '#ffffff'),
  };
  const m: Mask = { w: W, h: H, m: new Uint8Array(W * H) };
  const frame = buildPlan(recipe.plan, m);

  // features: under-mode first so wings/mane/ears sit behind
  const feats = [...recipe.features];
  for (const f of feats) if (underFeatures.has(f)) applyFeature(f, frame, m, rng);
  for (const f of feats) if (!underFeatures.has(f)) applyFeature(f, frame, m, rng);

  // spots seeded per recipe
  const spots: { x: number; y: number; r: number }[] = [];
  if (recipe.patterning === 'spots') {
    const t = frame.torso;
    const n = 5 + Math.floor(rng() * 5);
    for (let i = 0; i < n; i++) {
      spots.push({
        x: t.x + 2 + rng() * (t.w - 4),
        y: t.y + 2 + rng() * (t.h - 4),
        r: 1.6 + rng() * 2.2,
      });
    }
  }

  const outline = shade(pal.primary, -0.6);
  const data = new Uint8ClampedArray(W * H * 4);

  // pass 1: base colours + outline
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const mat = m.m[i];
      const o = i * 4;
      if (mat === MAT.empty) {
        const touch =
          at(m, x - 1, y) !== MAT.empty || at(m, x + 1, y) !== MAT.empty ||
          at(m, x, y - 1) !== MAT.empty || at(m, x, y + 1) !== MAT.empty;
        if (touch) {
          data[o] = outline[0]; data[o + 1] = outline[1]; data[o + 2] = outline[2]; data[o + 3] = 255;
        }
        continue;
      }
      let c: RGB;
      if (mat === MAT.body) c = patternColor(x, y, frame, recipe.patterning, pal, spots);
      else if (mat === MAT.sec) c = pal.secondary;
      else if (mat === MAT.hard) c = shade(pal.secondary, -0.45);
      else c = pal.accent;
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
    }
  }

  // pass 2: rim shading
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (m.m[i] === MAT.empty) continue;
      rimShade(data, m, i * 4, x, y, recipe.shading);
      if (opts.facing === 'back') {
        const o = i * 4;
        data[o] *= 0.9; data[o + 1] *= 0.9; data[o + 2] *= 0.92;
      }
    }
  }

  // pass 3: eyes (front view: two; side: one)
  if (opts.facing !== 'back') {
    const hd = frame.head;
    const big = recipe.features.includes('eyesBig');
    const glow = recipe.features.includes('eyesGlow');
    const ew = big ? 4 : 3; const eh = big ? 5 : 4;
    const eyeDark = lum(pal.eye) < 0.3;
    const sclera = eyeDark ? ([242, 242, 246] as RGB) : shade(pal.eye, -0.45);
    const pupil = eyeDark ? shade(pal.eye, 0.75) : ([20, 20, 26] as RGB);
    const ring = glow ? pal.accent : ([20, 20, 26] as RGB);
    const drawEye = (cx: number, cy: number): void => {
      // ring
      for (let y = Math.round(cy - eh / 2) - 1; y <= Math.round(cy + eh / 2) + 1; y++) {
        for (let x = Math.round(cx - ew / 2) - 1; x <= Math.round(cx + ew / 2) + 1; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const o = (y * W + x) * 4;
          if (m.m[y * W + x] === MAT.empty) continue;
          data[o] = ring[0]; data[o + 1] = ring[1]; data[o + 2] = ring[2];
        }
      }
      // sclera + pupil
      const x0 = Math.round(cx - ew / 2); const y0 = Math.round(cy - eh / 2);
      for (let y = y0; y < y0 + eh; y++) {
        for (let x = x0; x < x0 + ew; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const o = (y * W + x) * 4;
          data[o] = sclera[0]; data[o + 1] = sclera[1]; data[o + 2] = sclera[2];
        }
      }
      const px = x0 + ew - 2; const py = y0 + eh - 2;
      if (px >= 0 && py >= 0 && px < W && py < H) {
        const o = (py * W + px) * 4;
        data[o] = pupil[0]; data[o + 1] = pupil[1]; data[o + 2] = pupil[2];
      }
    };
    if (frame.eyes === 'front') {
      const ex = Math.max(3.2, hd.r * 0.45);
      drawEye(hd.cx - ex, hd.cy + hd.r * 0.1);
      drawEye(hd.cx + ex, hd.cy + hd.r * 0.1);
    } else {
      drawEye(hd.cx - hd.r * 0.35, hd.cy - hd.r * 0.1);
    }
  }

  return { w: W, h: H, data };
}

/** DOM helper — draws a sprite buffer onto a crisp scaled canvas. */
export function spriteToCanvas(buf: SpriteBuffer, scale = 4): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const src = document.createElement('canvas');
  src.width = buf.w; src.height = buf.h;
  const sctx = src.getContext('2d');
  if (!sctx) return null;
  const img = sctx.createImageData(buf.w, buf.h);
  img.data.set(buf.data);
  sctx.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  out.width = buf.w * scale; out.height = buf.h * scale;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  out.style.imageRendering = 'pixelated';
  return out;
}

/** Convenience: colour string (used by UI chrome derived from species). */
export function paletteCss(hex: string, t = 0): string {
  return rgbStr(shade(hexToRgb(hex), t));
}
