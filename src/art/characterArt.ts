/**
 * Paper-doll character renderer: CharacterDef.appearance → pixel sprite
 * (32×48 walking scale) or dialogue portrait (48×48 bust).
 *
 * Pure raster like creatureArt; `spriteToCanvas` from creatureArt is reused
 * by callers for the DOM.
 */
import type { Appearance } from '../content/schema.ts';
import {
  ellipse, finalizeMask, hashStr, makeMask, mix, mulberry32, rect, seg, shade, tri,
  type Mask, type Mat, type RGB, type SpriteBuffer,
} from './raster.ts';

interface BuildSpec {
  height: number;
  torsoW: number;
  headR: number;
  legW: number;
}

const BUILDS: Record<string, BuildSpec> = {
  tall: { height: 45, torsoW: 11, headR: 7.5, legW: 3 },
  slim: { height: 43, torsoW: 9, headR: 7, legW: 3 },
  short: { height: 39, torsoW: 10, headR: 7, legW: 3 },
  stocky: { height: 42, torsoW: 13, headR: 7.5, legW: 4 },
  round: { height: 41, torsoW: 14, headR: 7.5, legW: 3 },
};

const HOODED = new Set(['robe', 'coat', 'caleche', 'brigandine']);
const SKIRT = new Set(['robe', 'dress']);
const STUDDED = new Set(['brigandine', 'leathers']);
const BELTED = new Set(['tunic', 'coat', 'leathers', 'apron', 'tabard', 'caleche']);

export interface CharacterOpts {
  mode?: 'sprite' | 'portrait';
}

/* --------------------------------------------------------------- hair */

function drawHair(mask: Mask, style: string, cx: number, cy: number, r: number, mat: Mat): void {
  const top = cy - r;
  switch (style) {
    case 'bald':
      break;
    case 'cropped':
      ellipse(mask, cx, top + 1.5, r + 0.5, r * 0.55, mat);
      break;
    case 'short':
      ellipse(mask, cx, top + 2, r + 1, r * 0.7, mat);
      rect(mask, Math.round(cx - r - 1), Math.round(cy - 2), 2, 4, mat);
      rect(mask, Math.round(cx + r - 1), Math.round(cy - 2), 2, 4, mat);
      break;
    case 'bob':
      ellipse(mask, cx, top + 2, r + 1.4, r * 0.75, mat);
      rect(mask, Math.round(cx - r - 1.5), Math.round(cy - 3), 3, Math.round(r + 3), mat);
      rect(mask, Math.round(cx + r - 1.5), Math.round(cy - 3), 3, Math.round(r + 3), mat);
      break;
    case 'long':
      ellipse(mask, cx, top + 2, r + 1.4, r * 0.75, mat);
      rect(mask, Math.round(cx - r - 1.5), Math.round(cy - 3), 3, Math.round(r + 7), mat);
      rect(mask, Math.round(cx + r - 1.5), Math.round(cy - 3), 3, Math.round(r + 7), mat);
      break;
    case 'ponytail':
      ellipse(mask, cx, top + 2, r + 1, r * 0.7, mat);
      seg(mask, cx + r, top + 2, cx + r + 4, cy + r + 4, 2, mat);
      break;
    case 'braided':
      ellipse(mask, cx, top + 2, r + 1, r * 0.7, mat);
      seg(mask, cx - r + 0.5, top + 3, cx - r - 1, cy + r + 5, 1.6, mat);
      rect(mask, Math.round(cx - r - 2), Math.round(cy + 2), 3, 1, mat);
      rect(mask, Math.round(cx - r - 2), Math.round(cy + 5), 3, 1, mat);
      break;
    case 'topknot':
      ellipse(mask, cx, top + 2, r + 1, r * 0.6, mat);
      ellipse(mask, cx, top - 3, 3, 3, mat);
      break;
    case 'wild':
      ellipse(mask, cx, top + 2.5, r + 1.2, r * 0.65, mat);
      tri(mask, cx - 4, top + 1, cx - 6, top - 5, cx - 1, top - 1, mat);
      tri(mask, cx + 2, top + 1, cx + 5, top - 6, cx + 6, top + 2, mat);
      tri(mask, cx - 1, top, cx, top - 7, cx + 2, top, mat);
      break;
    case 'mohawk':
      rect(mask, Math.round(cx - 2), Math.round(top - 5), 4, Math.round(r * 0.8) + 5, mat);
      break;
    default:
      ellipse(mask, cx, top + 2, r + 1, r * 0.65, mat);
      break;
  }
}

/* ------------------------------------------------------------- outfit */

