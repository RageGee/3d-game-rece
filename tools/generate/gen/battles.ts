/**
 * Battle definitions: rift bosses (ids fixed by world.ts), the final boss,
 * story warden duels and the rival escalation.
 */
import type { BattleDef, SpeciesDef, TownDef, WorldDef } from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

interface TeamSlot { species: string; level: number }

function teamOf(
  g: Gen, species: SpeciesDef[], biomePool: string[], count: number,
  baseLevel: number, opts: { preferType?: string; excludeLegendaries?: boolean } = {},
): TeamSlot[] {
  const pool = species.filter((s) =>
    (!opts.excludeLegendaries || !s.flags.legendary) &&
    s.habitats.some((h) => biomePool.includes(h)) &&
    (!opts.preferType || s.types[0] === opts.preferType || s.types.includes(opts.preferType as never)));
  const out: TeamSlot[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count && pool.length > 0; i++) {
    const pick = pool[g.int(0, pool.length - 1)];
    if (used.has(pick.id)) continue;
    used.add(pick.id);
    out.push({ species: pick.id, level: baseLevel + g.int(-2, 2) });
  }
  // fall back to any non-legendary if habitats missed
  if (out.length < Math.min(count, 3)) {
    for (const s of species) {
      if (out.length >= count) break;
      if (used.has(s.id) || s.flags.legendary) continue;
      if (opts.excludeLegendaries && s.flags.legendary) continue;
      used.add(s.id);
      out.push({ species: s.id, level: baseLevel + g.int(-1, 1) });
    }
  }
  return out;
}

