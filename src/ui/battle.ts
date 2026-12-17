/**
 * Turn-based battle screen: arena sprites, action menu, bag, party switch,
 * capture flow, log — driving src/game/engine.ts.
 */
import type { ItemDef } from '../content/schema.ts';
import type { ContentDB } from '../game/content.ts';
import type { GameState } from '../game/state.ts';
import {
  createBattle, expToNext, mulberry32, takeTurn,
  type BattleAction, type BattleContext, type BattleKind, type BattleState, type Battler, type CreatureInstance,
} from '../game/engine.ts';
import { spriteImg, clear, el, hpBar, expBar } from './dom.ts';

export interface BattleOpts {
  kind: BattleKind;
  battleId?: string;
  foeTeam: CreatureInstance[];
  canCapture?: boolean;
  canFlee?: boolean;
  intro?: string;
  weather?: 'none' | 'rain' | 'sun' | 'hail' | 'sand';
  onEnd(result: 'win' | 'lose' | 'caught' | 'fled', state: BattleState): void;
}

const STATUS_BADGES: Record<string, string> = {
  scorch: 'BRN', toxin: 'PSN', static: 'PAR', lull: 'SLP', frost: 'FRZ', frenzy: 'CONF',
};

export class BattleUI {
  private root: HTMLElement | null = null;
  private state: BattleState | null = null;
  private ctx!: BattleContext;
  private db!: ContentDB;
  private game!: GameState;
  private panel: HTMLElement | null = null;
  private busy = false;
  private phase: 'menu' | 'move' | 'bag' | 'party' | 'force' | 'end' = 'menu';
  private desc = '';
  private logs: string[] = [];
  private rngSeed = 1;
  private onEndCb: BattleOpts['onEnd'] | null = null;

  constructor(
    private readonly getDb: () => ContentDB,
    private readonly getGame: () => GameState,
  ) {}

  get active(): boolean {
    return this.state !== null;
  }

  open(root: HTMLElement, opts: BattleOpts): void {
    this.db = this.getDb();
    this.game = this.getGame();
    this.ctx = {
      chart: this.db.types.chart,
      movesById: new Map(this.db.moves.map((m) => [m.id, m])),
      itemsById: new Map(this.db.items.map((i) => [i.id, i])),
      abilitiesById: new Map(this.db.abilities.map((a) => [a.id, a])),
      speciesById: this.db.speciesById,
      rng: mulberry32(1),
    };
    this.onEndCb = opts.onEnd;
    this.root = root;
    this.rngSeed = (Date.now() ^ (this.game.steps * 2654435761)) >>> 0;
    this.ctx.rng = mulberry32(this.rngSeed);
    const healthy = this.game.party.filter((p) => (p.hp ?? 1) > 0);
    if (healthy.length === 0) {
      // emergency: top up lead so the script can still run
      const lead = this.game.party[0];
      if (lead) lead.hp = 999;
    }
    this.state = createBattle(
      {
        kind: opts.kind,
        battleId: opts.battleId,
        playerTeam: this.game.party,
        foeTeam: opts.foeTeam,
        canCapture: opts.canCapture ?? opts.kind === 'wild',
        canFlee: opts.canFlee ?? opts.kind === 'wild',
        weather: opts.weather,
      },
      this.ctx,
    );
    this.logs = opts.intro ? [opts.intro] : [];
    this.phase = 'menu';
    this.busy = false;
    this.render();
  }

  close(): void {
    if (this.panel) this.panel.remove();
    this.panel = null;
    this.state = null;
    this.onEndCb = null;
    this.root = null;
  }

  /* ------------------------------------------------------------ render */

