/**
 * Story dialogue graphs (schema shape: { id, nodes: record, entry }).
 * Opening, rival duels, the three wardens, Loomkeeper counsel, Frayhand
 * audience, captain trial, starter selection, and quest-giver chatter.
 */
import type {
  CharacterDef, DialogueGraph, DialogueNode, DialogueEffect, QuestDef, SpeciesDef,
} from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

export function buildDialogue(
  seed: number = MASTER_SEED,
  characters: CharacterDef[],
  quests: QuestDef[],
  species: SpeciesDef[],
): DialogueGraph[] {
  const g = new Gen(subSeed(seed, 'dialogue'));
  const graphs: DialogueGraph[] = [];
  const charIds = new Set(characters.map((c) => c.id));
  const questIds = new Set(quests.map((q) => q.id));
  const speciesIds = new Set(species.map((s) => s.id));

  const S = 'ch_story_reeve';

  const node = (id: string, text: string, extra: Partial<DialogueNode> = {}): DialogueNode =>
    ({ id, text, ...extra });

  const add = (graph: DialogueGraph): void => { graphs.push(graph); };

  /* --------------------------- opening ------------------------------ */
  add({
    id: 'dl_main_start', entry: 'start',
    nodes: {
      start: node('start',
        'So you made it to Loomreach. Good — the wilds have been louder since the Seals cracked, and I need people who can hold a line. Will you take your first thread?',
        { speaker: S, choices: [
          { text: 'I will. Give me my first thread.', next: 'accept' },
          { text: 'Who are you?', next: 'who' },
          { text: 'Not yet.', next: 'end' },
        ] }),
      who: node('who',
        'Mara Reave, Captain of the Loomwardens. We keep the roads, the towns, and the old promises. The Loom is fraying — the Seals are failing — and we are running out of careful hands.',
        { speaker: S, next: 'start' }),
      accept: node('accept',
        'Spoken straight. Here — your sigils and a little coin. When you feel ready, talk to Captain Bram at the gate. He will test you properly.',
        { speaker: S, effect: { type: 'startQuest', quest: 'q_main_first_thread' }, next: 'grant1' }),
      grant1: node('grant1', 'Take these sigils. Threads are cheaper than regrets.',
        { speaker: S, effect: { type: 'giveItem', item: 'it_sigil_crude', qty: 1 }, next: 'grant2' }),
      grant2: node('grant2', 'And a tonic — the first cut always surprises people.',
        { speaker: S, effect: { type: 'giveItem', item: 'it_pot_mending_tonic', qty: 2 }, next: 'bye' }),
      bye: node('bye', 'Hold your line.', { speaker: S, next: 'end' }),
      end: node('end', '...', { speaker: S }),
    },
  });

  /* ------------------------- rival duels ---------------------------- */
  const rivalSpecs = [
    { graph: 'dl_rival_1', battle: 'bt_rival_1', opener: 'You again! Good — I was worried the road would get boring. Thicket, now, no stalling.', taunt: 'Ready to lose with style?' },
    { graph: 'dl_rival_2', battle: 'bt_rival_2', opener: 'I have been training in the wind up here. It does not go easy. Neither will I.', taunt: 'Same terms: winner buys the stew.' },
    { graph: 'dl_rival_3', battle: 'bt_rival_3', opener: 'Last one. Whatever happens here, we walk out together or not at all.', taunt: 'For the Loom, then.' },
  ];
  for (const r of rivalSpecs) {
    add({
      id: r.graph, entry: 'start',
      nodes: {
        start: node('start', r.opener, { speaker: 'ch_story_wren', choices: [
          { text: 'To battle!', next: 'fight' },
          { text: 'I need to prepare first.', next: 'end' },
        ] }),
        fight: node('fight', r.taunt, { speaker: 'ch_story_wren', effect: { type: 'battle', battle: r.battle }, next: 'after' }),
        after: node('after', 'Rematch when you stop tripping. Or do not — I will find you anyway.', { speaker: 'ch_story_wren', next: 'end' }),
        end: node('end', 'Say hi if you survive the wilds.', { speaker: 'ch_story_wren' }),
      },
    });
  }

  /* --------------------------- wardens ------------------------------ */
  const wardenSpecs = [
    { graph: 'dl_warden_verdant', battle: 'bt_warden_verdant', giver: 'ch_story_verdant', seal: 'seal_verdant', sealName: 'the Verdant Seal', opener: 'The grove decides who is worthy. Stand where the roots can see you.' },
    { graph: 'dl_warden_iron', battle: 'bt_warden_iron', giver: 'ch_story_iron', seal: 'seal_iron', sealName: 'the Iron Seal', opener: 'Steel does not care about excuses. Show me weight — then I show you the Seal.' },
    { graph: 'dl_warden_aether', battle: 'bt_warden_aether', giver: 'ch_story_aether', seal: 'seal_aether', sealName: 'the Aether Seal', opener: 'The Third Seal is a question. Answer it in turns — carefully, now.' },
  ];
  for (const w of wardenSpecs) {
    add({
      id: w.graph, entry: 'start',
      nodes: {
        start: node('start', w.opener, { speaker: w.giver, choices: [
          { text: `I am ready to face ${w.sealName}.`, next: 'fight' },
          { text: 'Not yet.', next: 'end' },
        ] }),
        fight: node('fight', 'Then show me a tidy line!', { speaker: w.giver, effect: { type: 'battle', battle: w.battle }, next: 'after' }),
        after: node('after', 'The Seal blooms open. One third of the Loom remembers itself.', { speaker: w.giver, effect: { type: 'setFlag', flag: w.seal }, next: 'standing' }),
        standing: node('standing', 'The Wardens will remember this kindness.', { speaker: w.giver, effect: { type: 'standing', faction: 'loomwardens', delta: 3 }, next: 'end' }),
        end: node('end', 'Go well. The wilds are listening.', { speaker: w.giver }),
      },
    });
  }

  /* ------------------------ keeper counsel -------------------------- */
  add({
    id: 'dl_keeper_seals', entry: 'start',
    nodes: {
      start: node('start',
        'Ah — a fresh thread. Three Seals hold the Loom: Verdant, Iron, Aether. When they sing together, the way to Frayhold opens. Where do you stand?',
        { speaker: 'ch_story_keeper', choices: [
          { text: 'Tell me about the Seals.', next: 'about' },
          { text: 'I carry the Frayhand’s thread. Let us finish this.', next: 'finish' },
          { text: 'Farewell.', next: 'end' },
        ] }),
      about: node('about',
        'Verdant under the First Trees at Thornhaven. Iron at the forge-yards of Giltmarch. Aether high in Craghold. The Wardens will test you — lose nothing, gain everything.',
        { speaker: 'ch_story_keeper', next: 'start' }),
      finish: node('finish',
        'Then hold still... the Loom hums without you. It would rather hum with. Give me the thread — and the world a moment to breathe.',
        { speaker: 'ch_story_keeper', when: { quest: 'q_main_reweave', questState: 'active' }, effect: { type: 'turnInQuest', quest: 'q_main_reweave' }, next: 'ending' }),
      ending: node('ending',
        'There. Done. Somewhere a bell rings that has not rung in years. You did it — you actually did it.',
        { speaker: 'ch_story_keeper', effect: { type: 'ending', endingId: 'main_reweave' }, next: 'end' }),
      end: node('end', 'Go gently. The world is newly made.', { speaker: 'ch_story_keeper' }),
    },
  });

  /* ------------------------ frayhand audience ----------------------- */
  add({
    id: 'dl_final', entry: 'start',
    nodes: {
      start: node('start',
        'You are late. The Loom unravels either way — the only question is what I build from the threads you refuse to use. Do you want to try anyway?',
        { speaker: 'ch_story_frayhand', choices: [
          { text: 'To the mouth of the maw.', next: 'fight' },
          { text: 'I need to prepare.', next: 'end' },
        ] }),
      fight: node('fight', 'Good. Give me something worth remembering.', { speaker: 'ch_story_frayhand', effect: { type: 'battle', battle: 'bt_final_frayhand' }, next: 'after' }),
      after: node('after', 'The Frayhand laughs as the light closes in. "Then weave — show me it was worth the world."', { speaker: 'ch_story_frayhand', next: 'end' }),
      end: node('end', '...', { speaker: 'ch_story_frayhand' }),
    },
  });

  /* --------------------- captain tutorial trial --------------------- */
  add({
    id: 'dl_captain_trial', entry: 'start',
    nodes: {
      start: node('start',
        'Rules first: no fainting hearts. Show me you can hold a line, and Loomreach calls you one of us. Ready?',
        { speaker: 'ch_story_captain', choices: [
          { text: 'Ready.', next: 'fight' },
          { text: 'Let me stretch first.', next: 'end' },
        ] }),
      fight: node('fight', 'Posture, patience, tidy line. Begin!', { speaker: 'ch_story_captain', effect: { type: 'battle', battle: 'bt_story_captain' }, next: 'after' }),
      after: node('after', 'Not bad for a raw thread. Take these — you will need them more than I will.', { speaker: 'ch_story_captain', effect: { type: 'giveItem', item: 'it_pot_mending_tonic', qty: 2 }, next: 'end' }),
      end: node('end', 'Now go bother Wren. She has been asking about you.', { speaker: 'ch_story_captain' }),
    },
  });

  /* --------------------- starter selection -------------------------- */
  const starterByType = new Map(species.filter((s) => s.flags.starter).map((s) => [s.types[0], s.id]));
  const fallbackStarter = starterByType.values().next().value as string | undefined
    ?? [...speciesIds][0];

  const starterPick = (type: string, blurb: string): DialogueNode =>
    node('pick_' + type, blurb, {
      speaker: 'ch_story_keeper',
      effect: { type: 'giveCreature', creature: starterByType.get(type) ?? fallbackStarter! },
      next: 'end',
    });

  add({
    id: 'dl_starter', entry: 'start',
    nodes: {
      start: node('start',
        'Before the road: every weaver needs a first partner. The Loom keeps three waiting — choose the thread that feels like yours.',
        { speaker: 'ch_story_keeper', choices: [
          { text: 'The kindling cub.', next: 'pick_ember' },
          { text: 'The verdant sprout.', next: 'pick_verdant' },
          { text: 'The tidal otter.', next: 'pick_tidal' },
          { text: 'Not yet.', next: 'end' },
        ] }),
      pick_ember: starterPick('ember', 'Fire remembers every hand that feeds it. Go gently with it.'),
      pick_verdant: starterPick('verdant', 'Roots grow slow and hold fast. It will grow with you.'),
      pick_tidal: starterPick('tidal', 'Water finds a way — even through stone. Show it the way.'),
      end: node('end', 'The wilds are listening. Off you go.', { speaker: 'ch_story_keeper' }),
    },
  });

  /* ------------------- generic quest-giver chatter ------------------ */
  const chatter = characters.filter((c) => (c.questIds?.length ?? 0) > 0 && !c.id.startsWith('ch_story_')).slice(0, 40);
  for (const c of chatter) {
    const qid = c.questIds![0];
    const quest = quests.find((q) => q.id === qid);
    add({
      id: `dl_talk_${c.id.replace(/^ch_/, '')}`, entry: 'start',
      nodes: {
        start: node('start', quest?.summary ?? 'I have a job for someone steady-handed.', { speaker: c.id, choices: [
          { text: 'I can help.', next: 'accept' },
          { text: 'Another time.', next: 'end' },
        ] }),
        accept: node('accept', 'Good. The Loom notices careful work.', { speaker: c.id, effect: { type: 'startQuest', quest: qid }, next: 'end' }),
        end: node('end', 'Mind the weather out there.', { speaker: c.id }),
      },
    });
  }

  /* ------------------------- integrity ------------------------------ */
  for (const graph of graphs) {
    if (!graph.nodes[graph.entry]) throw new Error(`dialogue ${graph.id}: missing entry ${graph.entry}`);
    for (const [nid, n] of Object.entries(graph.nodes)) {
      if (n.id !== nid) throw new Error(`dialogue ${graph.id}: node key ${nid} ≠ id ${n.id}`);
      if (n.next && n.next !== 'end' && !graph.nodes[n.next]) throw new Error(`dialogue ${graph.id}/${nid}: missing next ${n.next}`);
      for (const ch of n.choices ?? []) {
        if (ch.next !== 'end' && !graph.nodes[ch.next]) throw new Error(`dialogue ${graph.id}/${nid}: missing choice ${ch.next}`);
      }
      const effs: (DialogueEffect | undefined)[] = [n.effect, ...(n.choices ?? []).map((c) => c.effect)];
      for (const eff of effs) {
        if (!eff) continue;
        if ((eff.type === 'startQuest' || eff.type === 'turnInQuest') && !questIds.has(eff.quest)) throw new Error(`dialogue ${graph.id}/${nid}: unknown quest ${eff.quest}`);
        if (eff.type === 'giveCreature' && !speciesIds.has(eff.creature)) throw new Error(`dialogue ${graph.id}/${nid}: unknown creature ${eff.creature}`);
        if (eff.type === 'battle' && !eff.battle.startsWith('bt_')) throw new Error(`dialogue ${graph.id}/${nid}: bad battle ${eff.battle}`);
      }
      if (n.speaker && !charIds.has(n.speaker)) throw new Error(`dialogue ${graph.id}/${nid}: unknown speaker ${n.speaker}`);
    }
  }

  return graphs;
}
