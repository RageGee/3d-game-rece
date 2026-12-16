/**
 * Discovery tracking: which species the player has seen in the wild and which
 * have been recruited. Pure logic (no DOM) so it is unit-tested headlessly;
 * persisted into the save as optional fields (old saves restore empty).
 */

export interface DiscoverySnapshot {
  discovered: string[];
  recruitedSpecies: string[];
}

export class DiscoveryState {
  private readonly seen = new Set<string>();
  private readonly recruited = new Set<string>();

  constructor(private readonly allSpecies: readonly string[]) {}

  /** Record a sighting. Returns true when this is a NEW discovery. */
  discover(id: string): boolean {
    if (this.seen.has(id) || this.recruited.has(id)) return false;
    this.seen.add(id);
    return true;
  }

  /** Record a recruitment (also counts as seen). Returns true if newly recorded. */
  recruit(id: string): boolean {
    this.seen.add(id);
    if (this.recruited.has(id)) return false;
    this.recruited.add(id);
    return true;
  }

  isSeen(id: string): boolean {
    return this.seen.has(id);
  }

  isRecruited(id: string): boolean {
    return this.recruited.has(id);
  }

  /** 'befriended' > 'discovered' > 'unknown'. */
  statusOf(id: string): 'befriended' | 'discovered' | 'unknown' {
    if (this.recruited.has(id)) return 'befriended';
    if (this.seen.has(id)) return 'discovered';
    return 'unknown';
  }

  counts(): { seen: number; recruited: number; total: number } {
    return {
      seen: this.seen.size,
      recruited: this.recruited.size,
      total: this.allSpecies.length,
    };
  }

  /** Fraction of species at least sighted (0…1). */
  completion(): number {
    if (this.allSpecies.length === 0) return 0;
    return this.seen.size / this.allSpecies.length;
  }

  serialize(): DiscoverySnapshot {
    return {
      discovered: [...this.seen],
      recruitedSpecies: [...this.recruited],
    };
  }

  /** Rebuild from save data (tolerant of old saves with missing fields). */
  static restore(
    data: { discovered?: string[]; recruitedSpecies?: string[] } | null | undefined,
    allSpecies: readonly string[],
  ): DiscoveryState {
    const state = new DiscoveryState(allSpecies);
    const known = new Set(allSpecies);
    for (const id of data?.discovered ?? []) {
      if (known.has(id)) state.seen.add(id);
    }
    for (const id of data?.recruitedSpecies ?? []) {
      if (known.has(id)) {
        state.seen.add(id);
        state.recruited.add(id);
      }
    }
    return state;
  }
}
