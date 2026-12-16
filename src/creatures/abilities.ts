/**
 * Capability-based ability resolution.
 *
 * Environmental obstacles declare which ability kinds can solve them; any
 * creature whose capability flags match can act. Species are NEVER hardcoded
 * into obstacles — new creatures with the right capability automatically
 * become valid solutions.
 */
import type { CreatureCapabilities } from './species';

export type AbilityKind = 'smash' | 'cut' | 'burn' | 'illuminate';

/** Which capability flag satisfies each ability kind. */
const REQUIRED: Record<AbilityKind, (caps: CreatureCapabilities) => boolean> = {
  smash: (c) => c.smash,
  cut: (c) => c.cut,
  burn: () => false, // future capability
  illuminate: () => false, // future capability
};

export function canSolve(caps: CreatureCapabilities, kind: AbilityKind): boolean {
  return REQUIRED[kind](caps);
}

/** First matching kind for a creature against an obstacle's accepted kinds. */
export function solveKind(
  caps: CreatureCapabilities,
  accepted: readonly AbilityKind[],
): AbilityKind | null {
  for (const kind of accepted) {
    if (canSolve(caps, kind)) return kind;
  }
  return null;
}

export function describeKind(kind: AbilityKind): string {
  switch (kind) {
    case 'smash':
      return 'smashes';
    case 'cut':
      return 'cuts';
    case 'burn':
      return 'burns';
    case 'illuminate':
      return 'illuminates';
  }
}