  private render(): void {
    const root = this.root;
    const st = this.state;
    if (!root || !st) return;
    if (!this.panel) {
      this.panel = el('<div class="battle-screen screen"></div>');
      root.appendChild(this.panel);
    }
    const p = this.panel;
    clear(p);

    const foe = st.foe.team[st.foe.active];
    const mine = st.player.team[st.player.active];
    const typeColors: Record<string, string> = {};
    for (const t of this.db.types.defs) typeColors[t.id] = t.color;

    p.appendChild(el(`
      <div class="battle-arena">
        <div class="battle-fx weather-${st.weather}">${st.weather !== 'none' ? st.weather : ''}</div>
        <div class="battle-side foe-side">
          <div class="sprite-slot">${spriteImg(foe.species.art, 'front', 4).outerHTML}</div>
          <div class="combatant-card">
            <div class="combatant-row">
              <span class="combatant-name">${foe.species.name}</span>
              <span class="combatant-lv">Lv ${foe.level}</span>
            </div>
            ${hpBar(foe.hp, foe.maxHp, 'foe-hp')}
            <div class="combatant-row tiny">
              <span>${Math.max(0, Math.ceil(foe.hp))}/${foe.maxHp}</span>
              ${this.statusBadge(foe)}
            </div>
          </div>
        </div>
        <div class="battle-side mine-side">
          <div class="combatant-card mine">
            <div class="combatant-row">
              <span class="combatant-name">${mine.species.name}${mine.inst.nickname ? ` “${mine.inst.nickname}”` : ''}</span>
              <span class="combatant-lv">Lv ${mine.level}</span>
            </div>
            ${hpBar(mine.hp, mine.maxHp, 'mine-hp')}
            <div class="combatant-row tiny">
              <span>${Math.max(0, Math.ceil(mine.hp))}/${mine.maxHp}</span>
              ${this.statusBadge(mine)}
            </div>
            ${expBar(mine.inst.exp, expToNext(mine.species.growth, mine.level))}
          </div>
          <div class="sprite-slot mine">${spriteImg(mine.species.art, 'back', 4).outerHTML}</div>
        </div>
      </div>
    `));
    p.appendChild(el(`
      <div class="battle-hud">
        <div class="battle-log">${this.logs.slice(-7).map((l) => `<div class="log-line">${l}</div>`).join('')}</div>
        <div class="battle-actions"></div>
      </div>
    `));

    const actions = p.querySelector('.battle-actions') as HTMLElement;
    this.renderActions(actions, st);
    if (this.desc) {
      actions.appendChild(el(`<div class="action-desc">${this.desc}</div>`));
    }
    const log = p.querySelector('.battle-log') as HTMLElement;
    log.scrollTop = log.scrollHeight;
  }

  private statusBadge(b: Battler): string {
    const s = b.inst.status;
    if (!s) return '';
    return `<span class="status-badge s-${s}">${STATUS_BADGES[s] ?? s}</span>`;
  }

  private renderActions(actions: HTMLElement, st: BattleState): void {
    if (this.busy) {
      actions.appendChild(el('<div class="action-hint">…</div>'));
      return;
    }
    if (st.result !== 'ongoing') {
      const b = el('<button class="btn big">Continue ▸</button>');
      b.addEventListener('click', () => this.finish());
      actions.appendChild(b);
      return;
    }
    if (st.awaitingSwitch || this.phase === 'force') {
      actions.appendChild(el('<div class="action-title">Choose your next thread</div>'));
      this.renderPartyList(actions, st, true);
      return;
    }
    if (this.phase === 'menu') {
      const grid = el('<div class="action-grid"></div>');
      const fight = el('<button class="btn battle-btn">⚔ Fight</button>');
      fight.addEventListener('click', () => { this.phase = 'move'; this.desc = ''; this.render(); });
      const bag = el('<button class="btn battle-btn">🎒 Bag</button>');
      bag.addEventListener('click', () => { this.phase = 'bag'; this.desc = ''; this.render(); });
      const party = el('<button class="btn battle-btn">✦ Creature</button>');
      party.addEventListener('click', () => { this.phase = 'party'; this.desc = ''; this.render(); });
      const run = el('<button class="btn battle-btn ghost">🏃 Run</button>');
      run.addEventListener('click', () => {
        if (!st.canFlee) {
          this.pushLog("There's no running from this fight!");
          this.render();
          return;
        }
        this.doAction({ type: 'run' });
      });
      grid.append(fight, bag, party, run);
      actions.appendChild(grid);
      return;
    }
    if (this.phase === 'move') {
      const back = el('<button class="btn tiny ghost" data-back>◂</button>');
      back.addEventListener('click', () => { this.phase = 'menu'; this.desc = ''; this.render(); });
      actions.appendChild(back);
      const grid = el('<div class="move-grid"></div>');
      const active = st.player.team[st.player.active];
      active.moves.forEach((km, i) => {
        const def = this.db.movesById.get(km.id);
        if (!def) return;
        const b = el(`
          <button class="btn move-btn" ${km.pp <= 0 ? 'disabled' : ''}>
            <span class="move-name">${def.name}</span>
            <span class="move-meta">
              <span class="chip" style="background:${this.typeColor(def.type)}">${def.type}</span>
              <span>${km.pp}/${km.maxPp} PP</span>
              <span>${def.power > 0 ? `PWR ${def.power}` : '—'}</span>
            </span>
          </button>
        `);
        b.addEventListener('mouseenter', () => {
          this.desc = def.description;
          this.renderDesc();
        });
        b.addEventListener('click', () => this.doAction({ type: 'move', index: i }));
        grid.appendChild(b);
      });
      actions.appendChild(grid);
      return;
    }
    if (this.phase === 'bag') {
      const back = el('<button class="btn tiny ghost">◂</button>');
      back.addEventListener('click', () => { this.phase = 'menu'; this.desc = ''; this.render(); });
      actions.appendChild(back);
      const list = el('<div class="bag-grid"></div>');
      const entries = Object.entries(this.game.inventory)
        .map(([id, qty]) => ({ item: this.db.itemsById.get(id), qty }))
        .filter((x): x is { item: ItemDef; qty: number } => !!x.item && x.qty > 0);
      if (entries.length === 0) {
        list.appendChild(el('<div class="action-hint">Your bag is empty.</div>'));
      }
      for (const { item, qty } of entries) {
        const battleUsable =
          item.effects?.some((e) => ['heal', 'healFrac', 'cure', 'restorePP', 'battleBuff', 'escape', 'captureBonus'].includes(e.op)) ?? false;
        const isCapture = item.effects?.some((e) => e.op === 'captureBonus') ?? false;
        const usable = battleUsable && (!isCapture || st.canCapture);
        const b = el(`
          <button class="btn item-btn" ${usable ? '' : 'disabled'}>
            <span>${item.name}</span><span class="qty">×${qty}</span>
          </button>
        `);
        b.addEventListener('mouseenter', () => { this.desc = item.description; this.renderDesc(); });
        b.addEventListener('click', () => {
          if (isCapture) this.doAction({ type: 'capture', item: item.id });
          else this.doAction({ type: 'item', item: item.id });
        });
        list.appendChild(b);
      }
      actions.appendChild(list);
      return;
    }
    if (this.phase === 'party') {
      const back = el('<button class="btn tiny ghost">◂</button>');
      back.addEventListener('click', () => { this.phase = 'menu'; this.desc = ''; this.render(); });
      actions.appendChild(back);
      this.renderPartyList(actions, st, false);
    }
  }

