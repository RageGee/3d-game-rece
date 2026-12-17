// @vitest-environment jsdom
/**
 * Full-game smoke test: boots src/main.ts inside jsdom with a mocked
 * canvas 2D context and a filesystem-backed fetch, then walks the real
 * flow — title → new game → starter dialogue → overworld → menu → dex →
 * wild battle → back to the world.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const DATA_ROOT = resolve(__dirname, '../public/data');

/* ------------------------------------------------------------ jsdom shims */

function fakeCtx(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const maybe = {
    canvas,
    measureText: () => ({ width: 12 }),
    createImageData: (w: number, h: number) =>
      ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (_x: number, _y: number, w: number, h: number) =>
      ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    fillRect: () => undefined,
    clearRect: () => undefined,
    fillText: () => undefined,
    strokeText: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    arc: () => undefined,
    ellipse: () => undefined,
    stroke: () => undefined,
    fill: () => undefined,
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
    drawImage: () => undefined,
    putImageData: () => undefined,
    setTransform: () => undefined,
    resetTransform: () => undefined,
    createLinearGradient: () => ({ addColorStop: () => undefined }),
  };
  return new Proxy(maybe, {
    get(t, p) {
      if (typeof p === 'symbol') return undefined;
      if (p in t) return (t as Record<string, unknown>)[p as string];
      return undefined;
    },
    set(t, p, v) {
      if (typeof p === 'symbol') return false;
      (t as Record<string, unknown>)[p as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function setupDom(): void {
  if (!document.getElementById('app')) {
    const app = document.createElement('div');
    app.id = 'app';
    document.body.appendChild(app);
  }
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement) {
    return fakeCtx(this);
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  globalThis.requestAnimationFrame =
    ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16) as unknown as number);
  globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame;
}

async function mockFetch(): Promise<void> {
  const impl = async (input: RequestInfo | URL): Promise<Response> => {
    let url = typeof input === 'string' ? input : input instanceof URL ? input.href : String(input);
    url = url.split('?')[0];
    // resolve './data/x' or '/data/x' to public/data/x
    const idx = url.indexOf('data/');
    const rel = idx >= 0 ? url.slice(idx + 'data/'.length) : url.replace(/^\.?\//, '');
    const file = resolve(DATA_ROOT, rel);
    if (!existsSync(file)) {
      return { ok: false, status: 404, json: async () => ({}) } as unknown as Response;
    }
    const body = readFileSync(file, 'utf8');
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(body),
      text: async () => body,
    } as unknown as Response;
  };
  globalThis.fetch = impl as typeof fetch;
}

/* --------------------------------------------------------------- utils */

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn: () => boolean, timeout = 8000, label = 'condition'): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (fn()) return;
    await sleep(25);
  }
  throw new Error(`timeout waiting for ${label}`);
}

function click(elm: Element): void {
  (elm as HTMLElement).click();
}

function key(code: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { code }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code }));
}

/* ---------------------------------------------------------------- test */

