/**
 * Quest factory — main story chain (8), faction quests (6), ~118 side quests.
 * Schema-conformant QuestDef: difficulty, prerequisites, objectives with
 * kind+label, lines. questIds are written back onto giver characters.
 */
import type {
  CharacterDef, ItemDef, QuestDef, QuestObjective, QuestRewards, TownDef,
} from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

function obj(
  kind: QuestObjective['kind'], count: number, label: string,
  rest: Partial<QuestObjective> = {},
): QuestObjective {
  return { kind, count, label, ...rest };
}

function reward(g: Gen, tier: number, extra: Partial<QuestRewards> = {}): QuestRewards {
  const coins = Math.round((120 + tier * 140) * (0.9 + g.float() * 0.4) / 10) * 10;
  const pool = ['it_pot_mending_tonic', 'it_cure_salve', 'it_sigil_woven', 'it_pot_bait', 'it_food_weaver_biscuit'];
  if (tier >= 2) pool.push('it_pot_greater_tonic', 'it_cure_panacea', 'it_pot_revive', 'it_pot_ether');
  if (tier >= 3) pool.push('it_pot_superior_tonic', 'it_pot_greater_revive', 'it_sigil_fine', 'it_pot_exp');
  if (tier >= 4) pool.push('it_pot_whole_tonic', 'it_sigil_master', 'it_pot_greater_revive', 'it_pot_elixir');
  const items = g.chance(0.75)
    ? [{ item: pool[g.int(0, pool.length - 1)], qty: 1 + g.int(0, tier >= 3 ? 1 : 0) }]
    : [];
  const skillXp = [{ skill: g.pick(['logging', 'mining', 'herbalism', 'foraging', 'fishing', 'cooking', 'smithing', 'weaving', 'alchemy'] as const), amount: 25 + tier * 15 }];
  return { coins, exp: 100 + tier * 80, items, skillXp, ...extra };
}

