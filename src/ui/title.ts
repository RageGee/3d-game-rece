/**
 * Title screen: logo, New Game (opens starter dialogue in main), Continue.
 */
import { clear, el } from './dom.ts';

export interface TitleOpts {
  hasSave: boolean;
  loading: boolean;
  error?: string;
  onNew(): void;
  onContinue(): void;
}

export function openTitle(root: HTMLElement, opts: TitleOpts): void {
  clear(root);
  root.classList.add('screen');
  const node = el(`
    <div class="title-screen">
      <div class="title-kicker">A LIVING BESTIARY</div>
      <h1 class="title-logo">MYTH<span>WEAVE</span></h1>
      <div class="title-sub">walk the frayed world · bind wild threads · reweave the Seals</div>
      <div class="title-buttons">
        <button class="btn big" data-act="new" ${opts.loading ? 'disabled' : ''}>
          ${opts.loading ? 'Loading bestiary…' : 'New Game'}
        </button>
        <button class="btn big ghost" data-act="continue" ${opts.hasSave && !opts.loading ? '' : 'disabled'}>
          Continue
        </button>
      </div>
      ${opts.error ? `<div class="title-error">${opts.error}</div>` : ''}
      <div class="title-foot">
        WASD / arrows move · E interact · Tab party &amp; dex · Esc menu
      </div>
    </div>
  `);
  root.appendChild(node);
  node.querySelector('[data-act="new"]')?.addEventListener('click', () => opts.onNew());
  node.querySelector('[data-act="continue"]')?.addEventListener('click', () => opts.onContinue());
}
