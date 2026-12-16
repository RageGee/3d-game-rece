/**
 * Local save/load via localStorage. The world itself is never stored —
 * it regenerates from the seed. Only mutable state is saved.
 */
export interface PartySaveEntry {
  speciesId: string;
  x: number;
  z: number;
}

export interface SaveData {
  version: 1;
  seedText: string;
  player: { x: number; y: number; z: number; facing: number };
  party: PartySaveEntry[];
  boulderSmashed: boolean;
  playTime: number;
  savedAt: string;
  /** Hour of day (0…24). Optional — absent in pre-0.7 saves (defaults apply). */
  timeOfDay?: number;
  /** Species ids discovered (seen in the wild). Optional for old saves. */
  discovered?: string[];
  /** Species ids ever recruited. Optional for old saves. */
  recruitedSpecies?: string[];
  /** Vine thicket cleared. Optional for old saves. */
  vineCleared?: boolean;
}

const KEY = 'whispering-vale-save-v1';

export function hasSave(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1 || typeof data.seedText !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
