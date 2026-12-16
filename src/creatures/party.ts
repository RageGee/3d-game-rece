/**
 * Party: recruited creatures that follow the player.
 *
 * Party members are full Creature instances removed from wild simulation;
 * they follow behind the player and one is designated "active" for abilities.
 */
import type { Creature } from './creature';

const MAX_PARTY = 4;

export interface PartyMemberInfo {
  name: string;
  color: number;
  active: boolean;
  canRide: boolean;
  canSmash: boolean;
  canFly: boolean;
}

export class Party {
  private readonly members: Creature[] = [];
  private activeIndex = 0;

  get size(): number {
    return this.members.length;
  }

  get full(): boolean {
    return this.members.length >= MAX_PARTY;
  }

  list(): Creature[] {
    return [...this.members];
  }

  active(): Creature | null {
    return this.members[this.activeIndex] ?? null;
  }

  /** Recruit a wild creature. Returns false if the party is full. */
  add(creature: Creature): boolean {
    if (this.full) return false;
    creature.recruited = true;
    this.members.push(creature);
    return true;
  }

  select(index: number): void {
    if (index >= 0 && index < this.members.length) this.activeIndex = index;
  }

  /** Nearest party member within `maxDist` of a point (for mounting etc.). */
  nearestTo(x: number, z: number, maxDist: number): Creature | null {
    let best: Creature | null = null;
    let bestD = maxDist;
    for (const m of this.members) {
      const d = Math.hypot(m.position.x - x, m.position.z - z);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  /** Update follower trail positions. Call after the spawner update. */
  update(dt: number, px: number, pz: number, facing: number, mounted: Creature | null): void {
    let slot = 0;
    for (const m of this.members) {
      if (m === mounted) continue;
      const behind = 2.6 + slot * 1.9;
      const side = slot % 2 === 0 ? -1.2 : 1.2;
      const tx = px - Math.sin(facing) * behind + Math.cos(facing) * side;
      const tz = pz - Math.cos(facing) * behind - Math.sin(facing) * side;
      m.update(dt, px, pz, { x: tx, z: tz });
      slot++;
    }
  }

  info(): PartyMemberInfo[] {
    return this.members.map((m, i) => ({
      name: m.species.name,
      color: m.species.colorPrimary,
      active: i === this.activeIndex,
      canRide: m.species.capabilities.ride,
      canSmash: m.species.capabilities.smash,
      canFly: m.species.capabilities.flight && m.species.flightProfile !== undefined,
    }));
  }

  dispose(): void {
    for (const m of this.members) m.dispose();
    this.members.length = 0;
  }
}
