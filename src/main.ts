/**
 * Bootstrap: create the game inside #app.
 * The world seed is deterministic; pass ?seed=my-seed in the URL to change it.
 */
import { Game } from './core/game';

const app = document.getElementById('app');
if (!app) {
  throw new Error('#app container missing from index.html');
}

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') ?? 'whispering-vale';

const game = new Game(app, { seedText });
game.start();
