/**
 * Full-screen menu: Party, Bestiary, Bag, Quests, Save — plus shop,
 * storage, quest board and crafting panels opened from town stations.
 */
import type { ItemDef, QuestDef, SpeciesDef } from '../content/schema.ts';
import type { ContentDB } from '../game/content.ts';
import type { GameState, QuestEvent } from '../game/state.ts';
import {
  addItem, questAvailable, removeItem, skillLevel, skillXp, startQuest,
} from '../game/state.ts';
import { statsAtLevel, type CreatureInstance } from '../game/engine.ts';
import { clear, el, hpBar, spriteImg, typeChips } from './dom.ts';

export interface MenuDeps {
  db: ContentDB;
  game: GameState;
  toast(msg: string): void;
  save(): void;
  notify(ev: QuestEvent): string[];
  /** called whenever any panel closes (restores world mode) */
  onClosed?(): void;
}

type Tab = 'party' | 'dex' | 'bag' | 'quests' | 'save';

export function openMenu(root: HTMLElement, deps: MenuDeps): void {
  const { db, game } = deps;
  const panel = el('<div class="menu-screen screen"></div>');
  root.appendChild(panel);
  let tab: Tab = 'party';
  let dexQuery = '';
  let dexType = '';
  let dexLimit = 48;
  let dexDetail: SpeciesDef | null = null;
  let partyDetail: CreatureInstance | null = null;

  const close = (): void => {
    panel.remove();
    deps.onClosed?.();
  };

  const header = el(`
    <div class="menu-header">
      <div class="menu-tabs">
        <button class="tab" data-tab="party">Party</button>
        <button class="tab" data-tab="dex">Bestiary</button>
        <button class="tab" data-tab="bag">Bag</button>
        <button class="tab" data-tab="quests">Quests</button>
        <button class="tab" data-tab="save">Save</button>
      </div>
      <div class="menu-meta">${game.coins} ◈ motes · ${game.name}</div>
      <button class="btn tiny ghost" data-close>✕ Esc</button>
    </div>
  `);
  const body = el('<div class="menu-body"></div>');
  panel.append(header, body);

  header.querySelectorAll<HTMLButtonElement>('.tab').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab as Tab;
      dexDetail = null;
      partyDetail = null;
      render();
    });
  });
  header.querySelector('[data-close]')?.addEventListener('click', close);

  const typeColors: Record<string, string> = {};
  for (const t of db.types.defs) typeColors[t.id] = t.color;

  const render = (): void => {
    header.querySelectorAll('.tab').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.tab === tab);
    });
    clear(body);
    if (dexDetail) {
      renderDexDetail(dexDetail);
      return;
    }
    if (partyDetail) {
      renderPartyDetail(partyDetail);
      return;
    }
    switch (tab) {
      case 'party': renderParty(); break;
      case 'dex': renderDex(); break;
      case 'bag': renderBag(); break;
      case 'quests': renderQuests(); break;
      case 'save': renderSave(); break;
    }
  };

  /* ----------------------------------------------------------- party */

  function renderParty(): void {
    const list = el('<div class="party-list"></div>');
    if (game.party.length === 0) {
      list.appendChild(el('<div class="empty-note">No allies yet — find the Keeper in town.</div>'));
    }
    game.party.forEach((p, idx) => {
      const sp = db.speciesById.get(p.speciesId);
      if (!sp) return;
      const card = el(`
        <div class="party-card">
          <div class="pc-sprite">${spriteImg(sp.art, 'front', 2).outerHTML}</div>
          <div class="pc-info">
            <div class="pc-name">${sp.name}${p.nickname ? ` “${p.nickname}”` : ''}</div>
            <div class="pc-sub">Lv ${p.level} · ${sp.types.join(' / ')} ${p.status ? `<span class="status-badge s-${p.status}">${p.status}</span>` : ''}</div>
            ${hpBar(p.hp ?? statsAtLevel(sp, p.level).hp, statsAtLevel(sp, p.level).hp)}
            <div class="pc-sub tiny">${Math.max(0, p.hp ?? statsAtLevel(sp, p.level).hp)}/${statsAtLevel(sp, p.level).hp} HP</div>
          </div>
          <div class="pc-btns">
            <button class="btn tiny" data-up ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button class="btn tiny" data-down ${idx === game.party.length - 1 ? 'disabled' : ''}>▼</button>
            <button class="btn tiny ghost" data-detail>⋯</button>
          </div>
        </div>
      `);
      card.querySelector('[data-up]')?.addEventListener('click', () => {
        if (idx === 0) return;
        [game.party[idx - 1], game.party[idx]] = [game.party[idx], game.party[idx - 1]];
        render();
      });
      card.querySelector('[data-down]')?.addEventListener('click', () => {
        if (idx >= game.party.length - 1) return;
        [game.party[idx + 1], game.party[idx]] = [game.party[idx], game.party[idx + 1]];
        render();
      });
      card.querySelector('[data-detail]')?.addEventListener('click', () => {
        partyDetail = p;
        render();
      });
      list.appendChild(card);
    });
    body.appendChild(list);
  }

  function renderPartyDetail(p: CreatureInstance): void {
    const sp = db.speciesById.get(p.speciesId);
    if (!sp) { partyDetail = null; render(); return; }
    const st = statsAtLevel(sp, p.level);
    const abilityId = sp.abilities.common[0];
    const ability = db.abilities.find((a) => a.id === abilityId);
    const pane = el(`
      <div class="detail-pane">
        <button class="btn tiny ghost" data-back>◂ Back</button>
        <div class="detail-grid">
          <div class="detail-sprite">${spriteImg(sp.art, 'front', 4).outerHTML}</div>
          <div class="detail-facts">
            <h2>${sp.name} <span class="dex-no">#${String(sp.dex).padStart(4, '0')}</span></h2>
            <div>${typeChips(sp.types, typeColors)}</div>
            <div class="fact">Lv ${p.level} · exp ${p.exp} · ${sp.growth} curve</div>
            <div class="fact">${sp.genus} · ${sp.rarity} · ${sp.role}</div>
            <div class="stat-block">
              <div>HP <b>${st.hp}</b></div><div>ATK <b>${st.atk}</b></div>
              <div>DEF <b>${st.def}</b></div><div>SP.A <b>${st.spatk}</b></div>
              <div>SP.D <b>${st.spdef}</b></div><div>SPD <b>${st.spd}</b></div>
            </div>
            <div class="fact">Ability: <b>${ability?.name ?? abilityId}</b> — ${ability?.description ?? ''}</div>
            <div class="lore">“${sp.lore}”</div>
            <div class="moves-list">
              ${p.moves.map((km) => {
                const mv = db.movesById.get(km.id);
                if (!mv) return '';
                return `<div class="move-line"><span class="chip" style="background:${typeColors[mv.type]}">${mv.type}</span> ${mv.name} <span class="tiny">PP ${km.pp}/${mv.pp} · PWR ${mv.power || '—'} · ${mv.category}</span></div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `);
    pane.querySelector('[data-back]')?.addEventListener('click', () => { partyDetail = null; render(); });
    body.appendChild(pane);
  }

  /* ------------------------------------------------------------- dex */

  function renderDex(): void {
    const caught = Object.values(game.dex).filter((d) => d.caught).length;
    const seen = Object.values(game.dex).filter((d) => d.seen).length;
    const head = el(`
      <div class="dex-wrap">
        <div class="dex-head">
          <div>Caught <b>${caught}</b> / ${db.species.length} · Seen <b>${seen}</b></div>
          <input class="dex-search" placeholder="Search name or #…" value="${dexQuery}"/>
          <select class="dex-type">
            <option value="">all types</option>
            ${db.types.defs.map((t) => `<option value="${t.id}" ${dexType === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}
          </select>
        </div>
        <div class="dex-grid"></div>
        <div class="dex-more"></div>
      </div>
    `);
    body.appendChild(head);
    const q = dexQuery.trim().toLowerCase();
    const matches = db.species.filter((s) => {
      if (dexType && !s.types.includes(dexType as never)) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || String(s.dex).includes(q) || s.genus.toLowerCase().includes(q);
    });
    const grid = head.querySelector('.dex-grid') as HTMLElement;
    for (const s of matches.slice(0, dexLimit)) {
      const entry = game.dex[s.id];
      const state = entry?.caught ? 'caught' : entry?.seen ? 'seen' : 'unseen';
      const cell = el(`
        <button class="dex-cell ${state}">
          <span class="dex-no">#${String(s.dex).padStart(4, '0')}</span>
          <span class="dex-sprite">${state === 'unseen' ? '？' : spriteImg(s.art, 'front', 1).outerHTML}</span>
          <span class="dex-name">${state === 'unseen' ? '?????' : s.name}</span>
        </button>
      `);
      cell.addEventListener('click', () => {
        if (state === 'unseen') return;
        dexDetail = s;
        render();
      });
      grid.appendChild(cell);
    }
    const more = head.querySelector('.dex-more') as HTMLElement;
    if (matches.length > dexLimit) {
      const b = el(`<button class="btn">Show more (${matches.length - dexLimit} left)</button>`);
      b.addEventListener('click', () => { dexLimit += 96; render(); });
      more.appendChild(b);
    }
    (head.querySelector('.dex-search') as HTMLInputElement).addEventListener('input', (e) => {
      dexQuery = (e.target as HTMLInputElement).value;
      dexLimit = 48;
      render();
    });
    (head.querySelector('.dex-type') as HTMLSelectElement).addEventListener('change', (e) => {
      dexType = (e.target as HTMLSelectElement).value;
      dexLimit = 48;
      render();
    });
  }

  function renderDexDetail(s: SpeciesDef): void {
    const entry = game.dex[s.id];
    const evos = db.evolutions.filter((e) => e.from === s.id || e.to === s.id);
    const pane = el(`
      <div class="detail-pane">
        <button class="btn tiny ghost" data-back>◂ Back</button>
        <div class="detail-grid">
          <div class="detail-sprite">${spriteImg(s.art, 'front', 4).outerHTML}</div>
          <div class="detail-facts">
            <h2>${s.name} <span class="dex-no">#${String(s.dex).padStart(4, '0')}</span></h2>
            <div>${typeChips(s.types, typeColors)} <span class="state-pill ${entry?.caught ? 'on' : ''}">${entry?.caught ? 'caught' : entry?.seen ? 'seen' : '?'}</span></div>
            <div class="fact">${s.genus}</div>
            <div class="fact">Habitat: ${s.habitats.join(', ')} · active: ${s.activeTime === 'any' ? 'anytime' : (s.activeTime as string[]).join('/')}</div>
            <div class="fact">Temperament: ${s.temperament} · rarity: ${s.rarity} · role: ${s.role}</div>
            <div class="fact">Catch rate ${s.catchRate} · growth ${s.growth} · ${s.heightM} m · ${s.weightKg} kg</div>
            <div class="lore">“${s.lore}”</div>
            ${s.flags.legendary ? '<div class="legend-pill">★ legendary</div>' : ''}
            ${evos.length ? `<div class="fact">Evolves: ${evos.map((e) => `${db.speciesById.get(e.from)?.name ?? e.from} → ${db.speciesById.get(e.to)?.name ?? e.to} (${describeEvo(e.method)})`).join(' · ')}</div>` : ''}
            <div class="moves-list">${s.levelMoves.slice(0, 8).map((lm) => {
              const mv = db.movesById.get(lm.move);
              return `<div class="move-line"><span class="tiny">Lv ${lm.level}</span> ${mv?.name ?? lm.move}</div>`;
            }).join('')}</div>
          </div>
        </div>
      </div>
    `);
    pane.querySelector('[data-back]')?.addEventListener('click', () => { dexDetail = null; render(); });
    body.appendChild(pane);
  }

  function describeEvo(m: { kind: string } & Record<string, unknown>): string {
    if (m.kind === 'level') return `Lv ${m.level as number}`;
    if (m.kind === 'item') return db.itemsById.get(m.item as string)?.name ?? 'item';
    if (m.kind === 'friendship') return 'friendship';
    if (m.kind === 'weather') return `${m.weather as string} weather`;
    if (m.kind === 'location') return `${m.biome as string}`;
    if (m.kind === 'move') return `knows ${db.movesById.get(m.move as string)?.name ?? String(m.move)}`;
    return m.kind;
  }

  /* ------------------------------------------------------------- bag */

  function renderBag(): void {
    const wrap = el('<div class="bag-list"></div>');
    const entries = Object.entries(game.inventory)
      .map(([id, qty]) => ({ item: db.itemsById.get(id), qty }))
      .filter((x): x is { item: ItemDef; qty: number } => !!x.item && x.qty > 0)
      .sort((a, b) => a.item.category.localeCompare(b.item.category) || a.item.name.localeCompare(b.item.name));
    if (entries.length === 0) wrap.appendChild(el('<div class="empty-note">Empty.</div>'));
    for (const { item, qty } of entries) {
      const usable = item.effects?.some((e) => ['heal', 'healFrac', 'cure', 'restorePP', 'revive', 'expBoost'].includes(e.op)) ?? false;
      const row = el(`
        <div class="bag-row">
          <div>
            <b>${item.name}</b> <span class="chip cat">${item.category}</span> <span class="tiny">T${item.tier}</span>
            <div class="tiny">${item.description}</div>
          </div>
          <div class="bag-right">
            <span class="qty">×${qty}</span>
            <button class="btn tiny" ${usable ? '' : 'disabled'}>Use</button>
          </div>
        </div>
      `);
      row.querySelector('button')?.addEventListener('click', () => {
        if (!useItem(item)) return;
        deps.toast(`Used ${item.name}.`);
        render();
      });
      wrap.appendChild(row);
    }
    body.appendChild(wrap);
  }

  function useItem(item: ItemDef): boolean {
    for (const fx of item.effects ?? []) {
      if (fx.op === 'revive') {
        const target = game.party.find((p) => (p.hp ?? 1) <= 0);
        if (!target) return false;
        const sp = db.speciesById.get(target.speciesId);
        if (!sp) return false;
        const max = statsAtLevel(sp, target.level).hp;
        target.hp = Math.max(1, Math.floor(max * (fx.frac ?? 0.5)));
        removeItem(game, item.id, 1);
        return true;
      }
      if (fx.op === 'heal' || fx.op === 'healFrac') {
        const target = game.party.find((p) => {
          const sp = db.speciesById.get(p.speciesId);
          if (!sp) return false;
          return (p.hp ?? statsAtLevel(sp, p.level).hp) < statsAtLevel(sp, p.level).hp;
        });
        if (!target) return false;
        const sp = db.speciesById.get(target.speciesId)!;
        const max = statsAtLevel(sp, target.level).hp;
        const cur = target.hp ?? max;
        target.hp = fx.op === 'heal' ? Math.min(max, cur + fx.amount) : Math.min(max, cur + Math.floor(max * fx.frac));
        removeItem(game, item.id, 1);
        return true;
      }
      if (fx.op === 'cure') {
        const target = game.party.find((p) => p.status !== null);
        if (!target) return false;
        target.status = null;
        target.statusData = 0;
        removeItem(game, item.id, 1);
        return true;
      }
      if (fx.op === 'restorePP') {
        const target = game.party[0];
        if (!target) return false;
        for (const m of target.moves) {
          const def = db.movesById.get(m.id);
          m.pp = Math.min(def?.pp ?? m.pp, m.pp + fx.amount);
        }
        removeItem(game, item.id, 1);
        return true;
      }
      if (fx.op === 'expBoost') {
        const target = game.party[0];
        if (!target) return false;
        target.exp += fx.mult ? Math.floor(50 * fx.mult) : 50;
        removeItem(game, item.id, 1);
        return true;
      }
    }
    return false;
  }

  /* ---------------------------------------------------------- quests */

  function renderQuests(): void {
    const wrap = el('<div class="quest-list"></div>');
    const active = db.quests.filter((q) => game.quests[q.id]?.active && !game.quests[q.id]?.done);
    const done = db.quests.filter((q) => game.quests[q.id]?.done);
    const avail = db.quests.filter((q) => questAvailable(db, game, q));
    const section = (title: string, qs: QuestDef[], kind: 'active' | 'avail' | 'done'): void => {
      if (qs.length === 0) return;
      wrap.appendChild(el(`<div class="quest-section">${title} <span class="tiny">${qs.length}</span></div>`));
      for (const q of qs) {
        const st = game.quests[q.id];
        const card = el(`
          <div class="quest-card ${q.kind}">
            <div class="quest-title">${q.title} <span class="chip cat">${q.kind}</span> <span class="tiny">★${q.difficulty}</span></div>
            <div class="tiny quest-summary">${q.summary}</div>
            <div class="quest-objs">
              ${q.objectives.map((o, i) => {
                const prog = st?.progress[i] ?? 0;
                const doneNow = prog >= o.count;
                return `<div class="q-obj ${doneNow ? 'done' : ''}">${doneNow ? '✔' : '▸'} ${o.label} <span class="tiny">${Math.min(prog, o.count)}/${o.count}</span></div>`;
              }).join('')}
            </div>
            ${kind === 'active' ? `<div class="tiny">Reward: ${q.rewards.coins} ◈${q.rewards.items.map((i) => ` · ${db.itemsById.get(i.item)?.name ?? i.item}×${i.qty}`).join('')}</div>` : ''}
            ${kind === 'avail' ? '<button class="btn tiny" data-accept>Accept</button>' : ''}
          </div>
        `);
        card.querySelector('[data-accept]')?.addEventListener('click', () => {
          startQuest(game, q);
          deps.toast(`Accepted: ${q.title}`);
          render();
        });
        wrap.appendChild(card);
      }
    };
    section('Active', active, 'active');
    section('Available', avail, 'avail');
    section('Completed', done.slice(-12).reverse(), 'done');
    if (active.length + avail.length + done.length === 0) {
      wrap.appendChild(el('<div class="empty-note">No quests yet — check the quest board in town.</div>'));
    }
    body.appendChild(wrap);
  }

  /* ------------------------------------------------------------ save */

  function renderSave(): void {
    const mins = Math.floor((Date.now() - game.startedAt) / 60000);
    const pane = el(`
      <div class="save-pane">
        <div class="fact">Weaver <b>${game.name}</b> · ${mins} min · ${game.steps} steps</div>
        <div class="fact">Caught ${game.caughtTotal} · Quests done ${doneCount()} · Motes ${game.coins}</div>
        <div class="fact">Seals: ${['seal_verdant', 'seal_iron', 'seal_aether'].map((f) => (game.flags[f] ? '◈' : '◇')).join(' ')}</div>
        <div class="btn-row">
          <button class="btn big" data-save>Save game</button>
          <button class="btn big ghost" data-close2>Back</button>
        </div>
        <div class="tiny">Saves to this browser (localStorage). Auto-saves after heals, travel and victories.</div>
      </div>
    `);
    pane.querySelector('[data-save]')?.addEventListener('click', () => {
      deps.save();
      deps.toast('Game saved.');
      pane.querySelector('.btn-row')!.insertAdjacentHTML('afterbegin', '<div class="save-ok">✔ saved</div>');
    });
    pane.querySelector('[data-close2]')?.addEventListener('click', close);
    body.appendChild(pane);
  }

  function doneCount(): number {
    return Object.values(game.quests).filter((q) => q.done).length;
  }

  render();
}

/* ================================================================ shop */

export function openShop(root: HTMLElement, deps: MenuDeps, shopId: string): void {
  const { db, game } = deps;
  const shop = db.shops.find((s) => s.id === shopId);
  if (!shop) return;
  const panel = el('<div class="menu-screen screen shop"></div>');
  root.appendChild(panel);
  let mode: 'buy' | 'sell' = 'buy';
  const body = el(`
    <div class="menu-header">
      <div class="menu-tabs">
        <button class="tab active" data-buy>Buy</button>
        <button class="tab" data-sell>Sell</button>
      </div>
      <div class="menu-meta">${game.coins} ◈ motes</div>
      <button class="btn tiny ghost" data-close>✕</button>
    </div>
  `);
  const bodyBody = el('<div class="menu-body"></div>');
  panel.append(body, bodyBody);

  const render = (): void => {
    const host = bodyBody;
    clear(host);
    const list = el('<div class="bag-list"></div>');
    if (mode === 'buy') {
      for (const line of shop.inventory) {
        const item = db.itemsById.get(line.item);
        if (!item) continue;
        const price = line.price ?? item.price;
        const row = el(`
          <div class="bag-row">
            <div><b>${item.name}</b> <span class="chip cat">${item.category}</span><div class="tiny">${item.description}</div></div>
            <div class="bag-right"><span class="qty">${price}◈</span><button class="btn tiny" ${game.coins >= price ? '' : 'disabled'}>Buy</button></div>
          </div>
        `);
        row.querySelector('button')?.addEventListener('click', () => {
          if (game.coins < price) return;
          game.coins -= price;
          addItem(game, item.id, 1);
          deps.toast(`Bought ${item.name}.`);
          render();
          refreshMeta();
        });
        list.appendChild(row);
      }
    } else {
      const entries = Object.entries(game.inventory)
        .map(([id, qty]) => ({ item: db.itemsById.get(id), qty }))
        .filter((x): x is { item: ItemDef; qty: number } => !!x.item && x.qty > 0);
      if (entries.length === 0) list.appendChild(el('<div class="empty-note">Nothing to sell.</div>'));
      for (const { item, qty } of entries) {
        const price = Math.max(1, Math.floor(item.price / 2));
        const row = el(`
          <div class="bag-row">
            <div><b>${item.name}</b><div class="tiny">×${qty} owned</div></div>
            <div class="bag-right"><span class="qty">+${price}◈</span><button class="btn tiny">Sell</button></div>
          </div>
        `);
        row.querySelector('button')?.addEventListener('click', () => {
          if (!removeItem(game, item.id, 1)) return;
          game.coins += price;
          deps.toast(`Sold ${item.name}.`);
          render();
          refreshMeta();
        });
        list.appendChild(row);
      }
    }
    host.appendChild(list);
  };
  const refreshMeta = (): void => {
    const meta = body.querySelector('.menu-meta');
    if (meta) meta.textContent = `${game.coins} ◈ motes`;
  };
  body.querySelector('[data-buy]')?.addEventListener('click', () => {
    mode = 'buy';
    body.querySelector('[data-buy]')!.classList.add('active');
    body.querySelector('[data-sell]')!.classList.remove('active');
    render();
  });
  body.querySelector('[data-sell]')?.addEventListener('click', () => {
    mode = 'sell';
    body.querySelector('[data-sell]')!.classList.add('active');
    body.querySelector('[data-buy]')!.classList.remove('active');
    render();
  });
  body.querySelector('[data-close]')?.addEventListener('click', () => {
    panel.remove();
    deps.onClosed?.();
  });
  render();
}

/* ============================================================== storage */

export function openStorage(root: HTMLElement, deps: MenuDeps): void {
  const { db, game } = deps;
  const panel = el('<div class="menu-screen screen storage"></div>');
  root.appendChild(panel);
  const render = (): void => {
    clear(panel);
    const col = (title: string, list: CreatureInstance[], where: 'party' | 'box'): HTMLElement => {
      const c = el(`<div class="storage-col"><h3>${title} (${list.length})</h3></div>`);
      list.forEach((p, i) => {
        const sp = db.speciesById.get(p.speciesId);
        if (!sp) return;
        const row = el(`
          <button class="storage-row">
            <span>${spriteImg(sp.art, 'front', 1).outerHTML}</span>
            <span>${sp.name} · Lv ${p.level}</span>
            <span class="tiny">${where === 'party' && i === 0 ? 'lead' : where === 'party' ? 'to box' : 'to party'}</span>
          </button>
        `);
        row.addEventListener('click', () => {
          if (where === 'party') {
            if (game.party.length <= 1 || i === 0) return;
            const [m] = game.party.splice(i, 1);
            game.box.push(m);
          } else {
            if (game.party.length >= 6) return;
            const [m] = game.box.splice(i, 1);
            game.party.push(m);
          }
          render();
        });
        c.appendChild(row);
      });
      return c;
    };
    panel.appendChild(el(`
      <div class="menu-header">
        <div class="menu-tabs"><span class="tab active">Thread Storage</span></div>
        <div class="menu-meta">deposit &amp; withdraw allies</div>
        <button class="btn tiny ghost" data-close>✕</button>
      </div>
    `));
    const cols = el('<div class="storage-cols"></div>');
    cols.appendChild(col('Party', game.party, 'party'));
    cols.appendChild(col('Storage', game.box, 'box'));
    panel.appendChild(cols);
    panel.querySelector('[data-close]')?.addEventListener('click', () => {
      panel.remove();
      deps.onClosed?.();
    });
  };
  render();
}

/* ========================================================== quest board */

export function openQuestBoard(root: HTMLElement, deps: MenuDeps, townId: string): void {
  const { db, game } = deps;
  const panel = el('<div class="menu-screen screen board"></div>');
  root.appendChild(panel);
  const avail = db.quests.filter((q) => questAvailable(db, game, q) && giverTown(q) === townId);
  const active = db.quests.filter((q) => game.quests[q.id]?.active && !game.quests[q.id]?.done);
  const render = (): void => {
    clear(panel);
    panel.appendChild(el(`
      <div class="menu-header">
        <div class="menu-tabs"><span class="tab active">Quest Board</span></div>
        <div class="menu-meta">posted work in this town</div>
        <button class="btn tiny ghost" data-close>✕</button>
      </div>
    `));
    const body = el('<div class="menu-body"></div>');
    panel.appendChild(body);
    const wrap = el('<div class="quest-list"></div>');
    const section = (title: string, qs: QuestDef[], canAccept: boolean): void => {
      if (!qs.length) return;
      wrap.appendChild(el(`<div class="quest-section">${title}</div>`));
      for (const q of qs) {
        const card = el(`
          <div class="quest-card ${q.kind}">
            <div class="quest-title">${q.title} <span class="chip cat">${q.kind}</span> <span class="tiny">★${q.difficulty}</span></div>
            <div class="tiny quest-summary">${q.summary}</div>
            <div class="tiny">Giver: ${db.characters.find((c) => c.id === q.giver)?.name ?? q.giver} · Reward ${q.rewards.coins}◈</div>
            ${canAccept ? '<button class="btn tiny" data-accept>Accept</button>' : ''}
          </div>
        `);
        card.querySelector('[data-accept]')?.addEventListener('click', () => {
          startQuest(game, q);
          deps.toast(`Accepted: ${q.title}`);
          render();
        });
        wrap.appendChild(card);
      }
    };
    section('Posted here', avail, true);
    section('Your active jobs', active, false);
    if (avail.length === 0 && active.length === 0) {
      wrap.appendChild(el('<div class="empty-note">Nothing posted right now.</div>'));
    }
    body.appendChild(wrap);
    panel.querySelector('[data-close]')?.addEventListener('click', () => {
      panel.remove();
      deps.onClosed?.();
    });
  };
  function giverTown(q: QuestDef): string {
    const giver = db.characters.find((c) => c.id === q.giver);
    return giver?.town ?? '';
  }
  render();
}

/* =============================================================== craft */

export function openCraft(root: HTMLElement, deps: MenuDeps, station: string | null): void {
  const { db, game } = deps;
  const panel = el('<div class="menu-screen screen craft"></div>');
  root.appendChild(panel);
  const render = (): void => {
    clear(panel);
    panel.appendChild(el(`
      <div class="menu-header">
        <div class="menu-tabs"><span class="tab active">Crafting${station ? ` · ${station}` : ' · field'}</span></div>
        <div class="menu-meta">${game.coins} ◈</div>
        <button class="btn tiny ghost" data-close>✕</button>
      </div>
    `));
    const body = el('<div class="menu-body"></div>');
    panel.appendChild(body);
    const wrap = el('<div class="bag-list"></div>');
    const recipes = station
      ? db.recipes.filter((r) => r.station === station)
      : db.recipes.filter((r) => r.station === 'campfire');
    const shown = recipes;
    if (shown.length === 0) wrap.appendChild(el('<div class="empty-note">No recipes for this station.</div>'));
    for (const r of shown.slice(0, 80)) {
      const result = db.itemsById.get(r.result.item);
      const skillId = r.skill?.id;
      const skillNeed = r.skill?.level ?? 1;
      const skillDef = skillId ? db.skills.find((s) => s.id === skillId) : undefined;
      const lv = skillDef && skillId ? skillLevel(skillDef, game.skills[skillId] ?? 0) : 1;
      const skillOk = lv >= skillNeed;
      const inputsOk = r.inputs.every((i) => (game.inventory[i.item] ?? 0) >= i.qty);
      const known = r.discovery === 'known' || (game.flags[`recipe_${r.id}`] ?? 0) > 0;
      const row = el(`
        <div class="bag-row">
          <div>
            <b>${result?.name ?? r.result.item}</b> ×${r.result.qty}
            <div class="tiny">${r.note}</div>
            <div class="tiny inputs">
              ${r.inputs.map((i) => {
                const have = game.inventory[i.item] ?? 0;
                return `<span class="${have >= i.qty ? 'ok' : 'bad'}">${db.itemsById.get(i.item)?.name ?? i.item} ${have}/${i.qty}</span>`;
              }).join(' · ')}
            </div>
            <div class="tiny">${skillId ?? 'skill'} Lv ${skillNeed} ${skillOk ? '✔' : `(you: ${lv})`}</div>
          </div>
          <div class="bag-right">
            <button class="btn tiny" ${inputsOk && skillOk && known ? '' : 'disabled'}>Craft</button>
          </div>
        </div>
      `);
      row.querySelector('button')?.addEventListener('click', () => {
        if (!inputsOk || !skillOk || !known) return;
        for (const i of r.inputs) removeItem(game, i.item, i.qty);
        addItem(game, r.result.item, r.result.qty);
        const lvlMsg = skillId ? skillXp(db, game, skillId, r.xp) : '';
        deps.toast(`Crafted ${result?.name ?? r.result.item}!${lvlMsg ? ' ' + lvlMsg : ''}`);
        for (const t of deps.notify({ kind: 'craft', item: r.result.item })) deps.toast(t);
        render();
      });
      wrap.appendChild(row);
    }
    body.appendChild(wrap);
    panel.querySelector('[data-close]')?.addEventListener('click', () => {
      panel.remove();
      deps.onClosed?.();
    });
  };
  render();
}
