/**
 * Tiny DOM helpers shared by the game's overlay screens.
 */
import type { ArtRecipe } from '../content/schema.ts';
import { renderCreature, spriteToCanvas } from '../art/creatureArt.ts';
import type { SpriteBuffer } from '../art/raster.ts';

export function el(html: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  const node = t.content.firstElementChild;
  if (!node) throw new Error('empty template');
  return node as HTMLElement;
}

export function clear(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}



const spriteBufCache = new Map<string, SpriteBuffer>();

export function creatureSprite(recipe: ArtRecipe, facing: 'front' | 'back' = 'front'): SpriteBuffer {
  const key = `${recipe.seed}|${recipe.plan}|${recipe.features.join(',')}|${recipe.patterning}|${facing}|${recipe.palette.join('')}`;
  let buf = spriteBufCache.get(key);
  if (!buf) {
    buf = renderCreature(recipe, { facing });
    spriteBufCache.set(key, buf);
  }
  return buf;
}

export function spriteImg(recipe: ArtRecipe, facing: 'front' | 'back' = 'front', scale = 3): HTMLCanvasElement {
  const buf = creatureSprite(recipe, facing);
  const c = spriteToCanvas(buf, scale);
  if (c) return c;
  const placeholder = document.createElement('canvas');
  placeholder.width = 1;
  placeholder.height = 1;
  return placeholder;
}

export function hpBar(cur: number, max: number, cls = ''): string {
  const pct = Math.max(0, Math.min(100, (cur / Math.max(1, max)) * 100));
  const color = pct > 50 ? '#4fd97f' : pct > 20 ? '#d9c95f' : '#d95f5f';
  return `<div class="hpbar ${cls}"><div class="hpbar-fill" style="width:${pct}%;background:${color}"></div></div>`;
}

export function expBar(exp: number, next: number): string {
  const pct = Math.max(0, Math.min(100, (exp / Math.max(1, next)) * 100));
  return `<div class="xpbar"><div class="xpbar-fill" style="width:${pct}%"></div></div>`;
}

export function typeChips(types: string[], typeColors: Record<string, string>): string {
  return types
    .map((t) => `<span class="chip" style="background:${typeColors[t] ?? '#666'}">${t}</span>`)
    .join('');
}
