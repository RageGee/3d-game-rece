/**
 * Quest factory — a main story chain (~10), faction quests (6), and
 * ~110 side quests distributed across towns. Givers are questGiver/merchant/
 * trainer characters; questIds are written back onto them.
 */
import type {
  CharacterDef, ItemDef, Objective, QuestDef, QuestReward, TownDef,
} from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

function reward(g: Gen, tier: number, extra: Partial<QuestReward> = {}): QuestReward {
  const coins = Math.round((120 + tier * 140) * (0.9 + g.float() * 0.4) / 10) * 10;
  const pool = ['it_pot_mending_tonic', 'it_cure_salve', 'it_sigil_woven', 'it_pot_bait', 'it_food_weaver_biscuit'];
  if (tier >= 2) pool.push('it_pot_greater_tonic', 'it_cure_panacea', 'it_pot_revive', 'it_pot_ether');
  if (tier >= 3) pool.push('it_pot_superior_tonic', 'it_pot_greater_revive', 'it_sigil_fine', 'it_pot_exp');
  if (tier >= 4) pool.push('it_pot_whole_tonic', 'it_sigil_master', 'it_pot_greater_revive', 'it_pot_elixir');
  const items = g.chance(0.75)
    ? [{ item: pickItem(g, pool), count: 1 + g.int(0, tier >= 3 ? 1 : 0) }]
    : [];
  const skillXp: Record<string, number> = {};
  skillXp[g.pick(['gathering', 'crafting', 'cooking', 'alchemy', 'fishing'])] = 25 + tier * 15;
  return { coins, exp: 100 + tier * 80, items, skillXp, ...extra };
}

