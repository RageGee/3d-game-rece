# Creature Design Framework

**Date:** 2026-12-16 · Original system informed by PokeAPI structural research
(taxonomy, habitats, encounter slots, evolution chains) and silhouette analysis.
**All creatures, names, models and animations in Whispering Vale are original.**
No Pokémon IP, sprites, names or assets are used.

![Original creature concept sheet](creature-concept.jpg)
*Original concept sheet (generated for this document — the four current species
illustrate the Orbic, Avian, Quadruped-sturdy and Anuran families: distinct
silhouettes, two hues + one accent each.)*

## 1. Design pillars

1. **Silhouette first** — a creature must be identifiable as a pure black shape.
   Identity = mass distribution + one signature-trait anchor.
2. **Anatomy families, not one-off models** — shared part builders (torso, limb, wing,
   eye, tail families) assembled per species; new species are mostly configuration.
3. **Geometry carries identity** — flat-shaded procedural meshes; textures are accent
   only (insight #7 from the sprite study).
4. **Colour budget** — 2 dominant hues + 1 accent per species (PokeAPI
   `pokemon_colors` shows one-primary-per-species readability).
5. **Behaviour is data** — behaviour, habitat, movement and capabilities live in
   `SpeciesDef`, not in hardcoded branches.

## 2. Anatomy families

| Family | Silhouette grammar | Representative parts | Whispering Vale species |
|---|---|---|---|
| **Orbic** | Round mass, tiny limbs, oversized head/eyes (neoteny) | sphere torso, stub limbs, leaf/antenna accents | **Mossling** |
| **Avian / Glider** | Wing-span dominant, forward-leaning body, beak | swept wings, tail fan, talons | **Gustwing** |
| **Quadruped-sturdy** | Low heavy mass, 4 thick limbs, broad back | plate armour, horn/claw accents | **Stoneling** |
| **Anuran** | Coiled haunches, wide mouth, long feet | spring legs, round body | **Brookskip** |
| Serpentine (reserved) | Long spine, no limbs, head-forward | segmented body | — |
| Insectoid (reserved) | Six limbs, exoskeleton plates | carapace, mandibles | — |
| Amorphous (reserved) | Soft blob, floating parts | tendrils, glow core | — |

## 3. SpeciesDef data structure (current + planned)

```ts
interface CreatureCapabilities {
  ride: boolean;    // ground mount
  smash: boolean;   // break rock obstacles
  cut: boolean;     // clear vegetation obstacles
  swim: boolean;    // fast in water
  glide: boolean;   // flavour/air control
  flight: boolean;  // aerial mount (requires flightProfile)
}
interface SpeciesDef {
  id, name, archetype, sizeClass,
  colorPrimary, colorSecondary, colorAccent,     // colour budget
  silhouetteHook: string,                        // the signature trait
  speed, runSpeed, turnRate,                     // movement profile
  detectRadius, habitats, behaviour,
  capabilities, flightProfile?, description,
  growth?: { evolvesTo, trigger }                // future progression path
}
```

## 4. Behaviour & ecology mapping (from PokeAPI encounter model)

- **Habitat preferences** (`pokemon_habitats`): each species lists biome homes; the
  deterministic spawner weights habitat match first, then slope/altitude gates.
- **Behaviour categories** (extending `behaviour`): shy / curious / neutral / playful,
  with future: territorial, diurnal-nocturnal (day/night factors in the spawner).
- **Rarity slots** (like `encounter_slots`): per-chunk slot table with common/uncommon/
  rare weights — deterministic via the seeded hash.

## 5. Movement & interaction capabilities

Capabilities are **flags resolved generically** by obstacles (`solvableBy: AbilityKind[]`)
so multiple species can solve the same problem differently:

| AbilityKind | Capability | Example solver | Obstacle |
|---|---|---|---|
| `smash` | capabilities.smash | Stoneling | Boulder gate |
| `cut` | capabilities.cut | Mossling | Vine thicket |
| `flight` | flightProfile | Gustwing | Any (fly over) |

Future kinds (documented, not implemented): burn, illuminate, dig, swim-current,
strength-push. Adding one = new flag + obstacle list + a species profile.

## 6. Rig & animation spec (procedural)

- State-driven procedural animation (no baked clips): idle breathe, walk cycle (leg
  phase from `anim.phase`), flee sprint, alert head-up, wing flap (speed-scaled),
  flight pose (bank/pitch from the FlightController snapshot).
- `AnimState { phase, speed, alert }` is shared; species-specific amplitude maps
  multiply the part rotations.

## 7. Growth / transformation (optional path)

PokeAPI `evolution_chains` + `evolution_triggers` inspire (not copy) a light system:
keep the signature anchor, grow mass/appendages (study insight #3). Triggers in our
design: `friendship` (time in party) or `discovery milestones` — reserved for a later
phase; `growth?` field placeholder only.

## 8. IP & asset boundary (repeating, because it matters)

- PokeAPI = **research reference only** (BSD-3 code; Pokémon IP not licensed).
- Every model, name, colour scheme, animation and sound in the game is generated
  originally (procedural code / WebAudio / Arena image tools for docs).
- Sculta-generated meshes (if used) are authored by our scripts; provenance recorded;
  the GPL tool is never bundled.
