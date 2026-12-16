/**
 * Discovery journal panel (J): every species with its status, behaviour,
 * habitat and ability tags. Pure DOM overlay like the HUD.
 */
import type { SpeciesDef } from '../creatures/species';

export class JournalPanel {
  private readonly root: HTMLDivElement;
  visible = false;

  constructor(container: HTMLElement, speciesList: readonly SpeciesDef[]) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:absolute', 'top:50%', 'left:50%', 'transform:translate(-50%,-50%)',
      'width:min(560px,92vw)', 'max-height:76vh', 'overflow-y:auto',
      'background:rgba(12,20,28,0.92)', 'color:#e8f0e8',
      'border:1px solid rgba(140,180,140,0.35)', 'border-radius:10px',
      'padding:18px 22px', 'font:13px/1.6 system-ui,sans-serif',
      'display:none', 'z-index:35', 'box-shadow:0 10px 40px rgba(0,0,0,0.5)',
    ].join(';');

    const title = document.createElement('div');
    title.innerHTML = '<b style="font-size:16px">Discovery Journal</b> <span style="opacity:.65">— press J to close</span>';
    title.style.marginBottom = '10px';
    this.root.appendChild(title);

    const list = document.createElement('div');
    list.id = 'journal-list';
    this.root.appendChild(list);

    container.appendChild(this.root);
    this.render(speciesList, () => 'unknown');
  }

  /** Re-render with current statuses. `statusOf` maps species id → status. */
  render(
    speciesList: readonly SpeciesDef[],
    statusOf: (id: string) => 'befriended' | 'discovered' | 'unknown',
    counts?: { seen: number; recruited: number; total: number },
  ): void {
    const list = this.root.querySelector('#journal-list') as HTMLDivElement;
    const header = counts
      ? `<div style="opacity:.7;margin-bottom:10px">Discovered ${counts.seen}/${counts.total} · Befriended ${counts.recruited}/${counts.total}</div>`
      : '';
    const rows = speciesList.map((s) => {
      const st = statusOf(s.id);
      const known = st !== 'unknown';
      const name = known ? s.name : '???';
      const color = known ? '#' + s.colorPrimary.toString(16).padStart(6, '0') : '#556';
      const dot = st === 'befriended' ? '💚' : st === 'discovered' ? '👁' : '❔';
      const tags = known
        ? [s.behaviour, ...s.habitats.slice(0, 3),
           s.capabilities.ride ? 'ride' : '', s.capabilities.flight ? 'fly' : '',
           s.capabilities.smash ? 'smash' : '', s.capabilities.cut ? 'cut' : '',
           s.capabilities.swim ? 'swim' : ''].filter(Boolean).join(' · ')
        : 'not yet discovered';
      const desc = known ? `<div style="opacity:.75;margin-top:2px">${s.description}</div>` : '';
      return (
        `<div style="display:flex;gap:10px;padding:8px 0;border-top:1px solid rgba(140,180,140,0.18)">` +
        `<div style="width:14px;height:14px;border-radius:50%;background:${color};margin-top:4px;flex:none"></div>` +
        `<div><div><b>${name}</b> ${dot} <span style="opacity:.6">— ${tags}</span></div>${desc}</div>` +
        `</div>`
      );
    });
    list.innerHTML = header + rows.join('');
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? 'block' : 'none';
    return this.visible;
  }

  show(): void {
    this.visible = true;
    this.root.style.display = 'block';
  }

  hide(): void {
    this.visible = false;
    this.root.style.display = 'none';
  }

  dispose(): void {
    this.root.remove();
  }
}