export function buildQuests(
  seed: number = MASTER_SEED,
  characters: CharacterDef[],
  items: ItemDef[],
  towns: TownDef[],
): QuestDef[] {
  const g = new Gen(subSeed(seed, 'quests'));
  const quests: QuestDef[] = [];
  const itemIds = new Set(items.map((i) => i.id));
  const townTier = new Map(towns.map((t) => [t.id, t.tier]));
  const townName = new Map(towns.map((t) => [t.id, t.name]));

  /* ------------------------- main story chain ------------------------ */
  const main: { id: string; title: string; summary: string; giver: string; prerequisites: string[]; difficulty: 1 | 2 | 3 | 4 | 5; objectives: QuestObjective[]; rewards: QuestRewards; lines: QuestDef['lines'] }[] = [
    {
      id: 'q_main_first_thread', title: 'The First Thread',
      summary: 'Report to Captain Hadwin for your trial — the wilds are no place for an untested weaver.',
      giver: 'ch_story_captain', prerequisites: [], difficulty: 1,
      objectives: [obj('talk', 1, 'Report to Captain Hadwin at the Loomreach gate', { target: 'ch_story_captain' })],
      rewards: { coins: 150, exp: 120, items: [{ item: 'it_sigil_woven', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'Show me you can hold a line. My team is waiting in the meadow.',
        progress: 'Posture, patience, and a tidy line. Begin when ready.',
        complete: 'Not bad for a raw thread. The wilds will test you harder.',
      },
    },
    {
      id: 'q_main_rivalry', title: 'A Friendly Rival',
      summary: 'Wren Ravenscar wants a proper contest before you leave Loomreach.',
      giver: 'ch_story_wren', prerequisites: ['q_main_first_thread'], difficulty: 1,
      objectives: [obj('boss', 1, 'Beat Wren Ravenscar in the forest thicket', { target: 'bt_rival_1' })],
      rewards: { coins: 250, exp: 220, items: [{ item: 'it_pot_greater_tonic', qty: 2 }], skillXp: [] },
      lines: {
        accept: 'You again! Good — I was worried the road would get boring. Meet me where the trees thicken.',
        progress: 'Still waiting in the thicket. Do not keep a rival waiting.',
        complete: 'Tch. Beginner luck. The next one will not be so friendly.',
      },
    },
    {
      id: 'q_main_seal_verdant', title: 'The Verdant Seal',
      summary: 'Reach Thornhaven and answer Warden Eira’s trial to open the first Loom Seal.',
      giver: 'ch_story_verdant', prerequisites: ['q_main_rivalry'], difficulty: 2,
      objectives: [
        obj('reach', 1, 'Travel to Thornhaven', { target: 'thornhaven' }),
        obj('boss', 1, 'Defeat Warden Eira Willowmere', { target: 'bt_warden_verdant' }),
      ],
      rewards: { coins: 600, exp: 500, items: [{ item: 'it_stone_grove', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'The grove decides who is worthy. Walk to Thornhaven and find me beneath the First Trees.',
        progress: 'The grove waits. So does the Seal.',
        complete: 'The Seal blooms open. One third of the Loom remembers itself.',
      },
    },
    {
      id: 'q_main_seal_iron', title: 'The Iron Seal',
      summary: 'Cross to Emberfall and steel yourself against Warden Torin’s trial.',
      giver: 'ch_story_iron', prerequisites: ['q_main_seal_verdant'], difficulty: 3,
      objectives: [
        obj('reach', 1, 'Travel to Emberfall', { target: 'emberfall' }),
        obj('boss', 1, 'Defeat Warden Torin Ironwood', { target: 'bt_warden_iron' }),
      ],
      rewards: { coins: 900, exp: 900, items: [{ item: 'it_stone_iron', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'Steel does not care about excuses. Meet me at the forge-yard in Emberfall.',
        progress: 'The forge-yard is east of the square. Do not wander into the slag pits.',
        complete: 'Steel remembers every hit. So do I. The second Seal holds.',
      },
    },
    {
      id: 'q_main_seal_aether', title: 'The Aether Seal',
      summary: 'Journey to Frostmere and answer Warden Selene’s question in turns.',
      giver: 'ch_story_aether', prerequisites: ['q_main_seal_iron'], difficulty: 4,
      objectives: [
        obj('reach', 1, 'Travel to Frostmere', { target: 'frostmere' }),
        obj('boss', 1, 'Defeat Warden Selene Quillhollow', { target: 'bt_warden_aether' }),
      ],
      rewards: { coins: 1200, exp: 1500, items: [{ item: 'it_stone_prism', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'The Third Seal is a question. Meet me where the wind writes on stone — Frostmere.',
        progress: 'The wind is patient. Are you?',
        complete: 'An honest answer. The third Seal sings. Only Frayhold remains.',
      },
    },
    {
      id: 'q_main_rift_hunt', title: 'Frayed Ground',
      summary: 'Ossian Stillpond needs proof the rifts are fraying: silence any rift.',
      giver: 'ch_story_keeper', prerequisites: ['q_main_seal_aether'], difficulty: 4,
      objectives: [obj('boss', 1, 'Close the Silkenmaw rift in the forest', { target: 'bt_rift_silkenmaw' })],
      rewards: { coins: 800, exp: 1200, items: [{ item: 'it_pot_greater_revive', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'The rifts hum in three directions at once. Silence one — any one — and bring me what it leaves behind.',
        progress: 'Any rift. The forest one is closest, if courage is scarce.',
        complete: 'Yes... that sound. The weave is thinner than I feared. Go to Starfall.',
      },
    },
    {
      id: 'q_main_frayhold', title: 'The Frayhand',
      summary: 'Travel to Starfall and confront the Frayhand at the mouth of the rift.',
      giver: 'ch_story_frayhand', prerequisites: ['q_main_rift_hunt'], difficulty: 5,
      objectives: [
        obj('reach', 1, 'Travel to Starfall', { target: 'starfall' }),
        obj('boss', 1, 'Defeat the Frayhand', { target: 'bt_final_frayhand' }),
      ],
      rewards: { coins: 5000, exp: 5000, items: [{ item: 'it_core_mythic_thread', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'You stitched your way all this way to stop me? Meet me at the mouth of the maw.',
        progress: 'The maw waits above Starfall. So do I.',
        complete: 'The Frayhand laughs as the light closes in. "Then weave. Show me it was worth the world."',
      },
    },
    {
      id: 'q_main_reweave', title: 'Reweave the World',
      summary: 'Return to the Loomkeeper with the Frayhand’s thread and finish the tale.',
      giver: 'ch_story_keeper', prerequisites: ['q_main_frayhold'], difficulty: 5,
      objectives: [
        obj('reach', 1, 'Return to Loomreach', { target: 'loomreach' }),
        obj('gather', 1, 'Carry the Frayhand’s mythic thread', { item: 'it_core_mythic_thread' }),
      ],
      rewards: { coins: 10000, exp: 10000, items: [{ item: 'it_sigil_prism', qty: 1 }], skillXp: [] },
      lines: {
        accept: 'Bring me the thread he dropped. We will knit the Loom whole — together, one last time.',
        progress: 'The Loom hums without you. It would rather hum with.',
        complete: 'There. Hold still... done. The world exhales, and somewhere a bell rings that has not rung in years. You did it — you actually did it.',
      },
    },
  ];

  for (let i = 0; i < main.length; i++) {
    const spec = main[i];
    quests.push({
      id: spec.id, title: spec.title, summary: spec.summary, kind: 'main',
      giver: spec.giver,
      prerequisites: spec.prerequisites,
      difficulty: spec.difficulty,
      objectives: spec.objectives, rewards: spec.rewards, lines: spec.lines,
      next: main[i + 1]?.id,
    });
  }

  /* ------------------------- faction quests -------------------------- */
  const factionQuests: { id: string; giver: string; objective: QuestObjective; title: string; summary: string; faction: string }[] = [
    { id: 'q_faction_patrol', giver: 'ch_story_reeve', faction: 'loomwardens', title: 'Thread Patrol', summary: 'The Loomwardens need eyes on the roads: win 3 wild encounters near Loomreach.', objective: obj('defeat', 3, 'Win 3 wild battles in the meadow', { biome: 'meadow' }) },
    { id: 'q_faction_grove', giver: 'ch_story_verdant', faction: 'verdantConcord', title: 'Root and Rain', summary: 'The Concord’s seedlings need marsh herbs: gather 5 Marshreed.', objective: obj('gather', 5, 'Gather 5 Marshreed', { item: 'it_herb_marshreed' }) },
    { id: 'q_faction_steel', giver: 'ch_story_iron', faction: 'ironSynod', title: 'Cold Iron', summary: 'The Synod’s furnaces run short: gather 6 Iron Ore.', objective: obj('gather', 6, 'Gather 6 Iron Ore', { item: 'it_ore_iron' }) },
    { id: 'q_faction_inquiry', giver: 'ch_story_aether', faction: 'aetherCollegium', title: 'Field Inquiry', summary: 'The Collegium wants specimens: catch 2 creatures in the ruins.', objective: obj('catch', 2, 'Catch 2 creatures in the ruins', { biome: 'ruins' }) },
    { id: 'q_faction_caravan', giver: 'ch_story_guildmaster', faction: 'sandstriders', title: 'Caravan Guard', summary: 'The Sandstriders lost a caravan route: win 3 wild encounters in the desert.', objective: obj('defeat', 3, 'Win 3 wild battles in the desert', { biome: 'desert' }) },
    { id: 'q_faction_frays', giver: 'ch_story_frayhand', faction: 'unravelers', title: 'A Worthy End', summary: 'The Unravelers admire nerve: reach the ruins and survive the night.', objective: obj('reach', 1, 'Reach the Oldweave Ruins', { biome: 'ruins' }) },
  ];
  for (const spec of factionQuests) {
    quests.push({
      id: spec.id, title: spec.title, summary: spec.summary, kind: 'faction',
      giver: spec.giver, prerequisites: [], difficulty: 3,
      objectives: [spec.objective],
      rewards: reward(g, 3, { standing: { faction: spec.faction, amount: 3 } }),
      repeatable: true,
      lines: {
        accept: 'Prove your thread and the faction remembers.',
        progress: 'Still counting. The faction notices everything.',
        complete: 'Well done — word travels faster than you think.',
      },
    });
  }

  /* --------------------------- side quests --------------------------- */
  const SIDE_TEMPLATES: { kind: QuestDef['kind']; type: QuestObjective['kind'] }[] = [
    { kind: 'side', type: 'gather' }, { kind: 'side', type: 'catch' },
    { kind: 'side', type: 'defeat' }, { kind: 'side', type: 'boss' },
    { kind: 'side', type: 'reach' }, { kind: 'side', type: 'talk' },
    { kind: 'side', type: 'craft' }, { kind: 'side', type: 'reach' },
    { kind: 'side', type: 'gather' }, { kind: 'side', type: 'catch' },
  ];

  const materialPool = items.filter((i) => ['material', 'ingredient'].includes(i.category)).map((i) => i.id);
  const craftablePool = items.filter((i) => ['weapon', 'armor', 'food', 'consumable', 'accessory'].includes(i.category) && i.tier <= 4).map((i) => i.id);

  const givers = characters.filter((c) => c.role === 'questGiver' || c.role === 'merchant' || c.role === 'trainer');
  const biomeIds = ['meadow', 'forest', 'coast', 'desert', 'marsh', 'snow', 'volcanic', 'highlands', 'ruins', 'nightwood'];
  const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

  const sideCount = 118;
  for (let i = 0; i < sideCount && givers.length > 0; i++) {
    const giver = givers[i % givers.length];
    const tier = townTier.get(giver.town) ?? 1;
    const template = SIDE_TEMPLATES[i % SIDE_TEMPLATES.length];
    const biome = biomeIds[(i * 7 + 3) % biomeIds.length];
    const questId = `q_side_${String(i + 1).padStart(3, '0')}`;
    const giverFirst = giver.name.split(' ')[0];
    let title = '';
    let summary = '';
    let objective: QuestObjective;

    switch (template.type) {
      case 'gather': {
        const item = materialPool[(i * 13) % materialPool.length];
        const count = 3 + tier + (i % 3);
        const itemName = items.find((x) => x.id === item)?.name ?? item;
        title = 'Gathering Dust';
        summary = `Collect ${count} ${itemName} for ${giverFirst} — the ${townName.get(giver.town)} stores never restock themselves.`;
        objective = obj('gather', count, `Gather ${count} ${itemName}`, { item });
        break;
      }
      case 'catch': {
        const count = 1 + (i % 3);
        title = 'Living Bestiary';
        summary = `Catch ${count} wild creature${count > 1 ? 's' : ''} in the ${cap(biome)} for the local record-keeper.`;
        objective = obj('catch', count, `Catch ${count} creature${count > 1 ? 's' : ''} in the ${cap(biome)}`, { biome });
        break;
      }
      case 'defeat': {
        const count = 2 + (i % 4);
        title = 'Thinning the Thicket';
        summary = `Wilds grown bold near ${townName.get(giver.town)}: win ${count} battles in the ${cap(biome)}.`;
        objective = obj('defeat', count, `Win ${count} wild battles in the ${cap(biome)}`, { biome });
        break;
      }
      case 'boss': {
        title = 'Prove Your Progress';
        summary = `${giverFirst} wants to see growth: win the local sparring trial.`;
        objective = obj('boss', 1, 'Win the Captain’s sparring trial', { target: 'bt_story_captain' });
        break;
      }
      case 'talk': {
        const other = givers[(i + 5) % givers.length];
        title = 'Pass a Message';
        summary = `${giverFirst} needs ${other.name} told something — walk over and say it properly.`;
        objective = obj('talk', 1, `Speak with ${other.name}`, { target: other.id });
        break;
      }
      case 'craft': {
        const item = craftablePool[(i * 11) % craftablePool.length];
        const itemName = items.find((x) => x.id === item)?.name ?? item;
        title = 'Made, Not Found';
        summary = `Craft a ${itemName} for ${giverFirst} at a town station.`;
        objective = obj('craft', 1, `Craft a ${itemName}`, { item });
        break;
      }
      default: {
        const count = 1 + (i % 2);
        title = 'Places Unseen';
        summary = `Walk the ${cap(biome)} and ${count > 1 ? 'mark both sites' : 'mark the site'} for ${giverFirst}’s map.`;
        objective = obj('reach', count, `Reach the ${cap(biome)}`, { biome });
      }
    }

    if ((objective.kind === 'gather' || objective.kind === 'craft') && !itemIds.has(objective.item ?? '')) {
      objective = obj(objective.kind, objective.count, objective.label, { item: materialPool[0] });
    }

    quests.push({
      id: questId, title, summary, kind: template.kind,
      giver: giver.id,
      prerequisites: [],
      difficulty: clampDifficulty(tier),
      objectives: [objective],
      rewards: reward(g, tier),
      lines: {
        accept: pickLine(g, [
          'You look like you have steady hands. One job, honest pay.',
          'Odd work, but the Loom pays in more than coin these days.',
          'I would do it myself, but my knees have opinions.',
        ]),
        progress: pickLine(g, [
          'Still waiting — the wilds do not hurry for anyone.',
          'Take your time. Just not too much of it.',
          'The stores are emptier than my patience.',
        ]),
        complete: pickLine(g, [
          'Well threaded. Here is what was promised.',
          'Done already? You move like good news.',
          'The Loom smiles on careful work. So do I.',
        ]),
      },
    });
  }

  /* write questIds back onto givers (breaks the character↔quest cycle) */
  const questsByGiver = new Map<string, string[]>();
  for (const q of quests) {
    const arr = questsByGiver.get(q.giver) ?? [];
    arr.push(q.id);
    questsByGiver.set(q.giver, arr);
  }
  for (const c of characters) {
    const mine = questsByGiver.get(c.id);
    if (mine && mine.length > 0) c.questIds = mine;
  }

  return quests;
}

function clampDifficulty(tier: number): 1 | 2 | 3 | 4 | 5 {
  return Math.max(1, Math.min(5, tier)) as 1 | 2 | 3 | 4 | 5;
}

function pickLine(g: Gen, lines: string[]): string { return lines[g.int(0, lines.length - 1)]; }
