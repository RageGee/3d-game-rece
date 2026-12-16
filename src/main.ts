/**
 * Bootstrap: create the game inside #app.
 *
 * - `?seed=my-seed` loads a specific deterministic world.
 * - `?fresh=1` (or pressing N on the title screen) clears saved progress.
 * - Otherwise, saved progress is restored automatically (localStorage).
 */
import { Game } from './core/game';
import { loadSave, clearSave, hasSave } from './save/storage';
import { Hud } from './ui/hud';

const app = document.getElementById('app');
if (!app) {
  throw new Error('#app container missing from index.html');
}

const params = new URLSearchParams(window.location.search);
const fresh = params.has('fresh');
if (fresh) clearSave();

const explicitSeed = params.get('seed');
const save = fresh ? null : loadSave();

const seedText = explicitSeed ?? save?.seedText ?? 'whispering-vale';

// Restore only when the save belongs to the world we are entering.
let restore = null;
if (save && (explicitSeed === null || explicitSeed === save.seedText)) {
  restore = save;
}

const game = new Game(app, { seedText, restore });
game.start();

// Title-screen hint (the HUD is created inside Game; find it via DOM state).
const hint = document.querySelector('.save-hint') as HTMLElement | null;
if (hint) {
  hint.textContent = hasSave() && !fresh
    ? 'Saved progress found — click to continue · press N for a fresh world'
    : 'Click to begin your adventure';
}

// Press N (when not playing) to wipe the save and start a fresh world.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyN' && document.pointerLockElement === null) {
    clearSave();
    const url = new URL(window.location.href);
    url.searchParams.set('fresh', '1');
    window.location.href = url.toString();
  }
});

// Expose for debugging in the browser console.
(window as unknown as { game: Hud | Game }).game = game;
