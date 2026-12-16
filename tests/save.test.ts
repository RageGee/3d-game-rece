import { describe, it, expect, beforeEach } from 'vitest';
import { hasSave, loadSave, writeSave, clearSave, type SaveData } from '../src/save/storage';

// Minimal localStorage stub for the node test environment.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

function sample(): SaveData {
  return {
    version: 1,
    seedText: 'whispering-vale',
    player: { x: 12.5, y: 3.2, z: -7.75, facing: 1.2 },
    party: [{ speciesId: 'stoneling', x: 10, z: -6 }],
    boulderSmashed: true,
    playTime: 123.4,
    savedAt: '2026-12-16T08:00:00.000Z',
  };
}

describe('save storage', () => {
  it('round-trips a save payload', () => {
    expect(hasSave()).toBe(false);
    expect(loadSave()).toBe(null);
    expect(writeSave(sample())).toBe(true);
    expect(hasSave()).toBe(true);
    const loaded = loadSave();
    expect(loaded).not.toBe(null);
    expect(loaded!.seedText).toBe('whispering-vale');
    expect(loaded!.player.x).toBe(12.5);
    expect(loaded!.party[0].speciesId).toBe('stoneling');
    expect(loaded!.boulderSmashed).toBe(true);
  });

  it('clearSave removes the payload', () => {
    writeSave(sample());
    clearSave();
    expect(hasSave()).toBe(false);
    expect(loadSave()).toBe(null);
  });

  it('rejects corrupt or wrong-version payloads', () => {
    store.set('whispering-vale-save-v1', 'not json{');
    expect(loadSave()).toBe(null);
    store.set('whispering-vale-save-v1', JSON.stringify({ version: 99, seedText: 'x' }));
    expect(loadSave()).toBe(null);
  });
});