function pickItem(g: Gen, pool: string[]): string { return pool[g.int(0, pool.length - 1)]; }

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

  const giversBy = (role: string, town?: string): CharacterDef[] =>
    characters.filter((c) => c.role === role && (!town || c.town === town));

  /* ------------------------- main story chain ------------------------ */
  const main: { id: string; title: string; summary: string; giver: string; prereq?: string[]; prereqLevel?: number; objectives: Objective[]; rewards: QuestReward; lines: QuestDef['lines'] }[] = [
    {
      id: 'q_main_first_thread', title: 'The First Thread', summary: 'Report to Captain Bram for your trial — the wilds are no place for an untested weaver.',
      giver: 'ch_story_captain', objectives: [{ type: 'talk', target: 'ch_story_captain', count: 1 }],
      rewards: { coins: 150, exp: 120, items: [{ item: 'it_sigil_woven', count: 1 }], skillXp: {} },
      lines: {
        accept: 'Show me you can hold a line. My team is waiting in the meadow.',
        progress: 'Posture, patience, and a tidy line. Begin when ready.',
        complete: 'Not bad for a raw thread. The wilds will test you harder.',
      },
    },
    {
      id: 'q_main_rivalry', title: 'A Friendly Rival', summary: 'Wren Ashvale wants a proper contest before you leave Loomreach.',
      giver: 'ch_story_wren', prereq: ['q_main_first_thread'],
      objectives: [{ type: 'boss', target: 'bt_rival_1', count: 1 }],
      rewards: { coins: 250, exp: 220, items: [{ item: 'it_pot_greater_tonic', count: 2 }], skillXp: {} },
      lines: {
        accept: 'You again! Good — I was worried the road would get boring. Meet me where the trees thicken.',
        progress: 'Still waiting in the thicket. Do not keep a rival waiting.',
        complete: 'Tch. Beginner luck. The next one will not be so friendly.',
      },
    },
    {
      id: 'q_main_seal_verdant', title: 'The Verdant Seal', summary: 'Reach Thornhaven and answer Warden Verdant’s trial to open the first Loom Seal.',
      giver: 'ch_story_verdant', prereq: ['q_main_rivalry'], prereqLevel: 12,
      objectives: [
        { type: 'reach', target: 'thornhaven', count: 1 },
        { type: 'boss', target: 'bt_warden_verdant', count: 1 },
      ],
      rewards: { coins: 600, exp: 500, items: [{ item: 'it_stone_grove', count: 1 }], skillXp: {} },
      lines: {
        accept: 'The grove decides who is worthy. Walk to Thornhaven and find me beneath the First Trees.',
        progress: 'The grove waits. So does the Seal.',
        complete: 'The Seal blooms open. One third of the Loom remembers itself.',
      },
    },
    {
      id: 'q_main_seal_iron', title: 'The Iron Seal', summary: 'Cross to Giltmarch and steel yourself against Warden Iron’s trial.',
      giver: 'ch_story_iron', prereq: ['q_main_seal_verdant'], prereqLevel: 20,
      objectives: [
        { type: 'reach', target: 'giltmarch', count: 1 },
        { type: 'boss', target: 'bt_warden_iron', count: 1 },
      ],
      rewards: { coins: 900, exp: 900, items: [{ item: 'it_stone_iron', count: 1 }], skillXp: {} },
      lines: {
        accept: 'Steel does not care about excuses. Meet me at the forge-yard in Giltmarch.',
        progress: 'The forge-yard is east of the square. Do not wander into the slag pits.',
        complete: 'Steel remembers every hit. So do I. The second Seal holds.',
      },
    },
    {
      id: 'q_main_seal_aether', title: 'The Aether Seal', summary: 'Climb to Craghold and answer Warden Aether’s question in turns.',
      giver: 'ch_story_aether', prereq: ['q_main_seal_iron'], prereqLevel: 28,
      objectives: [
        { type: 'reach', target: 'craghold', count: 1 },
        { type: 'boss', target: 'bt_warden_aether', count: 1 },
      ],
      rewards: { coins: 1200, exp: 1500, items: [{ item: 'it_stone_prism', count: 1 }], skillXp: {} },
      lines: {
        accept: 'The Third Seal is a question. Meet me where the wind writes on stone — Craghold.',
        progress: 'The wind is patient. Are you?',
        complete: 'An honest answer. The third Seal sings. Only Frayhold remains.',
      },
    },
    {
      id: 'q_main_rift_hunt', title: 'Frayed Ground', summary: 'Old Thessaly needs proof the rifts are fraying: close any two rifts.',
      giver: 'ch_story_keeper', prereq: ['q_main_seal_aether'],
      objectives: [{ type: 'boss', target: 'bt_rift_silkenmaw', count: 1 }],
      rewards: { coins: 800, exp: 1200, items: [{ item: 'it_pot_greater_revive', count: 1 }], skillXp: {} },
      lines: {
        accept: 'The rifts hum in three directions at once. Silence one — any one — and bring me what it leaves behind.',
        progress: 'Any rift. The forest one is closest, if courage is scarce.',
        complete: 'Yes... that sound. The weave is thinner than I feared. Go to Starfall.',
      },
    },
    {
      id: 'q_main_frayhold', title: 'The Frayhand', summary: 'Travel to Starfall and confront the Frayhand at the mouth of the rift.',
      giver: 'ch_story_frayhand', prereq: ['q_main_rift_hunt'], prereqLevel: 40,
      objectives: [
        { type: 'reach', target: 'starfall', count: 1 },
        { type: 'boss', target: 'bt_final_frayhand', count: 1 },
      ],
      rewards: { coins: 5000, exp: 5000, items: [{ item: 'it_core_mythic_thread', count: 1 }], skillXp: {} },
      lines: {
        accept: 'You stitched your way all this way to stop me? Meet me at the mouth of the maw.',
        progress: 'The maw waits above Starfall. So do I.',
        complete: 'The Frayhand laughs as the light closes in. "Then weave. Show me it was worth the world."',
      },
    },
    {
      id: 'q_main_reweave', title: 'Reweave the World', summary: 'Return to the Loomkeeper with all three Seals restored and finish the tale.',
      giver: 'ch_story_keeper', prereq: ['q_main_frayhold'],
      objectives: [
        { type: 'reach', target: 'loomreach', count: 1 },
        { type: 'gather', target: 'it_core_mythic_thread', count: 1 },
      ],
      rewards: { coins: 10000, exp: 10000, items: [{ item: 'it_sigil_prism', count: 1 }], skillXp: {} },
      lines: {
        accept: 'Bring me the thread he dropped. We will knit the Loom whole — together, one last time.',
        progress: 'The Loom hums without you. It would rather hum with.',
        complete: 'There. Hold still... done. The world exhales, and somewhere a bell rings that has not rung in years. You did it — you actually did it.',
      },
    },
  ];

  for (const spec of main) {
    quests.push({
      id: spec.id, title: spec.title, summary: spec.summary, kind: 'main',
      giver: spec.giver, prereq: spec.prereq, prereqLevel: spec.prereqLevel,
      objectives: spec.objectives, rewards: spec.rewards, lines: spec.lines,
    });
  }

  /* ------------------------- faction quests -------------------------- */
  const factionQuests: { id: string; giver: string; objective: Objective; title: string; summary: string }[] = [
    { id: 'q_faction_patrol', giver: 'ch_story_reeve', title: 'Thread Patrol', summary: 'The Loomwardens need eyes on the roads: defeat 3 wild encounters near Loomreach.', objective: { type: 'defeat', target: 'meadow', count: 3 } },
    { id: 'q_faction_grove', giver: 'ch_story_verdant', title: 'Root and Rain', summary: 'The Concord’s seedlings need marsh herbs: gather 5 Marshreed.', objective: { type: 'gather', target: 'it_herb_marshreed', count: 5 } },
    { id: 'q_faction_steel', giver: 'ch_story_iron', title: 'Cold Iron', summary: 'The Synod’s furnaces run short: gather 6 Iron Ore.', objective: { type: 'gather', target: 'it_ore_iron', count: 6 } },
    { id: 'q_faction_inquiry', giver: 'ch_story_aether', title: 'Field Inquiry', summary: 'The Collegium wants specimens: catch 2 creatures in the ruins.', objective: { type: 'capture', target: 'ruins', count: 2 } },
    { id: 'q_faction_caravan', giver: 'ch_story_guildmaster', title: 'Caravan Guard', summary: 'The Sandstriders lost a caravan route: defeat 3 wild encounters in the desert.', objective: { type: 'defeat', target: 'desert', count: 3 } },
    { id: 'q_faction_frays', giver: 'ch_story_frayhand', title: 'A Worthy End', summary: 'The Unravelers admire nerve: reach the ruins and survive the night.', objective: { type: 'reach', target: 'ruins', count: 1 } },
  ];
  const standingFor: Record<string, { loomwardens?: number; verdantConcord?: number; ironSynod?: number; aetherCollegium?: number; sandstriders?: number; unravelers?: number }> = {
    q_faction_patrol: { loomwardens: 3 },
    q_faction_grove: { verdantConcord: 3 },
    q_faction_steel: { ironSynod: 3 },
    q_faction_inquiry: { aetherCollegium: 3 },
    q_faction_caravan: { sandstriders: 3 },
    q_faction_frays: { unravelers: 3 },
  };
  for (const spec of factionQuests) {
    quests.push({
      id: spec.id, title: spec.title, summary: spec.summary, kind: 'faction',
      giver: spec.giver, objectives: [spec.objective],
      rewards: reward(g, 3, { standing: standingFor[spec.id] ?? {} }),
      lines: {
        accept: 'Prove your thread and the faction remembers.',
        progress: 'Still counting. The faction notices everything.',
        complete: 'Well done — word travels faster than you think.',
      },
    });
  }

  /* --------------------------- side quests --------------------------- */
  const SIDE_TEMPLATES: { kind: QuestDef['kind']; type: Objective['type'] }[] = [
    { kind: 'side', type: 'gather' }, { kind: 'side', type: 'capture' },
    { kind: 'side', type: 'defeat' }, { kind: 'side', type: 'boss' },
    { kind: 'side', type: 'reach' }, { kind: 'side', type: 'talk' },
    { kind: 'craft', type: 'craft' }, { kind: 'explore', type: 'reach' },
    { kind: 'side', type: 'gather' }, { kind: 'side', type: 'capture' },
  ];

  const materialPool = items.filter((i) => ['material', 'ingredient'].includes(i.category)).map((i) => i.id);
  const craftablePool = items.filter((i) => ['weapon', 'armor', 'food', 'consumable', 'accessory'].includes(i.category) && i.tier <= 4).map((i) => i.id);

  const questGivers = giversBy('questGiver');
  const merchantGivers = giversBy('merchant');
  const trainerGivers = giversBy('trainer');
  const allGivers = [...questGivers, ...merchantGivers, ...trainerGivers];

  const usedTitles = new Set<string>();
  const sideCount = 118;
  for (let i = 0; i < sideCount && allGivers.length > 0; i++) {
    const giver = allGivers[i % allGivers.length];
    const tier = townTier.get(giver.town) ?? 1;
    const template = SIDE_TEMPLATES[i % SIDE_TEMPLATES.length];
    const biomeIds = ['meadow', 'forest', 'coast', 'desert', 'marsh', 'snow', 'volcanic', 'highlands', 'ruins', 'nightwood'];
    const biome = biomeIds[(i * 7 + 3) % biomeIds.length];
    const questId = `q_side_${String(i + 1).padStart(3, '0')}`;

    let title = '';
    let summary = '';
    let objective: Objective;

    switch (template.type) {
      case 'gather': {
        const item = materialPool[(i * 13) % materialPool.length];
        const count = 3 + tier + (i % 3);
        title = `Gathering Dust`;
        summary = `Collect ${count} materials for ${giver.name.split(' ')[0]} — the ${townName.get(giver.town)} stores never restock themselves.`;
        objective = { type: 'gather', target: item, count };
        break;
      }
      case 'capture': {
        const count = 1 + (i % 3);
        title = `Living Bestiary`;
        summary = `Catch ${count} wild creature${count > 1 ? 's' : ''} in the ${biome.replace(/^\w/, (c) => c.toUpperCase())} for the local record-keeper.`;
        objective = { type: 'capture', target: biome, count };
        break;
      }
      case 'defeat': {
        const count = 2 + (i % 4);
        title = `Thinning the Thicket`;
        summary = `Wilds grown bold near ${townName.get(giver.town)}: win ${count} battles in the ${biome.replace(/^\w/, (c) => c.toUpperCase())}.`;
        objective = { type: 'defeat', target: biome, count };
        break;
      }
      case 'boss': {
        title = `A Rival Rematch`;
        summary = `${giver.name} wants to see progress: win the local sparring duel.`;
        objective = { type: 'boss', target: 'bt_story_captain', count: 1 };
        break;
      }
      case 'talk': {
        const other = allGivers[(i + 5) % allGivers.length];
        title = `Pass a Message`;
        summary = `${giver.name} needs ${other.name} told something — walk over and say it properly.`;
        objective = { type: 'talk', target: other.id, count: 1 };
        break;
      }
      case 'craft': {
        const item = craftablePool[(i * 11) % craftablePool.length];
        title = `Made, Not Found`;
        summary = `Craft a ${items.find((x) => x.id === item)?.name ?? 'fine piece'} for ${giver.name.split(' ')[0]} at a town station.`;
        objective = { type: 'craft', target: item, count: 1 };
        break;
      }
      default: {
        const count = 1 + (i % 2);
        title = `Places Unseen`;
        summary = `Walk the ${biome.replace(/^\w/, (c) => c.toUpperCase())} and ${count > 1 ? 'mark both sites' : 'mark the site'} for ${giver.name.split(' ')[0]}’s map.`;
        objective = { type: 'reach', target: biome, count };
      }
    }

    while (usedTitles.has(title + questId)) title = title + ' II';
    usedTitles.add(title + questId);

    // talk targets must be valid; ensure the objective item exists
    if (objective.type === 'gather' || objective.type === 'craft') {
      if (!itemIds.has(objective.target)) objective = { ...objective, target: materialPool[0] };
    }

    quests.push({
      id: questId, title, summary, kind: template.kind,
      giver: giver.id,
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

function pickLine(g: Gen, lines: string[]): string { return lines[g.int(0, lines.length - 1)]; }
