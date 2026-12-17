/**
 * Orthographic pixel world renderer: draws the overworld (biome tiles,
 * roads, towns, POIs, gather nodes) and town maps (buildings, stations,
 * NPCs) on a 480×270 buffer that CSS scales up with nearest-neighbour.
 */
import type { Appearance } from '../content/schema.ts';
import type { ContentDB } from '../game/content.ts';
import type { GameState } from '../game/state.ts';
import { WorldGen } from '../world/worldgen.ts';
import { renderCharacter } from '../art/characterArt.ts';
import { spriteToCanvas } from '../art/creatureArt.ts';
import { spriteHash } from '../art/raster.ts';

export const VIEW_W = 480;
export const VIEW_H = 270;
export const TILE = 16;

export interface NpcDraw {
  x: number;
  y: number;
  appearance: Appearance;
  name: string;
}

interface DrawOpts {
  state: GameState;
  camX: number;
  camY: number;
  player: { x: number; y: number; facing: string; step: number };
  npcs: NpcDraw[];
  time: number;
  interactHint?: string | null;
}

const OCEAN_GROUND = ['#1d3d5f', '#21456b', '#193553', '#275378'];
const ROAD_COLOR = '#8a7a55';

const BUILDING_COLORS: Record<string, [string, string]> = {
  house: ['#8d7b64', '#5d4a38'],
  cottage: ['#7f8a64', '#565f42'],
  shop: ['#7a6f8d', '#544a66'],
  guild: ['#8d7464', '#66463c'],
  tower: ['#6f6f8d', '#4a4a66'],
  hall: ['#8d6464', '#664444'],
  stable: ['#8a7a55', '#5f5340'],
  shrine: ['#6f8d84', '#47615b'],
};

const STATION_GLYPHS: Record<string, [string, string]> = {
  heal: ['#3fbf7f', '✚'],
  storage: ['#b08d57', '▣'],
  questBoard: ['#d9a441', '❗'],
  travel: ['#5f9fd9', '➜'],
  workbench: ['#c98d4f', '🔨'],
  kitchen: ['#d97a5f', '♨'],
  forge: ['#d95f4f', '⚒'],
  alchemyTable: ['#9f5fd9', '⚗'],
  loom: ['#d95fb5', '▤'],
  campfire: ['#e0913f', '▲'],
};

const POI_COLORS: Record<string, string> = {
  rift: '#b45fd9',
  gate: '#d94f8d',
  shrine: '#5fd9a4',
  landmark: '#d9c95f',
  vault: '#5f9fd9',
};

