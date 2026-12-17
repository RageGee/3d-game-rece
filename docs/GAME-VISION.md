# MYTHWEAVE: The Living Bestiary — Game Vision

**Genre:** 2.5D pixelated creature-collection RPG (exploration + turn-based combat + crafting + quests)
**Platform:** Web build (browser), desktop-wrappable later. Playable from `npm run dev` or a static `dist/`.
**Branch of record:** this repository branch (see `docs/IMPLEMENTATION-ROADMAP.md` for branch notes).

---

## 1. The experience

You are a **Weaver**, an outlander who can sense the Threads that bind every living
thing to the Loom — the ancient device that keeps the world's species woven together.
The Loom is fraying. Wild weaves are unravelling: creatures grow strange, habitats
shift, and the three great factions of Aethra can no longer hold their territories.

Your journey:

1. **Explore** a large, varied continent — meadows, forests, deserts, marshes,
   snowfields, volcanic ranges, coastlines, ruins and night-bound woods.
2. **Encounter and collect** creatures in the wild — over 1,700 distinct species
   across hundreds of evolution lines, each with real morphology, lore, habitat
   and behaviour.
3. **Battle** in a thoughtful turn-based system: 18 elemental types, abilities,
   status conditions, stat stages, weather, priority, switching, capture.
4. **Grow** your creatures: XP, levels, evolutions, forms, move learning,
   equipment compatibility, traversal abilities (ride, swim, fly, smash, cut).
5. **Live in the world**: talk to 1,000+ characters across towns and factions,
   take quests, shop, craft, gather, cook, upgrade gear, and change the world
   (quests, cleared gates, opened caches persist).
6. **Finish the story**: earn the three Loom Seals from the faction wardens,
   enter the Frayed Expanse, re-knit the Loom — **the ending** — then continue
   in post-game with legendary hunts and a living bestiary to complete.

The game must feel like **one coherent loop**: explore → encounter → battle →
collect → grow → craft/quest → progress → save.

## 2. Pillars

| Pillar | What it means in practice |
|---|---|
| **A real game first** | Gameplay beats technology. Every system must connect to play, not to a demo. |
| **A living bestiary** | Creatures are the heart: distinct silhouettes, real data, habitats, ecology, lore. No filler recolors. |
| **Thoughtful combat** | Turn-based battles reward planning: type matchups, abilities, status, switching, capture timing. |
| **A world worth walking** | Biomes, weather, day/night, secrets, gathering nodes, towns with people who want things from you. |
| **Crafted progression** | Items, recipes, skills, equipment and quests form interlocking progress roads, not scattered bonuses. |
| **Honest scope** | Content targets are tracked against *validated, unique* records. Status reports distinguish built vs planned. |

## 3. Core loop (minute-to-minute and session-to-session)

```
Overworld: move, talk, gather, quest
   │ trigger (thicket / rift / trainer)
   ▼
Battle: plan (type, moves, switch) → execute → reward (XP, loot, coins)
   │ capture with Weave Sigils
   ▼
Party/Box management: who rides along? who to grow/evolve?
   │ materials + recipes
   ▼
Crafting/Equipment/Gathering skills → stronger gear → deeper biomes
   │ quests
   ▼
Faction standing → Loom Seals → final expedition → ending → post-game
```

Session persistence: **3 save slots**, versioned schema, autosave + manual save.

## 4. Controls (web)

| Input | Action |
|---|---|
| WASD / arrows | Move (8-direction) |
| E / Space | Interact (NPC, node, chest, door, sign) |
| Shift | Sprint |
| Enter | Advance dialogue / confirm |
| Esc / X | Back / cancel |
| Tab | Party & menu (Party, Bag, Bestiary, Quests, Craft, Save, Help) |
| 1–6 | Party shortcuts (menu) |
| M | Mute audio |

Menus are fully navigable by keyboard; the mouse works for clicks where present.

## 5. Systems inventory (all must reach gameplay)

- **Exploration:** seeded tile world, 10 biomes, roads, towns, POIs, rifts/dungeons,
  gathering nodes, weather, day/night, collision, interactables, mount traversal.
- **Collection:** encounters, Weave Sigil capture, party (6), storage box (240),
  bestiary (seen/caught/caught-all forms), nicknames, release.
- **Combat:** turn-based, 18-type chart, physical/special/status moves, PP, priority,
  stat stages, status (Scorch, Toxin, Static, Lull, Frost, Frenzy), weather, abilities,
  wild + trainer battles, AI with role-aware decisions, rewards and faint handling.
- **Growth:** six growth curves, level-ups, move learning by level and by items,
  evolution chains (level, item, friendship, weather, location, move-known), forms.
- **Characters & quests:** dialogue trees, shops, quest boards, faction standing,
  main story (3 seals → ending), generated side quests with real objectives.
- **Items & crafting:** weapons/armor/accessories by class and tier, tools, consumables,
  sigils, materials, components, food, upgrades; recipes at stations; skill gates.
- **Gathering skills:** Logging, Mining, Herbalism, Foraging, Fishing, Cooking —
  XP, levels, yield gates tied to tool tiers.
- **Persistence:** save slots, migrations, world mutations, quest states, dex, skills.
- **Audio:** procedural WebAudio ambience + SFX (retro synth palette), mute.

## 6. Art direction (summary — full doc: VISUAL-DIRECTION.md)

Retro **2.5D / HD-2D**: pixel-art sprites (creatures, characters, props) living in a
3D world with an orthographic tilted camera, atmospheric fog, day/night lighting,
blob shadows, and a deliberately **low internal render resolution** upscaled with
nearest-neighbour so every pixel is crisp. Controlled palettes per biome. Not voxel,
not open-world survival — a JRPG-shaped diorama you walk through.

## 7. Content targets (tracked, not aspirational)

| Content | Target | Tracked in |
|---|---|---|
| Creature species | ≥ 1,700 unique, validated | `docs/CREATURE-DATABASE.md` |
| Evolution lines | ≥ 600 | same |
| Characters | ≥ 1,000 unique records | `docs/CHARACTER-DATABASE.md` |
| Items | ≥ 350 with sourcing | `docs/ITEM-AND-CRAFTING-SYSTEM.md` |
| Recipes | ≥ 120 validated chains | same |
| Moves / abilities | ≥ 250 / ≥ 100 | `docs/CREATURE-DATABASE.md` |
| Biomes / towns | 10 / ≥ 5 | `docs/CONTENT-ARCHITECTURE.md` |
| Quests | ≥ 100 (main + side) | same |

Counts are validated by automated tests (`tests/content.*`), never by hand-waving.

## 8. IP stance

MYTHWEAVE is **100% original**: names, lore, sprites, types, characters, sounds.
PokeAPI is used as a *structural* reference only (normalized relational data,
species/varieties/evolution/encounter relationships). No Pokémon names, artwork,
sprites, sounds, characters or text enter this repository. A generated-name
blocklist test guards against franchise-name collisions.

## 9. Definition of done (acceptance)

A player can: launch → start a new game → walk the world → trigger an encounter →
win/lose a battle → capture a creature → manage party + bestiary → gather + craft →
talk to NPCs → accept and turn in a quest → buy/sell → save and reload → reach the
ending milestone. Verified by automated tests **and** a human-playable live preview
(`docs/TESTING-AND-VERIFICATION.md`).