function drawOutfit(
  mask: Mask, a: Appearance, spec: BuildSpec, cx: number, torsoTop: number, torsoH: number,
  mats: { outfit: Mat; accent: Mat; skin: Mat },
): { skirt: boolean } {
  const { outfit } = a;
  const tw = spec.torsoW;
  const skirt = SKIRT.has(outfit);
  // torso block
  if (outfit === 'round') {
    ellipse(mask, cx, torsoTop + torsoH * 0.55, tw * 0.62, torsoH * 0.55, mats.outfit);
  } else {
    rect(mask, Math.round(cx - tw / 2), torsoTop, tw, torsoH, mats.outfit);
    ellipse(mask, cx, torsoTop + 1, tw / 2, 3, mats.outfit); // shoulder rounding
  }
  // legs / skirt
  const ground = torsoTop + torsoH;
  if (skirt) {
    tri(mask, cx - tw / 2, ground - 2, cx - tw / 2 - 4, ground + Math.max(4, 47 - ground),
      cx + tw / 2 + 4, ground + Math.max(4, 47 - ground), mats.outfit);
    rect(mask, Math.round(cx - tw / 2 - 4), ground, tw + 8, Math.max(2, 44 - ground), mats.outfit);
  } else if (outfit === 'caleche' || outfit === 'coat') {
    rect(mask, Math.round(cx - tw / 2), ground - 2, tw, 6, mats.outfit);
    for (const s of [-1, 1]) {
      rect(mask, Math.round(cx + s * (tw / 2 - 2) - 1), ground, 3, 47 - ground + 1, mats.outfit);
    }
    rect(mask, Math.round(cx - 2), torsoTop, 4, torsoH + 6, mats.skin); // legs gap line
  } else {
    for (const s of [-1, 1]) {
      rect(mask, Math.round(cx + s * (tw / 2 - spec.legW / 2 - 1) - spec.legW / 2), ground - 1,
        spec.legW, Math.max(3, 46 - ground), mats.outfit);
      rect(mask, Math.round(cx + s * (tw / 2 - spec.legW / 2 - 1) - spec.legW / 2 - 1), 45,
        spec.legW + 2, 3, mats.accent); // shoes
    }
  }
  // outfit-specific decoration (as material overlay)
  switch (outfit) {
    case 'apron':
      rect(mask, Math.round(cx - tw / 2 + 2), torsoTop + Math.round(torsoH * 0.3), tw - 4,
        Math.round(torsoH * 0.7), mats.accent);
      break;
    case 'tabard':
      rect(mask, Math.round(cx - 2), torsoTop, 4, torsoH, mats.accent);
      break;
    case 'wrap':
      for (let y = torsoTop + 2; y < torsoTop + torsoH; y += 4) {
        rect(mask, Math.round(cx - tw / 2), y, tw, 2, mats.accent);
      }
      break;
    case 'brigandine':
      for (let y = torsoTop + 3; y < torsoTop + torsoH - 1; y += 4) {
        for (let x = Math.round(cx - tw / 2) + 2; x < cx + tw / 2 - 1; x += 4) {
          rect(mask, x, y, 1, 1, mats.accent);
        }
      }
      break;
    default:
      break;
  }
  if (BELTED.has(outfit)) {
    rect(mask, Math.round(cx - tw / 2), torsoTop + Math.round(torsoH * 0.62), tw, 2, mats.accent);
  }
  return { skirt };
}

/* ------------------------------------------------------------- sprite */