export class WorldView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly spriteCache = new Map<string, HTMLCanvasElement | null>();
  private readonly gen: WorldGen;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly db: ContentDB,
    state0: { seed: number; size: number },
  ) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    const w = db.world;
    this.gen = new WorldGen(
      state0.seed,
      state0.size,
      w.towns.map((t) => ({ x: t.x, y: t.y, radius: t.radius, biome: t.biome })),
      w.roads.map((r) => {
        const a = w.towns.find((t) => t.id === r.from);
        const b = w.towns.find((t) => t.id === r.to);
        return { ax: a?.x ?? 0, ay: a?.y ?? 0, bx: b?.x ?? 0, by: b?.y ?? 0 };
      }),
    );
  }

  worldGen(): WorldGen {
    return this.gen;
  }

  private sprite(ap: Appearance): HTMLCanvasElement | null {
    const key = String(spriteHash(renderCharacter(ap)));
    if (!this.spriteCache.has(key)) {
      this.spriteCache.set(key, spriteToCanvas(renderCharacter(ap), 1));
    }
    return this.spriteCache.get(key) ?? null;
  }

  draw(opts: DrawOpts): void {
    const { ctx } = this;
    const { state, camX, camY, player, time } = opts;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0c1420';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const t0x = Math.floor(camX - VIEW_W / TILE / 2) - 1;
    const t0y = Math.floor(camY - VIEW_H / TILE / 2) - 1;
    const t1x = t0x + Math.ceil(VIEW_W / TILE) + 3;
    const t1y = t0y + Math.ceil(VIEW_H / TILE) + 3;

    if (state.mode === 'town' && state.town) {
      this.drawTownGround(state, camX, camY, t0x, t0y, t1x, t1y, time);
    } else {
      this.drawWorldGround(state, camX, camY, t0x, t0y, t1x, t1y, time);
    }

    // POI markers (world only)
    if (state.mode === 'world') {
      for (const p of this.db.world.pois) {
        if (p.x < t0x || p.x > t1x || p.y < t0y || p.y > t1y) continue;
        const sx = Math.round((p.x - camX) * TILE + VIEW_W / 2);
        const sy = Math.round((p.y - camY) * TILE + VIEW_H / 2);
        const color = POI_COLORS[p.kind] ?? '#d9d9d9';
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 5, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 9);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(sx, sy + 6);
        ctx.lineTo(sx - 6, sy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(sx - 1, sy - 4, 2, 3);
        if (p.kind === 'rift' || p.kind === 'gate') {
          ctx.fillStyle = `rgba(220,150,255,${0.25 + 0.2 * Math.sin(time * 3)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        // name when close to player
        const dist = Math.hypot(p.x - player.x, p.y - player.y);
        if (dist < 4) {
          this.label(p.name, sx, sy - 14, color);
        }
      }
      // town banners
      for (const t of this.db.world.towns) {
        if (t.x < t0x || t.x > t1x || t.y < t0y || t.y > t1y) continue;
        const sx = Math.round((t.x - camX) * TILE + VIEW_W / 2);
        const sy = Math.round((t.y - camY) * TILE + VIEW_H / 2);
        this.label(t.name, sx, sy - 24, '#f2e9cf');
        ctx.strokeStyle = 'rgba(242,233,207,0.5)';
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // gather nodes (world)
    if (state.mode === 'world') {
      for (let ty = t0y; ty <= t1y; ty++) {
        for (let tx = t0x; tx <= t1x; tx++) {
          const node = this.nodeAt(state, tx, ty);
          if (!node) continue;
          const sx = Math.round((tx - camX) * TILE + VIEW_W / 2);
          const sy = Math.round((ty - camY) * TILE + VIEW_H / 2);
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(sx - 5, sy + 3, 10, 3);
          ctx.fillStyle = node.color;
          ctx.fillRect(sx - 4, sy - 3, 4, 4);
          ctx.fillRect(sx + 1, sy - 5, 4, 6);
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(sx, sy - 4, 1, 1);
        }
      }
    }

    // NPCs
    for (const n of opts.npcs) {
      const sx = Math.round((n.x - camX) * TILE + VIEW_W / 2);
      const sy = Math.round((n.y - camY) * TILE + VIEW_H / 2);
      if (sx < -40 || sx > VIEW_W + 40 || sy < -60 || sy > VIEW_H + 60) continue;
      const img = this.sprite(n.appearance);
      const h = img?.height ?? 40;
      if (img) ctx.drawImage(img, sx - img.width / 2, sy - h + 12);
      const d = Math.hypot(n.x - player.x, n.y - player.y);
      if (d < 2.2) this.label(n.name, sx, sy - h + 6, '#9fd9ff');
    }

    // player
    {
      const sx = Math.round((player.x - camX) * TILE + VIEW_W / 2);
      const sy = Math.round((player.y - camY) * TILE + VIEW_H / 2);
      const bob = Math.sin(player.step * Math.PI * 2) * 1.4;
      const img = this.sprite(this.playerAppearance(state));
      if (img) {
        const dx = sx - img.width / 2;
        const dy = sy - img.height + 12 + bob;
        if (player.facing === 'left') {
          ctx.save();
          ctx.translate(sx * 2, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(img, dx, dy);
          ctx.restore();
        } else {
          ctx.drawImage(img, dx, dy);
        }
      }
    }

    // vignette + hint
    if (opts.interactHint) {
      this.label(opts.interactHint, VIEW_W / 2, VIEW_H - 26, '#f2e9cf');
    }
  }

  private playerAppearance(state: GameState): Appearance {
    void state;
    return this.db.characters[0]?.appearance ?? {
      skin: '#c98a5f', hair: 'short', hairColor: '#2b2118', outfit: 'tunic',
      outfitColor: '#3f5f4a', accent: '#d9a441', build: 'slim',
    };
  }

  private label(text: string, x: number, y: number, color: string): void {
    const ctx = this.ctx;
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(8,12,20,0.8)';
    ctx.fillRect(Math.round(x - w / 2 - 4), Math.round(y - 8), Math.round(w + 8), 12);
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y));
    ctx.textAlign = 'left';
  }

  /* ------------------------------------------------------------- ground */

  private drawWorldGround(
    state: GameState, camX: number, camY: number,
    t0x: number, t0y: number, t1x: number, t1y: number, time: number,
  ): void {
    void state;
    const ctx = this.ctx;
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const tile = this.gen.tile(tx, ty);
        const sx = Math.round((tx - camX) * TILE + VIEW_W / 2);
        const sy = Math.round((ty - camY) * TILE + VIEW_H / 2);
        let color: string;
        if (tile.biome === 'ocean') {
          color = OCEAN_GROUND[this.variant(tx, ty, 4)];
          ctx.fillStyle = color;
          ctx.fillRect(sx, sy, TILE, TILE);
          // wave sparkle
          const wave = Math.sin(time * 2 + tx * 0.7 + ty * 0.9);
          if (wave > 0.72) {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(sx + 3 + this.variant(tx, ty, 9) * 6, sy + 5, 5, 1);
          }
          continue;
        }
        const biome = this.db.biomes.find((b) => b.id === tile.biome);
        const ground = biome?.palette.ground ?? ['#3f7a34', '#4f9140', '#63ab4f', '#7cc262'];
        color = ground[this.variant(tx, ty, ground.length)];
        ctx.fillStyle = this.shadeHex(color, tile.elevation === 2 ? 1.14 : tile.elevation === 1 ? 1.04 : 1);
        ctx.fillRect(sx, sy, TILE, TILE);
        if (tile.road) {
          ctx.fillStyle = ROAD_COLOR;
          ctx.fillRect(sx, sy + 3, TILE, TILE - 6);
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(sx + this.variant(tx, ty, 5) * 10, sy + 6, 3, 2);
        } else if (tile.town) {
          ctx.fillStyle = this.shadeHex('#b8a886', 0.95 + this.variant(tx, ty, 4) * 0.1);
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(sx + 2, sy + 2, 3, 3);
        } else if (tile.thicket) {
          const props = biome?.palette.props ?? ['#35652f', '#478a3c', '#66b04f', '#8fc96a'];
          ctx.fillStyle = props[this.variant(tx, ty, props.length)];
          ctx.fillRect(sx + 2, sy + 4, 3, 8);
          ctx.fillRect(sx + 8, sy + 2, 3, 10);
          ctx.fillRect(sx + 12, sy + 6, 2, 6);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
        } else {
          const accent = biome?.palette.accent;
          if (accent && this.gen.scatter(tx, ty, 0x51) > 0.92) {
            ctx.fillStyle = accent[this.variant(tx, ty, accent.length)];
            ctx.fillRect(sx + 5, sy + 6, 2, 2);
          }
          if (this.gen.scatter(tx, ty, 0x52) > 0.965) {
            // small prop dot (rock/tuft)
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.fillRect(sx + 9, sy + 9, 4, 3);
          }
        }
      }
    }
  }

  private drawTownGround(
    state: GameState, camX: number, camY: number,
    t0x: number, t0y: number, t1x: number, t1y: number, _time: number,
  ): void {
    const ctx = this.ctx;
    const town = this.db.world.towns.find((t) => t.id === state.town);
    if (!town) return;
    const biome = this.db.biomes.find((b) => b.id === town.biome);
    const ground = biome?.palette.ground ?? ['#4f9140', '#63ab4f'];
    for (let ty = t0y; ty <= t1y; ty++) {
      for (let tx = t0x; tx <= t1x; tx++) {
        const sx = Math.round((tx - camX) * TILE + VIEW_W / 2);
        const sy = Math.round((ty - camY) * TILE + VIEW_H / 2);
        const d = Math.hypot(tx, ty);
        if (d > town.radius) {
          // outside: wild ground
          ctx.fillStyle = ground[this.variant(tx, ty, ground.length)];
          ctx.fillRect(sx, sy, TILE, TILE);
          continue;
        }
        ctx.fillStyle = this.shadeHex('#b8a886', 0.94 + this.variant(tx, ty, 4) * 0.12);
        ctx.fillRect(sx, sy, TILE, TILE);
        // plaza ring
        if (d < 3.5) {
          ctx.fillStyle = 'rgba(90,80,64,0.35)';
          ctx.fillRect(sx + 4, sy + 4, 4, 4);
        }
      }
    }
    // buildings
    for (const b of town.buildings) {
      const sx = Math.round((b.x - camX) * TILE + VIEW_W / 2);
      const sy = Math.round((b.y - camY) * TILE + VIEW_H / 2);
      const w = b.w * TILE;
      const h = b.h * TILE;
      const [wall, roof] = BUILDING_COLORS[b.kind] ?? BUILDING_COLORS.house;
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx + 3, sy - h + 6, w, h);
      // wall
      ctx.fillStyle = wall;
      ctx.fillRect(sx, sy - h + 4, w, h - 4);
      // roof
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy - h + 5);
      ctx.lineTo(sx + w / 2, sy - h - 7);
      ctx.lineTo(sx + w + 3, sy - h + 5);
      ctx.closePath();
      ctx.fill();
      // door
      ctx.fillStyle = '#2c241c';
      ctx.fillRect(sx + w / 2 - 4, sy - 10, 8, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(sx + w / 2 + 1, sy - 6, 1, 1);
      if (b.label) this.label(b.label, sx + w / 2, sy - h - 12, '#f2e9cf');
    }
    // station spots
    for (const st of town.stationSpots) {
      const sx = Math.round((st.x - camX) * TILE + VIEW_W / 2);
      const sy = Math.round((st.y - camY) * TILE + VIEW_H / 2);
      const g = STATION_GLYPHS[st.kind];
      if (!g) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(sx - 7, sy - 5, 15, 14);
      ctx.fillStyle = g[0];
      ctx.fillRect(sx - 6, sy - 6, 13, 13);
      ctx.fillStyle = '#10141c';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(g[1], sx, sy + 4);
      ctx.textAlign = 'left';
    }
  }

  /* ------------------------------------------------------------ helpers */

  private variant(x: number, y: number, count: number): number {
    return Math.floor(this.gen.scatter(x, y, 0x77) * count) % count;
  }

  private shadeHex(hex: string, f: number): string {
    const h = hex.replace('#', '');
    const n = parseInt(h, 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const b = Math.min(255, Math.round((n & 255) * f));
    return `rgb(${r},${g},${b})`;
  }

  /** Gather node on this world tile, if any (not yet harvested). */
  nodeAt(state: GameState, x: number, y: number): { kind: string; tier: number; color: string } | null {
    const tile = this.gen.tile(x, y);
    if (tile.water || tile.town || tile.road || tile.thicket) return null;
    const biome = this.db.biomes.find((b) => b.id === tile.biome);
    if (!biome || biome.gatherNodes.length === 0) return null;
    if (this.gen.scatter(x, y, 0x9e1) < 0.962) return null;
    const key = `node_${x}_${y}`;
    const last = state.flags[key] ?? -99999;
    if (state.steps < last + 160) return null;
    const kind = biome.gatherNodes[Math.floor(this.gen.scatter(x, y, 0x9e2) * biome.gatherNodes.length) % biome.gatherNodes.length];
    const colors: Record<string, string> = {
      tree: '#7c5c33', herbPatch: '#5fbf7f', berryBush: '#d95f7a', oreVein: '#9a9aa8',
      mushroom: '#d9a45f', fishing: '#5f9fd9', kelp: '#4f9f7f', crystal: '#9f7fd9',
    };
    return { kind, tier: biome.gatherTier, color: colors[kind] ?? '#d9c95f' };
  }
}