export function buildBattles(
  seed: number = MASTER_SEED,
  species: SpeciesDef[],
  world: WorldDef,
): BattleDef[] {
  const g = new Gen(subSeed(seed, 'battles'));
  const battles: BattleDef[] = [];

  const add = (b: BattleDef): void => { battles.push(b); };

  /* ---------------- rift POI bosses (ids match world.ts) -------------- */
  const riftSpecs: { id: string; name: string; biome: string; level: number; type?: string; intro: string }[] = [
    { id: 'bt_rift_silkenmaw', name: 'Rift: Silkenmaw', biome: 'forest', level: 14, type: 'chitin', intro: 'The silk here moves against the wind. Something is weaving you in.' },
    { id: 'bt_rift_drownedchapel', name: 'Rift: Drowned Chapel', biome: 'marsh', level: 18, type: 'tidal', intro: 'Bells ring under water. The congregation never left.' },
    { id: 'bt_rift_glassvault', name: 'Rift: Glassvault', biome: 'desert', level: 22, type: 'stone', intro: 'Every mirror in the vault shows a different sky.' },
    { id: 'bt_rift_embercrypt', name: 'Rift: Embercrypt', biome: 'volcanic', level: 27, type: 'ember', intro: 'The dead here keep warm the only way they know.' },
    { id: 'bt_rift_frostspire', name: 'Rift: Frostspire', biome: 'snow', level: 31, type: 'frost', intro: 'Your breath freezes before it leaves you. The spire inhales.' },
    { id: 'bt_rift_gloamgate', name: 'Rift: Gloamgate', biome: 'nightwood', level: 35, type: 'umbral', intro: 'The gate has no other side — only deeper night.' },
    { id: 'bt_rift_starfallmaw', name: 'Rift: Starfall Maw', biome: 'highlands', level: 40, type: 'wisp', intro: 'A wound in the sky that chewed its way down.' },
  ];

  for (const spec of riftSpecs) {
    const team = teamOf(g, species, [spec.biome], 4, spec.level, { excludeLegendaries: true, preferType: spec.type });
    add({
      id: spec.id,
      name: spec.name,
      kind: 'boss',
      team,
      intro: spec.intro,
      win: 'The rift frays shut with a sound like a held breath released.',
      lose: 'You wake outside the rift, your threads cut short.',
      rewards: { coins: 400 + spec.level * 30, items: [{ item: 'it_pot_greater_tonic', count: 2 }] },
    });
  }

  /* --------------------------- wardens ------------------------------- */
  const wardens: { id: string; name: string; biome: string; level: number; type: string; intro: string; lose: string }[] = [
    { id: 'bt_warden_verdant', name: 'Warden Verdant Duel', biome: 'forest', level: 16, type: 'verdant', intro: 'The First Seal holds only for those who answer root with root.', lose: 'The Warden lowers her staff. "Your thread is looser than it looks. Rest and return."' },
    { id: 'bt_warden_iron', name: 'Warden Iron Duel', biome: 'desert', level: 24, type: 'alloy', intro: 'Iron does not yield to enthusiasm. Show me weight.', lose: 'The Warden nods once. "Steel remembers every hit. So do I."' },
    { id: 'bt_warden_aether', name: 'Warden Aether Duel', biome: 'ruins', level: 32, type: 'mystic', intro: 'The Third Seal is a question. Answer it in turns.', lose: 'The Aether laughs softly. "An honest answer. Come back when it is complete."' },
  ];
  for (const w of wardens) {
    const team = teamOf(g, species, [w.biome], 4, w.level, { excludeLegendaries: true, preferType: w.type });
    add({
      id: w.id, name: w.name, kind: 'duel', team, intro: w.intro,
      win: 'The Seal blooms open, light pouring through the weave.',
      lose: w.lose,
      rewards: { coins: 500 + w.level * 40, items: [{ item: 'it_pot_greater_tonic', count: 2 }], standing: { loomwardens: 2 } },
    });
  }

  /* --------------------------- story duels --------------------------- */
  const captainTeam = teamOf(g, species, ['meadow', 'coast'], 3, 6, { excludeLegendaries: true });
  add({
    id: 'bt_story_captain', name: "Captain's Trial", kind: 'duel', team: captainTeam,
    intro: 'Rules first: no fainting hearts. Show me you can hold a line.',
    win: 'Not bad for a raw thread. The wilds will test you harder.',
    lose: 'Hold your nerve and your line. Try again when you are ready.',
    rewards: { coins: 200, items: [{ item: 'it_sigil_woven', count: 2 }] },
  });

  const rivalSets: { id: string; biome: string; level: number; intro: string; win: string; lose: string }[] = [
    { id: 'bt_rival_1', biome: 'forest', level: 10, intro: 'You again? Fine — first real contest. No complaints about type matchups!', win: 'Tch. Beginner luck. The next one will not be so friendly.', lose: 'Ha! Told you my thread was tighter. Rematch when you stop tripping.', },
    { id: 'bt_rival_2', biome: 'highlands', level: 22, intro: 'I have been training in the wind up here. It does not go easy. Neither will I.', win: 'The wind favors you today. I will find a calmer sky.', lose: 'Still all enthusiasm and no footing. I will keep the score.', },
    { id: 'bt_rival_3', biome: 'nightwood', level: 34, intro: 'Last one. Whatever happens here, we walk out together or not at all.', win: 'Then I can finally stop looking over my shoulder. Go seal the Loom.', lose: 'I cannot carry this alone — so carry me to the finish. Go.', },
  ];
  for (const r of rivalSets) {
    const team = teamOf(g, species, [r.biome], 4, r.level, { excludeLegendaries: true });
    add({
      id: r.id, name: `Rival Duel (${r.biome})`, kind: 'rival', team,
      intro: r.intro, win: r.win, lose: r.lose,
      rewards: { coins: 300 + r.level * 25, items: [{ item: 'it_pot_revive', count: 1 }] },
    });
  }

  /* --------------------------- final boss ---------------------------- */
  const finalTeam: TeamSlot[] = [];
  const finalPool = species.filter((s) => s.rarity === 'legendary' && s.flags.mythical);
  const poolPick = finalPool.length >= 3 ? finalPool : species.filter((s) => s.rarity === 'legendary');
  const usedFinal = new Set<string>();
  for (const s of poolPick) {
    if (finalTeam.length >= 3) break;
    usedFinal.add(s.id);
    finalTeam.push({ species: s.id, level: 48 });
  }
  for (const t of ['umbral', 'wisp', 'mystic']) {
    const fill = teamOf(g, species, ['nightwood', 'ruins', 'highlands'], 1, 46, { excludeLegendaries: true, preferType: t });
    for (const f of fill) {
      if (finalTeam.length >= 5) break;
      if (!usedFinal.has(f.species)) { usedFinal.add(f.species); finalTeam.push(f); }
    }
  }
  while (finalTeam.length < 5) {
    const any = species.find((s) => !usedFinal.has(s.id) && !s.flags.legendary);
    if (!any) break;
    usedFinal.add(any.id);
    finalTeam.push({ species: any.id, level: 46 });
  }
  add({
    id: 'bt_final_frayhand', name: 'The Frayhand', kind: 'boss', team: finalTeam,
    intro: 'You are late. The Loom unravels either way — the only question is what I build from the threads.',
    win: 'The Frayhand laughs as the light closes in. "Then weave. Show me it was worth the world."',
    lose: 'The last seal cracks. Somewhere, the Loom lets out a sound like tearing silk.',
    rewards: { coins: 10000, items: [{ item: 'it_sigil_prism', count: 1 }, { item: 'it_core_mythic_thread', count: 1 }] },
    prereqLevel: 40,
  });

  /* world reference unused beyond biome pools — keep signature honest */
  void world;
  return battles;
}