export function renderCharacter(a: Appearance, opts: CharacterOpts = {}): SpriteBuffer {
  const mode = opts.mode ?? 'sprite';
  const spec = BUILDS[a.build] ?? BUILDS.slim;
  const seed = hashStr(a.hair + a.outfit + a.build + a.skin + a.outfitColor + a.hairColor + a.accent);
  const rng = mulberry32(seed);
  void rng;

  const mask = makeMask(mode === 'portrait' ? 48 : 32, mode === 'portrait' ? 48 : 48);
  const cx = mask.w / 2;
  const skinRGB: RGB = (() => {
    const h = a.skin.replace('#', '');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as RGB;
  })();
  void skinRGB;

  // material slots: 1 skin, 2 outfit, 3 accent/hair? — hair wants its own mat.
  // Use: 1 skin, 2 outfit, 3 hair, 4 accent(dark accessories handled at colorize).
  const M = { skin: 1 as Mat, outfit: 2 as Mat, hair: 3 as Mat, accent: 4 as Mat };

  const hex = (s: string): RGB => {
    const h = s.replace('#', '');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as RGB;
  };
  const skin = hex(a.skin);
  const outfitC = hex(a.outfitColor);
  const hairC = hex(a.hairColor);
  const accentC = hex(a.accent);

  let head: { cx: number; cy: number; r: number };

  if (mode === 'portrait') {
    // bust: shoulders, neck, head
    const r = 10.5;
    head = { cx, cy: 19, r };
    tri(mask, 8, 47, cx - 12, 33, cx + 12, 33, M.outfit);
    rect(mask, Math.round(cx - 14), 36, 28, 12, M.outfit);
    rect(mask, Math.round(cx - 4), 28, 8, 8, M.skin); // neck
    ellipse(mask, cx, 19, r, r + 0.5, M.skin);
    drawHair(mask, a.hair, cx, 19, r, M.hair);
    // collar accent
    rect(mask, Math.round(cx - 8), 37, 16, 2, M.accent);
    if (HOODED.has(a.outfit)) {
      // hood rim behind head
      ellipse(mask, cx, 20, r + 3, r + 3.5, M.outfit, true);
      ellipse(mask, cx, 20, r - 0.5, r, M.skin, true);
      drawHair(mask, a.hair, cx, 19, r - 0.5, M.hair);
    }
  } else {
    const h = spec.height;
    const ground = 47;
    const legH = Math.round(h * 0.3);
    const torsoH = Math.round(h * 0.34);
    const torsoTop = ground - legH - torsoH + 1;
    head = { cx, cy: torsoTop - spec.headR + 3, r: spec.headR };
    const { skirt } = drawOutfit(mask, a, spec, cx, torsoTop, torsoH,
      { outfit: M.outfit, accent: M.accent, skin: M.skin });
    // arms
    const armW = a.build === 'stocky' || a.build === 'round' ? 3 : 2;
    for (const s of [-1, 1]) {
      const ax = cx + s * (spec.torsoW / 2 + armW / 2);
      rect(mask, Math.round(ax - armW / 2), torsoTop + 1, armW, Math.round(torsoH * 0.8), M.outfit);
      rect(mask, Math.round(ax - armW / 2), torsoTop + Math.round(torsoH * 0.8), armW, 3, M.skin); // hand
    }
    // neck + head
    rect(mask, Math.round(cx - 2), Math.round(head.cy + head.r - 2), 4, 5, M.skin);
    ellipse(mask, head.cx, head.cy, head.r, head.r + 0.5, M.skin);
    if (HOODED.has(a.outfit)) {
      ellipse(mask, head.cx, head.cy, head.r + 2.5, head.r + 3, M.outfit, true);
      ellipse(mask, head.cx, head.cy + 0.5, head.r - 0.5, head.r, M.skin, true);
    }
    drawHair(mask, a.hair, head.cx, head.cy, head.r, M.hair);
    if (STUDDED.has(a.outfit) && !skirt) {
      // shoulder pads
      ellipse(mask, head.cx - spec.torsoW / 2, torsoTop + 2, 3.4, 2.6, M.accent);
      ellipse(mask, head.cx + spec.torsoW / 2, torsoTop + 2, 3.4, 2.6, M.accent);
    }
  }

  // eyes + mouth (drawn as accent/dark mat pixels on the face)
  const eY = Math.round(head.cy + head.r * 0.1);
  const eD = Math.max(3, head.r * 0.42);
  if (mode === 'portrait') {
    // white sclera via emptying then recolor? simpler: dark eye pixels only
    rect(mask, Math.round(head.cx - eD - 1), eY, 3, 4, M.accent);
    rect(mask, Math.round(head.cx + eD - 1), eY, 3, 4, M.accent);
    rect(mask, Math.round(head.cx - eD), eY + 1, 1, 2, M.hair);
    rect(mask, Math.round(head.cx + eD), eY + 1, 1, 2, M.hair);
    rect(mask, Math.round(head.cx - 1), Math.round(head.cy + head.r * 0.55), 3, 1, M.hair); // mouth
  } else {
    rect(mask, Math.round(head.cx - eD), eY, 2, 2, M.accent);
    rect(mask, Math.round(head.cx + eD - 1), eY, 2, 2, M.accent);
  }

  const outline = shade(mix(outfitC, skin, 0.5), -0.62);
  const buf = finalizeMask(mask, (mat, _x, _y) => {
    switch (mat) {
      case 1: return skin;
      case 2: return outfitC;
      case 3: return hairC;
      case 4: return accentC;
      default: return skin;
    }
  }, outline);
  void hairC;
  return buf;
}

/** Convenience for DOM: cached canvas of a character. */
export function characterCanvas(a: Appearance, mode: 'sprite' | 'portrait', scale = 4): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const buf = renderCharacter(a, { mode });
  const src = document.createElement('canvas');
  src.width = buf.w; src.height = buf.h;
  const sctx = src.getContext('2d');
  if (!sctx) return null;
  const img = sctx.createImageData(buf.w, buf.h);
  img.data.set(buf.data);
  sctx.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  out.width = buf.w * scale;
  out.height = buf.h * scale;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  out.style.imageRendering = 'pixelated';
  return out;
}