describe('MYTHWEAVE smoke (jsdom boot)', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Game instance for driving
  let game: any;

  beforeAll(async () => {
    setupDom();
    await mockFetch();
    vi.stubGlobal('matchMedia', undefined);
    const mod = await import('../src/main.ts');
    game = mod.game;
    // boot() was kicked off by the module; wait for the title buttons
    await waitFor(
      () => !document.querySelector<HTMLButtonElement>('[data-act="new"]')?.disabled,
      15000,
      'title screen load',
    );
  }, 20000);

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('shows the MYTHWEAVE title', () => {
    expect(document.querySelector('.title-logo')?.textContent).toContain('MYTH');
    expect(document.querySelector('.title-sub')?.textContent).toContain('frayed world');
  });

  it('starts a new game and binds a starter through dialogue', async () => {
    click(document.querySelector('[data-act="new"]')!);
    await waitFor(() => !!document.querySelector('.dialogue'), 8000, 'starter dialogue');
    // dl_starter is spoken by Ossian Stillpond, the Keeper of Threads
    expect(document.querySelector('.dialogue-name')?.textContent).toMatch(/Ossian|Keeper/i);

    // click through: pick the first starter, then any farewell continues
    for (let i = 0; i < 8; i++) {
      const choice = document.querySelector<HTMLButtonElement>('.dialogue .choice');
      if (!choice) break;
      click(choice);
      await sleep(60);
      if (!document.querySelector('.dialogue')) break;
    }
    await waitFor(() => !document.querySelector('.dialogue'), 6000, 'dialogue close');
    const st = game['state'] as { party: unknown[] };
    expect(st.party.length).toBeGreaterThanOrEqual(1);
  }, 25000);

  it('renders the overworld with HUD', async () => {
    await sleep(120);
    expect(document.getElementById('world')).toBeTruthy();
    expect(document.getElementById('hud-place')?.textContent).toBeTruthy();
    const place = document.getElementById('hud-place')?.textContent ?? '';
    expect(place.length).toBeGreaterThan(0);
    // a few frames pump without crashing
    await sleep(200);
    expect((game['mode'] as string)).toBe('world');
  });

  it('opens the menu, shows the party card and bestiary grid', async () => {
    key('Tab');
    await waitFor(() => !!document.querySelector('.menu-screen'), 5000, 'menu');
    expect(document.querySelectorAll('.party-card').length).toBeGreaterThanOrEqual(1);
    const dexTab = Array.from(document.querySelectorAll('.tab'))
      .find((t) => t.textContent === 'Bestiary');
    expect(dexTab).toBeTruthy();
    click(dexTab!);
    await waitFor(() => (document.querySelectorAll('.dex-cell').length ?? 0) > 10, 5000, 'dex grid');
    expect(document.querySelectorAll('.dex-cell').length).toBeGreaterThanOrEqual(48);
    click(document.querySelector('[data-close]')!);
    await waitFor(() => !document.querySelector('.menu-screen'), 4000, 'menu close');
    expect(game['mode']).toBe('world');
  }, 15000);

  it('runs a wild battle to completion and returns to the world', async () => {
    (game as unknown as { startWildEncounter(b: string): void }).startWildEncounter('meadow');
    await waitFor(() => !!document.querySelector('.battle-screen'), 8000, 'battle screen');
    expect(document.querySelector('.combatant-name')?.textContent).toBeTruthy();

    // turn loop: Fight → first move, until the battle screen closes
    for (let i = 0; i < 60; i++) {
      if (!document.querySelector('.battle-screen')) break;
      const fight = document.querySelector<HTMLButtonElement>('.battle-btn');
      if (fight && !fight.disabled && !document.querySelector('.move-grid')) {
        click(fight);
        await sleep(80);
      }
      const move = document.querySelector<HTMLButtonElement>('.move-btn:not([disabled])');
      if (move) {
        click(move);
        await sleep(420);
      } else {
        const cont = document.querySelector<HTMLButtonElement>('.battle-actions .btn.big');
        if (cont) {
          click(cont);
          await sleep(200);
        } else {
          const pick = document.querySelector<HTMLButtonElement>('.party-pick:not([disabled])');
          if (pick) { click(pick); await sleep(300); }
          else await sleep(300);
        }
      }
    }
    await waitFor(() => !document.querySelector('.battle-screen'), 10000, 'battle end');
    // mode may briefly be 'battle' until onEnd lands
    await waitFor(() => game['mode'] === 'world', 6000, 'world after battle');
    const st = game['state'] as { dex: Record<string, { seen: boolean }> };
    expect(Object.keys(st.dex).length).toBeGreaterThanOrEqual(1);
  }, 60000);

  it('saves and reloads the run through localStorage', async () => {
    const st = game['state'] as { steps: number; party: unknown[] };
    st.steps = 42;
    (game as unknown as { save(m: boolean): void }).save(false);
    const raw = localStorage.getItem('mythweave-save-v1');
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.version).toBe(1);
    expect(parsed.party.length).toBeGreaterThanOrEqual(1);
    expect(parsed.steps).toBe(42);
  });
});
