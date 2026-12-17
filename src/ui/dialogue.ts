/**
 * Dialogue runner: DialogueGraph → portrait + typewriter + choices.
 * Effects are forwarded to `onEffect`; the host applies them to game state.
 */
import type { CharacterDef, DialogueEffect, DialogueGraph, DialogueNode } from '../content/schema.ts';
import type { ContentDB } from '../game/content.ts';
import { characterCanvas } from '../art/characterArt.ts';
import { clear, el } from './dom.ts';

export interface DialogueHandlers {
  onEffect(fx: DialogueEffect | undefined): void;
  onClose(): void;
}

export class DialogueUI {
  private node: HTMLElement | null = null;
  private graph: DialogueGraph | null = null;
  private current: DialogueNode | null = null;
  private typer: number | null = null;
  private speaker: CharacterDef | null = null;

  isOpen(): boolean {
    return this.node !== null;
  }

  openCustom(root: HTMLElement, db: ContentDB, text: string, speakerName: string, onDone: () => void): void {
    this.close();
    const n = el(`
      <div class="dialogue">
        <div class="dialogue-portrait"><div class="portrait-letter">${speakerName.slice(0, 1)}</div></div>
        <div class="dialogue-body">
          <div class="dialogue-name">${speakerName}</div>
          <div class="dialogue-text"></div>
          <div class="dialogue-choices">
            <button class="btn" data-next="1">Continue ▸</button>
          </div>
        </div>
      </div>
    `);
    root.appendChild(n);
    this.node = n;
    const textEl = n.querySelector('.dialogue-text') as HTMLElement;
    this.typeInto(textEl, text, () => undefined);
    n.querySelector('[data-next]')?.addEventListener('click', () => {
      this.close();
      onDone();
    });
    void db;
  }

  open(
    root: HTMLElement, db: ContentDB, graphId: string, handlers: DialogueHandlers, rngSeed: number,
  ): boolean {
    const graph = db.dialogue.find((g) => g.id === graphId);
    if (!graph) return false;
    this.close();
    this.graph = graph;
    const n = el(`
      <div class="dialogue">
        <div class="dialogue-portrait"><div class="portrait-letter">?</div></div>
        <div class="dialogue-body">
          <div class="dialogue-name">…</div>
          <div class="dialogue-text"></div>
          <div class="dialogue-choices"></div>
        </div>
      </div>
    `);
    root.appendChild(n);
    this.node = n;
    this.goto(db, graph.entry, handlers, rngSeed);
    return true;
  }

  private goto(db: ContentDB, nodeId: string, handlers: DialogueHandlers, rngSeed: number): void {
    const g = this.graph;
    const n = this.node;
    if (!g || !n) return;
    const node = g.nodes[nodeId];
    if (!node) {
      this.close();
      handlers.onClose();
      return;
    }
    if (this.current?.id === 'end' || (this.current === node && nodeId === 'end')) {
      // stepping past the farewell node closes the conversation
      this.close();
      handlers.onClose();
      return;
    }
    this.current = node;
    // speaker
    const speakerId = node.speaker;
    this.speaker = speakerId ? db.characters.find((c) => c.id === speakerId) ?? null : this.speaker;
    const name = this.speaker?.name ?? (speakerId ? speakerId : '???');
    const nameEl = n.querySelector('.dialogue-name') as HTMLElement;
    nameEl.textContent = name;
    const portrait = n.querySelector('.dialogue-portrait') as HTMLElement;
    if (this.speaker) {
      clear(portrait);
      const cv = characterCanvas(this.speaker.appearance, 'portrait', 2);
      if (cv) portrait.appendChild(cv);
      else portrait.appendChild(el(`<div class="portrait-letter">${name.slice(0, 1)}</div>`));
    } else {
      portrait.innerHTML = `<div class="portrait-letter">${name.slice(0, 1)}</div>`;
    }
    // text
    const textEl = n.querySelector('.dialogue-text') as HTMLElement;
    if (this.typer) window.clearInterval(this.typer);
    this.typeInto(textEl, node.text, () => undefined);
    // choices / continue
    const choices = n.querySelector('.dialogue-choices') as HTMLElement;
    clear(choices);
    if (node.choices && node.choices.length > 0) {
      for (const ch of node.choices) {
        const b = el(`<button class="btn choice">${ch.text}</button>`);
        b.addEventListener('click', () => {
          if (node.effect && node.effect.type !== 'none') handlers.onEffect(node.effect);
          this.advanceTo(db, ch.next, handlers, rngSeed);
        });
        choices.appendChild(b);
      }
    } else {
      const next = node.next ?? 'end';
      const b = el(`<button class="btn choice">▸</button>`);
      b.addEventListener('click', () => {
        if (node.effect && node.effect.type !== 'none') handlers.onEffect(node.effect);
        this.advanceTo(db, next, handlers, rngSeed);
      });
      choices.appendChild(b);
      // keyboard advance
      this.keyHandler = (ev: KeyboardEvent): void => {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'e' || ev.key === 'E') {
          ev.preventDefault();
          b.click();
        }
      };
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  private advanceTo(
    db: ContentDB, next: string, handlers: DialogueHandlers, rngSeed: number,
  ): void {
    const g = this.graph;
    if (next === 'end') {
      if (g?.nodes.end && this.current?.id !== 'end') {
        this.goto(db, 'end', handlers, rngSeed);
      } else {
        this.close();
        handlers.onClose();
      }
      return;
    }
    this.goto(db, next, handlers, rngSeed);
  }

  private keyHandler: ((ev: KeyboardEvent) => void) | null = null;

  private typeInto(elx: HTMLElement, text: string, _done: () => void): void {
    elx.textContent = '';
    let i = 0;
    const fast = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (fast) {
      elx.textContent = text;
      return;
    }
    this.typer = window.setInterval(() => {
      i += 2;
      elx.textContent = text.slice(0, i);
      if (i >= text.length) {
        if (this.typer) window.clearInterval(this.typer);
        this.typer = null;
      }
    }, 16);
  }

  close(): void {
    if (this.typer) window.clearInterval(this.typer);
    this.typer = null;
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    this.keyHandler = null;
    if (this.node) this.node.remove();
    this.node = null;
    this.graph = null;
    this.current = null;
    this.speaker = null;
  }
}