  private renderPartyList(actions: HTMLElement, st: BattleState, force: boolean): void {
    const grid = el('<div class="party-grid"></div>');
    st.player.team.forEach((b, i) => {
      const dead = b.hp <= 0;
      const isActive = i === st.player.active;
      const card = el(`
        <button class="party-pick" ${dead || isActive ? 'disabled' : ''}>
          <span class="pick-name">${b.species.name}</span>
          <span class="pick-meta">Lv ${b.level} · ${Math.max(0, Math.ceil(b.hp))}/${b.maxHp}</span>
          ${hpBar(b.hp, b.maxHp)}
        </button>
      `);
      card.addEventListener('click', () => {
        if (dead || isActive) return;
        this.phase = 'menu';
        this.doAction({ type: 'switch', index: i }, force);
      });
      grid.appendChild(card);
    });
    actions.appendChild(grid);
  }

  private renderDesc(): void {
    const p = this.panel;
    if (!p) return;
    let d = p.querySelector('.action-desc');
    if (!d) {
      d = el('<div class="action-desc"></div>');
      p.querySelector('.battle-actions')?.appendChild(d);
    }
    d.textContent = this.desc;
  }

  private typeColor(t: string): string {
    return this.db.types.defs.find((x) => x.id === t)?.color ?? '#666';
  }

  private pushLog(line: string): void {
    this.logs.push(line);
    if (this.logs.length > 60) this.logs.shift();
  }

  /* ------------------------------------------------------------ engine */

  private doAction(action: BattleAction, forced = false): void {
    const st = this.state;
    if (!st || this.busy) return;
    void forced;
    this.busy = true;
    this.phase = 'menu';
    const out = takeTurn(st, action, this.ctx);
    const events = out.events;
    this.render();
    let i = 0;
    const step = (): void => {
      if (i < events.length) {
        this.pushLog(events[i]);
        i++;
        this.render();
        window.setTimeout(step, events.length > 6 ? 90 : 170);
        return;
      }
      this.busy = false;
      if (st.awaitingSwitch && st.result === 'ongoing') this.phase = 'force';
      if (st.result !== 'ongoing') this.phase = 'end';
      this.render();
      if (st.result !== 'ongoing') {
        window.setTimeout(() => this.finish(), 900);
      }
    };
    step();
  }

  private finish(): void {
    const st = this.state;
    if (!st || !this.onEndCb) return;
    const cb = this.onEndCb;
    const result: 'win' | 'lose' | 'caught' | 'fled' = st.result === 'ongoing' ? 'fled' : st.result;
    this.close();
    cb(result, st);
  }
}
