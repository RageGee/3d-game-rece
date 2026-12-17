/**
 * Content validator — every rule the mission demands of the data foundation:
 * referential integrity, uniqueness, chart health, sourcing of recipe
 * ingredients, encounter sanity, evolution legality. Shared by the CLI (blocks
 * writing invalid content) and the test suite.
 */
import type { Bundle } from './build.ts';

export function validateBundle(b: Bundle): string[] {
  const errors: string[] = [];
  const err = (m: string): void => { errors.push(m); };

  /* ---- referential id sets ---- */
  const typeIds = new Set(b.types.defs.map((t) => t.id));
  const abilityIds = new Set(b.abilities.map((a) => a.id));
  const moveIds = new Set(b.moves.map((m) => m.id));
  const speciesIds = new Set(b.species.map((s) => s.id));
  const itemIds = new Set(b.items.map((i) => i.id));
  const biomeIds = new Set(b.biomes.map((x) => x.id));
  const characterIds = new Set(b.characters.map((c) => c.id));
  const shopIds = new Set(b.shops.map((s) => s.id));
  const ROLE_SET = new Set(['merchant', 'questGiver', 'guard', 'trainer', 'artisan', 'researcher',
    'healer', 'innkeep', 'station', 'villager', 'story', 'factionLeader', 'elder', 'bard', 'chef', 'warden']);
  const questIds = new Set(b.quests.map((q) => q.id));
  const battleIds = new Set(b.battles.map((x) => x.id));
  const skillIds = new Set(b.skills.map((s) => s.id));
  const lootIds = new Set(b.loot.map((l) => l.id));

  /* ---- types & chart ---- */
  const chart = b.types.chart;
  for (const a of typeIds) {
    if (!chart[a]) { err(`type ${a} missing chart row`); continue; }
    for (const d of typeIds) {
      const v = chart[a][d];
      if (v === undefined) err(`chart missing ${a}→${d}`);
      else if (![0, 0.5, 1, 2].includes(v)) err(`chart ${a}→${d} has invalid value ${v}`);
    }
    const se = Object.values(chart[a]).filter((v) => v === 2).length;
    if (a !== 'beast' && se < 1) err(`type ${a} has no super-effective matchups`);
    if (a === 'beast' && se > 0) err('beast is designed to have no super-effective moves');
  }
  for (const d of typeIds) {
    const weak = Object.keys(chart).filter((a) => chart[a][d] === 2).length;
    if (weak < 1) err(`type ${d} is never weak (defensive dead-end)`);
    if (weak > 6) err(`type ${d} has ${weak} weaknesses (overloaded)`);
    const immuneTo = Object.keys(chart).filter((a) => chart[a][d] === 0).length;
    if (immuneTo > 2) err(`type ${d} has ${immuneTo} immunities (too many)`);
  }

  /* ---- abilities ---- */
  const seenAb = new Set<string>();
  for (const a of b.abilities) {
    if (seenAb.has(a.id)) err(`duplicate ability id ${a.id}`);
    seenAb.add(a.id);
    if (!a.name.trim()) err(`ability ${a.id} has no name`);
    if (a.hooks.length === 0) err(`ability ${a.id} has no hooks`);
  }

  /* ---- moves ---- */
  const seenMove = new Set<string>();
  for (const m of b.moves) {
    if (seenMove.has(m.id)) err(`duplicate move id ${m.id}`);
    seenMove.add(m.id);
    if (!typeIds.has(m.type)) err(`move ${m.id} unknown type ${m.type}`);
    if (m.category === 'status' && m.power > 0) err(`status move ${m.id} has power`);
    if (m.category !== 'status' && m.power <= 0) {
      const effectDriven = m.effects.some((e) => e.op === 'fixedDamage' || e.op === 'percentDamage' || e.op === 'drainMax');
      if (!effectDriven) err(`damaging move ${m.id} has no power`);
    }
    if (m.pp <= 0 || m.pp > 40) err(`move ${m.id} bad pp ${m.pp}`);
    if (m.accuracy < 0 || m.accuracy > 100) err(`move ${m.id} bad accuracy ${m.accuracy}`);
    if (m.effects.length === 0) err(`move ${m.id} has no effects`);
    for (const e of m.effects) {
      if (e.op === 'applyStatus' && (e.chance < 0 || e.chance > 1)) err(`move ${m.id} bad status chance`);
    }
  }

  /* ---- species ---- */
  const seenSp = new Set<string>();
  const seenNames = new Set<string>();
  const seenDex = new Set<number>();
  for (const s of b.species) {
    if (seenSp.has(s.id)) err(`duplicate species id ${s.id}`);
    seenSp.add(s.id);
    if (seenNames.has(s.name.toLowerCase())) err(`duplicate species name ${s.name}`);
    seenNames.add(s.name.toLowerCase());
    if (seenDex.has(s.dex)) err(`duplicate dex ${s.dex} (${s.name})`);
    seenDex.add(s.dex);
    if (s.types.length < 1 || s.types.length > 2) err(`${s.name} bad type count`);
    for (const t of s.types) if (!typeIds.has(t)) err(`${s.name} unknown type ${t}`);
    const bs = s.baseStats;
    const total = bs.hp + bs.atk + bs.def + bs.spatk + bs.spdef + bs.spd;
    if (total < 250 || total > 680) err(`${s.name} base stat total ${total} out of band`);
    if (bs.hp < 20 || bs.atk < 20 || bs.def < 20 || bs.spatk < 20 || bs.spdef < 20 || bs.spd < 20)
      err(`${s.name} has a stat below 20`);
    for (const a of s.abilities.common) if (!abilityIds.has(a)) err(`${s.name} unknown ability ${a}`);
    if (!abilityIds.has(s.abilities.hidden)) err(`${s.name} unknown hidden ability ${s.abilities.hidden}`);
    for (const lm of s.levelMoves) if (!moveIds.has(lm.move)) err(`${s.name} unknown level move ${lm.move}`);
    for (const tm of s.tutorMoves) if (!moveIds.has(tm)) err(`${s.name} unknown tutor move ${tm}`);
    if (s.levelMoves.length < 4) err(`${s.name} learns only ${s.levelMoves.length} level moves`);
    if (s.levelMoves.length > 0) {
      const lvls = s.levelMoves.map((m) => m.level);
      if (Math.min(...lvls) > 5) err(`${s.name} first move at level ${Math.min(...lvls)} (too late)`);
      if (Math.max(...lvls) > 60) err(`${s.name} learns a move past level 60`);
    }
    for (const h of s.habitats) if (!biomeIds.has(h)) err(`${s.name} unknown habitat ${h}`);
    if (s.habitats.length === 0) err(`${s.name} has no habitats`);
    if (s.catchRate < 3 || s.catchRate > 255) err(`${s.name} catchRate ${s.catchRate}`);
    if (s.rarity === 'legendary' && !s.flags.legendary && !s.flags.mythical)
      err(`${s.name} rarity legendary without flag`);
    if (s.flags.legendary && s.rarity !== 'legendary') err(`${s.name} legendary flag but rarity ${s.rarity}`);
    if (!s.art.plan || s.art.palette.length !== 4) err(`${s.name} broken art recipe`);
    if (!s.lore || s.lore.length < 30) err(`${s.name} lore too short`);
    if (s.name.length > 14) err(`${s.name} name too long (${s.name.length})`);
  }

  /* ---- evolutions ---- */
  const evoFrom = new Map<string, string[]>();
  for (const e of b.evolutions) {
    if (!speciesIds.has(e.from)) err(`evolution from unknown species ${e.from}`);
    if (!speciesIds.has(e.to)) err(`evolution to unknown species ${e.to}`);
    if (e.from === e.to) err(`self-evolution ${e.from}`);
    const arr = evoFrom.get(e.from) ?? [];
    arr.push(e.to);
    evoFrom.set(e.from, arr);
    if (e.method.kind === 'item' && !itemIds.has(e.method.item)) err(`evolution ${e.from} unknown item ${e.method.item}`);
    if (e.method.kind === 'location' && !biomeIds.has(e.method.biome)) err(`evolution ${e.from} unknown biome ${e.method.biome}`);
    if (e.method.kind === 'move' && !moveIds.has(e.method.move)) err(`evolution ${e.from} unknown move ${e.method.move}`);
  }
  for (const [from, tos] of evoFrom) {
    if (tos.length > 1) err(`species ${from} evolves into ${tos.length} targets (branches unsupported)`);
    const sp = b.species.find((s) => s.id === from);
    if (sp && sp.rarity === 'legendary') err(`legendary ${from} evolves`);
  }
  // chains terminate: no cycles
  for (const s of b.species) {
    let cur = s.id;
    const seen = new Set<string>();
    while (evoFrom.has(cur)) {
      if (seen.has(cur)) { err(`evolution cycle at ${s.id}`); break; }
      seen.add(cur);
      cur = evoFrom.get(cur)![0];
    }
  }

  /* ---- items & recipes ---- */
  const seenItem = new Set<string>();
  for (const it of b.items) {
    if (seenItem.has(it.id)) err(`duplicate item id ${it.id}`);
    seenItem.add(it.id);
    if (it.price < it.sellPrice) err(`item ${it.id} price < sellPrice`);
    if (it.category === 'weapon' && !it.weaponClass) err(`weapon ${it.id} missing weaponClass`);
    if (it.category === 'weapon' && !it.slot) err(`weapon ${it.id} missing slot`);
    if ((it.category === 'armor' || it.category === 'accessory') && !it.slot) err(`${it.category} ${it.id} missing slot`);
    if (it.category === 'tool' && (!it.gatherSkill || !it.gatherPower)) err(`tool ${it.id} missing gather data`);
    if (it.gatherSkill && !skillIds.has(it.gatherSkill)) err(`item ${it.id} unknown skill ${it.gatherSkill}`);
    if (it.category === 'sigil' && !it.effects?.some((e) => e.op === 'captureBonus'))
      err(`sigil ${it.id} has no captureBonus`);
  }

  // Recipes: every ingredient must be sourceable (material/component/tool drops
  // or gatherable), every result must be a real item, no dead-end chains.
  const sourceable = new Set<string>();
  for (const it of b.items) {
    if (it.category === 'material' || it.category === 'component' || it.category === 'quest') sourceable.add(it.id);
  }
  // loot tables source materials
  for (const lt of b.loot) for (const e of lt.entries) {
    if (!itemIds.has(e.item)) err(`loot ${lt.id} unknown item ${e.item}`);
    else sourceable.add(e.item);
  }
  for (const sh of b.shops) for (const st of sh.inventory) {
    if (!itemIds.has(st.item)) err(`shop ${sh.id} unknown item ${st.item}`);
    else sourceable.add(st.item);
  }
  const recipeResults = new Set<string>();
  for (const r of b.recipes) {
    if (!itemIds.has(r.result.item)) err(`recipe ${r.id} unknown result ${r.result.item}`);
    recipeResults.add(r.result.item);
    for (const i of r.inputs) {
      if (!itemIds.has(i.item)) err(`recipe ${r.id} unknown input ${i.item}`);
    }
    if (r.skill && !skillIds.has(r.skill.id)) err(`recipe ${r.id} unknown skill ${r.skill.id}`);
  }
  for (const r of b.recipes) {
    for (const i of r.inputs) {
      const okSource = sourceable.has(i.item) || recipeResults.has(i.item) ||
        b.items.find((x) => x.id === i.item)?.category === 'material';
      if (!okSource) err(`recipe ${r.id} input ${i.item} has no source (not loot/shop/material)`);
    }
  }
  for (const it of b.items) {
    if ((it.category === 'material' || it.category === 'component') && !sourceable.has(it.id) && !recipeResults.has(it.id))
      err(`material ${it.id} has no source (not in any loot table or shop)`);
  }

  /* ---- encounters ---- */
  const encTableIds = new Set<string>();
  for (const t of b.encounters) {
    if (encTableIds.has(t.id)) err(`duplicate encounter table ${t.id}`);
    encTableIds.add(t.id);
    if (!biomeIds.has(t.id)) err(`encounter table ${t.id} has no biome`);
    if (t.thicket.length === 0) err(`encounter table ${t.id} empty`);
    let totalW = 0;
    for (const e of t.thicket) {
      if (!speciesIds.has(e.species)) err(`encounter ${t.id} unknown species ${e.species}`);
      if (e.minLevel < 1 || e.maxLevel < e.minLevel) err(`encounter ${t.id} bad level range`);
      if (e.weight <= 0) err(`encounter ${t.id} non-positive weight`);
      totalW += e.weight;
      const sp = b.species.find((s) => s.id === e.species);
      if (sp && !sp.habitats.includes(t.id)) err(`encounter ${t.id} lists ${e.species} which does not live there`);
    }
    if (totalW <= 0) err(`encounter ${t.id} total weight 0`);
  }
  for (const s of b.species) {
    if (s.rarity === 'legendary' || s.rarity === 'epic') continue;
    const appears = b.encounters.some((t) => t.thicket.some((e) => e.species === s.id));
    const reachedByEvolution = b.evolutions.some((e) => e.to === s.id);
    if (!appears && !reachedByEvolution)
      err(`species ${s.name} (${s.id}) is unobtainable — no encounter and nothing evolves into it`);
  }

  /* ---- shops ---- */
  const seenShop = new Set<string>();
  const shopKinds = new Set(['general', 'weapon', 'armor', 'apothecary', 'sigil', 'grocer', 'oddities']);
  for (const sh of b.shops) {
    if (seenShop.has(sh.id)) err(`duplicate shop ${sh.id}`);
    seenShop.add(sh.id);
    if (!shopKinds.has(sh.kind)) err(`shop ${sh.id} bad kind ${sh.kind}`);
    if (sh.inventory.length < 3) err(`shop ${sh.id} too small (${sh.inventory.length})`);
    if (sh.buyRate <= 0 || sh.buyRate > 1) err(`shop ${sh.id} bad buyRate`);
    for (const st of sh.inventory) {
      if (!itemIds.has(st.item)) err(`shop ${sh.id} unknown item ${st.item}`);
      if (typeof st.price !== 'number' || st.price <= 0) err(`shop ${sh.id} missing price for ${st.item}`);
    }
  }

  /* ---- characters ---- */
  const seenCh = new Set<string>();
  const seenChName = new Set<string>();
  for (const c of b.characters) {
    if (seenCh.has(c.id)) err(`duplicate character id ${c.id}`);
    seenCh.add(c.id);
    if (seenChName.has(c.name)) err(`duplicate character name ${c.name}`);
    seenChName.add(c.name);
    if (!c.town || (!biomeFreeTown(b, c.town) && c.town !== 'road')) err(`character ${c.id} unknown town ${c.town}`);
    if (!c.faction || !b.factions.some((f) => f.id === c.faction)) err(`character ${c.id} unknown faction ${c.faction}`);
    if (c.shopId && !shopIds.has(c.shopId)) err(`character ${c.id} unknown shop ${c.shopId}`);
    for (const q of c.questIds ?? []) if (!questIds.has(q)) err(`character ${c.id} unknown quest ${q}`);
    if (!ROLE_SET.has(c.role)) err(`character ${c.id} bad role ${c.role}`);
    if (!Array.isArray(c.personality) || c.personality.length < 2) err(`character ${c.id} bad personality`);
    if (typeof c.portraitSeed !== 'number') err(`character ${c.id} missing portraitSeed`);
    const ap = c.appearance;
    if (!ap || !ap.skin || !ap.hair || !ap.hairColor || !ap.outfit || !ap.outfitColor || !ap.build) err(`character ${c.id} incomplete appearance`);
    if (c.relationship && !characterIds.has(c.relationship.ch2)) err(`character ${c.id} unknown relationship target ${c.relationship.ch2}`);
    if (c.role === 'trainer' && (!c.trainer || c.trainer.team.length === 0)) err(`trainer ${c.id} has no team`);
    if (c.trainer) {
      if (!(c.trainer.reward > 0)) err(`trainer ${c.id} bad reward`);
      if (!c.trainer.winLine || !c.trainer.loseLine) err(`trainer ${c.id} missing win/lose lines`);
      for (const t of c.trainer.team) {
        if (!speciesIds.has(t.species)) err(`trainer ${c.id} unknown species ${t.species}`);
        if (t.level < 1 || t.level > 75) err(`trainer ${c.id} bad level ${t.level}`);
      }
    }
    if (!c.greeting || !c.farewell) err(`character ${c.id} missing dialogue lines`);
  }

  /* ---- quests ---- */
  const seenQ = new Set<string>();
  for (const q of b.quests) {
    if (seenQ.has(q.id)) err(`duplicate quest ${q.id}`);
    seenQ.add(q.id);
    if (!characterIds.has(q.giver)) err(`quest ${q.id} unknown giver ${q.giver}`);
    if (q.objectives.length === 0) err(`quest ${q.id} has no objectives`);
    if (!(q.difficulty >= 1 && q.difficulty <= 5)) err(`quest ${q.id} bad difficulty`);
    for (const o of q.objectives) {
      if (o.count < 1) err(`quest ${q.id} objective count < 1`);
      if (!o.label) err(`quest ${q.id} objective missing label`);
      if (!o.kind) err(`quest ${q.id} objective missing kind`);
      if (o.biome && !b.biomes.some((bi) => bi.id === o.biome)) err(`quest ${q.id} unknown biome ${o.biome}`);
      if (o.kind === 'catch' || o.kind === 'defeat') {
        if (o.species && !speciesIds.has(o.species)) err(`quest ${q.id} unknown species ${o.species}`);
        if (o.type && !typeIds.has(o.type)) err(`quest ${q.id} unknown type ${o.type}`);
        if (!o.species && !o.type && !o.biome) err(`quest ${q.id} catch/defeat objective needs species, type or biome`);
      }
      if ((o.kind === 'gather' || o.kind === 'craft' || o.kind === 'deliver') && (!o.item || !itemIds.has(o.item)))
        err(`quest ${q.id} unknown item ${o.item}`);
      if (o.kind === 'deliver' && o.target && !characterIds.has(o.target))
        err(`quest ${q.id} unknown deliver target ${o.target}`);
      if (o.kind === 'talk' && o.target && !characterIds.has(o.target))
        err(`quest ${q.id} unknown talk target ${o.target}`);
      if (o.kind === 'reach' && !o.biome && o.target && !b.world.pois.some((p) => p.id === o.target) && !b.world.towns.some((t) => t.id === o.target))
        err(`quest ${q.id} unknown reach target ${o.target}`);
      if (o.kind === 'reach' && !o.biome && !o.target) err(`quest ${q.id} reach objective needs target or biome`);
      if (o.kind === 'boss' && o.target && !battleIds.has(o.target))
        err(`quest ${q.id} unknown battle ${o.target}`);
    }
    for (const r of q.rewards.items) if (!itemIds.has(r.item)) err(`quest ${q.id} unknown reward item ${r.item}`);
    for (const p of q.prerequisites ?? []) if (!questIds.has(p)) err(`quest ${q.id} unknown prerequisite ${p}`);
    if (q.next && !questIds.has(q.next)) err(`quest ${q.id} unknown next ${q.next}`);
    if (!q.lines) err(`quest ${q.id} missing spoken lines`);
  }

  /* ---- battles ---- */
  for (const bt of b.battles) {
    if (bt.team.length === 0) err(`battle ${bt.id} has no team`);
    for (const t of bt.team) {
      if (!speciesIds.has(t.species)) err(`battle ${bt.id} unknown species ${t.species}`);
      if (t.level < 1 || t.level > 80) err(`battle ${bt.id} bad level ${t.level}`);
    }
    if (!bt.reward || bt.reward.coins < 0 || bt.reward.exp < 0) err(`battle ${bt.id} bad reward`);
    for (const it of bt.reward.items) if (!itemIds.has(it.item) || it.qty < 1) err(`battle ${bt.id} bad reward item ${it.item}`);
    if (!bt.intro || !bt.winLine || !bt.loseLine) err(`battle ${bt.id} missing lines`);
    if (!['trainer', 'leader', 'rift', 'boss', 'rival'].includes(bt.kind)) err(`battle ${bt.id} bad kind ${bt.kind}`);
    if (bt.reward.standing && !b.factions.some((f) => f.id === bt.reward.standing!.faction)) err(`battle ${bt.id} unknown standing faction`);
  }

  /* ---- dialogue ---- */
  for (const g of b.dialogue) {
    if (!g.nodes[g.entry]) err(`dialogue ${g.id} missing entry node ${g.entry}`);
    for (const [nid, node] of Object.entries(g.nodes)) {
      if (!node.text) err(`dialogue ${g.id}/${nid} empty text`);
      for (const ch of node.choices ?? []) {
        if (ch.next !== 'end' && !g.nodes[ch.next]) err(`dialogue ${g.id}/${nid} broken choice → ${ch.next}`);
      }
      if (node.next && node.next !== 'end' && !g.nodes[node.next]) err(`dialogue ${g.id}/${nid} broken next → ${node.next}`);
      const eff = node.effect ?? node.choices?.find((c) => c.effect)?.effect;
      if (eff) {
        if (eff.type === 'startQuest' && !questIds.has(eff.quest)) err(`dialogue ${g.id}/${nid} unknown quest ${eff.quest}`);
        if (eff.type === 'openShop' && !shopIds.has(eff.shop)) err(`dialogue ${g.id}/${nid} unknown shop ${eff.shop}`);
        if (eff.type === 'battle' && !battleIds.has(eff.battle)) err(`dialogue ${g.id}/${nid} unknown battle ${eff.battle}`);
        if ((eff.type === 'giveItem' || eff.type === 'takeItem') && !itemIds.has(eff.item))
          err(`dialogue ${g.id}/${nid} unknown item ${eff.item}`);
      }
    }
  }

  /* ---- world ---- */
  const townIds = new Set(b.world.towns.map((t) => t.id));
  for (const f of b.factions) {
    if (!townIds.has(f.hq)) err(`faction ${f.id} unknown hq ${f.hq}`);
    if (!characterIds.has(f.leader)) err(`faction ${f.id} unknown leader ${f.leader}`);
  }
  for (const r of b.world.roads) {
    if (!townIds.has(r.from) || !townIds.has(r.to)) err(`road references unknown town`);
  }
  if (!townIds.has(b.world.startTown)) err(`startTown ${b.world.startTown} missing`);
  for (const p of b.world.pois) {
    if (!biomeIds.has(p.biome)) err(`poi ${p.id} unknown biome ${p.biome}`);
    if (p.battle && !battleIds.has(p.battle)) err(`poi ${p.id} unknown battle ${p.battle}`);
    if (p.loot && !lootIds.has(p.loot)) err(`poi ${p.id} unknown loot ${p.loot}`);
  }
  for (const t of b.world.towns) {
    if (!biomeIds.has(t.biome)) err(`town ${t.id} unknown biome ${t.biome}`);
    if (t.buildings.length < 4) err(`town ${t.id} has too few buildings`);
    if (t.stationSpots.length !== t.stations.length) err(`town ${t.id} station spots != stations`);
  }

  /* ---- faction leaders must exist as characters (checked above) ---- */
  return errors;
}

function biomeFreeTown(b: Bundle, townId: string): boolean {
  return b.world.towns.some((t) => t.id === townId);
}
