/**
 * DOM-based HUD: title screen, help overlay, and a debug/status readout.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private readonly title: HTMLElement;
  private readonly help: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly promptBar: HTMLElement;
  private readonly party: HTMLElement;
  private readonly toastEl: HTMLElement;
  private toastTimer = 0;
  private frames = 0;
  private fpsTime = 0;
  private fps = 0;

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText =
      'position:fixed;inset:0;pointer-events:none;font-family:inherit;color:#eef4f8;';
    app.appendChild(this.root);

    this.status = document.createElement('div');
    this.status.style.cssText =
      'position:absolute;top:12px;left:14px;background:rgba(10,22,30,0.55);' +
      'padding:8px 12px;border-radius:10px;font-size:12px;line-height:1.6;letter-spacing:0.3px;';
    this.root.appendChild(this.status);

    this.party = document.createElement('div');
    this.party.style.cssText =
      'position:absolute;top:12px;right:14px;background:rgba(10,22,30,0.55);' +
      'padding:10px 12px;border-radius:10px;font-size:12px;line-height:1.9;min-width:150px;';
    this.root.appendChild(this.party);

    this.prompt = document.createElement('div');
    this.prompt.style.cssText =
      'position:absolute;bottom:120px;left:50%;transform:translateX(-50%);display:none;' +
      'background:rgba(16,32,26,0.82);padding:12px 22px;border-radius:12px;font-size:15px;' +
      'letter-spacing:0.4px;text-align:center;min-width:260px;';
    this.prompt.innerHTML = `<div class="prompt-text"></div>
      <div style="height:6px;background:rgba(255,255,255,0.18);border-radius:4px;margin-top:9px;overflow:hidden;">
        <div class="prompt-bar" style="height:100%;width:0%;background:#8fd17a;border-radius:4px;transition:width 80ms linear;"></div>
      </div>`;
    this.root.appendChild(this.prompt);
    this.promptBar = this.prompt.querySelector('.prompt-bar') as HTMLElement;

    this.toastEl = document.createElement('div');
    this.toastEl.style.cssText =
      'position:absolute;top:22%;left:50%;transform:translateX(-50%);display:none;' +
      'background:rgba(20,40,32,0.88);padding:12px 26px;border-radius:12px;font-size:16px;' +
      'letter-spacing:0.5px;';
    this.root.appendChild(this.toastEl);

    this.help = document.createElement('div');
    this.help.style.cssText =
      'position:absolute;bottom:16px;left:50%;transform:translateX(-50%);' +
      'background:rgba(10,22,30,0.55);padding:10px 18px;border-radius:12px;' +
      'font-size:13px;letter-spacing:0.3px;white-space:nowrap;';
    this.help.innerHTML =
      '<b>WASD</b> move &nbsp;·&nbsp; <b>Shift</b> sprint &nbsp;·&nbsp; <b>Space</b> jump &nbsp;·&nbsp; <b>Mouse</b> look &nbsp;·&nbsp; <b>Wheel</b> zoom &nbsp;·&nbsp; <b>E</b> befriend &nbsp;·&nbsp; <b>R</b> ride &nbsp;·&nbsp; <b>F</b> ability &nbsp;·&nbsp; <b>1-4</b> select &nbsp;·&nbsp; <b>H</b> help';
    this.root.appendChild(this.help);

    this.title = document.createElement('div');
    this.title.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;background:radial-gradient(ellipse at 50% 35%, rgba(24,48,64,0.25), rgba(8,16,24,0.82));' +
      'pointer-events:auto;cursor:pointer;text-align:center;';
    this.title.innerHTML = `
      <div style="font-size:15px;letter-spacing:6px;opacity:0.85;">AN INFINITE PROCEDURAL CREATURE ADVENTURE</div>
      <h1 style="margin:10px 0 6px;font-size:clamp(42px,8vw,88px);letter-spacing:3px;font-weight:700;">
        WHISPERING&nbsp;VALE
      </h1>
      <div style="font-size:16px;opacity:0.9;max-width:560px;line-height:1.7;">
        A living valley of forest, river and mountain — explore, befriend creatures,
        and unlock the wild with their abilities.
      </div>
      <div style="margin-top:34px;padding:13px 34px;border-radius:999px;background:#e8f2e2;color:#1c2c22;
                  font-size:17px;font-weight:600;letter-spacing:1px;">
        CLICK TO EXPLORE
      </div>
      <div class="save-hint" style="margin-top:18px;font-size:12.5px;opacity:0.75;">
        Click to begin your adventure
      </div>`;
    this.root.appendChild(this.title);
    this.title.addEventListener('click', () => this.hideTitle());
  }

  hideTitle(): void {
    this.title.style.display = 'none';
  }

  get titleVisible(): boolean {
    return this.title.style.display !== 'none';
  }

  toggleHelp(): void {
    this.help.style.display = this.help.style.display === 'none' ? '' : 'none';
  }

  /** Show an interaction prompt. progress 0..1 draws the hold bar. */
  showPrompt(text: string, progress: number | null): void {
    this.prompt.style.display = 'block';
    const t = this.prompt.querySelector('.prompt-text') as HTMLElement;
    t.textContent = text;
    this.promptBar.style.width = `${Math.round((progress ?? 0) * 100)}%`;
    this.promptBar.parentElement!.style.visibility = progress === null ? 'hidden' : 'visible';
  }

  hidePrompt(): void {
    this.prompt.style.display = 'none';
  }

  /** Brief floating message. */
  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.style.display = 'block';
    this.toastTimer = 2.6;
  }

  /** Party panel contents. */
  setParty(
    members: Array<{
      name: string;
      color: number;
      active: boolean;
      canRide: boolean;
      canSmash: boolean;
      canFly: boolean;
    }>,
  ): void {
    if (members.length === 0) {
      this.party.innerHTML = '<b>Party</b><br><span style="opacity:0.65">No creatures yet.<br>Approach one and hold <b>E</b>.</span>';
      return;
    }
    const rows = members
      .map((m, i) => {
        const hex = m.color.toString(16).padStart(6, '0');
        const tags = [m.canRide ? 'Ride' : '', m.canFly ? 'Fly' : '', m.canSmash ? 'Smash' : '']
          .filter(Boolean)
          .join(' · ');
        return (
          `<div style="opacity:${m.active ? 1 : 0.72};margin:3px 0;">` +
          `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#${hex};margin-right:7px;"></span>` +
          `<b>${m.active ? '★ ' : `${i + 1} `}</b>${m.name}` +
          (tags ? ` <span style="opacity:0.6">(${tags})</span>` : '') +
          `</div>`
        );
      })
      .join('');
    this.party.innerHTML = '<b>Party</b><br>' + rows;
  }

  /** Update the status readout (call every frame). */
  update(
    dt: number,
    info: {
      x: number;
      y: number;
      z: number;
      biome: string;
      chunks: number;
      timeOfDay: number;
      mode?: string;
    },
  ): void {
    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsTime);
      this.frames = 0;
      this.fpsTime = 0;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.style.display = 'none';
    }
    const h = Math.floor(info.timeOfDay);
    const m = Math.floor((info.timeOfDay - h) * 60);
    const modeLine = info.mode ? `<br><b>${info.mode}</b>` : '';
    this.status.innerHTML =
      `<b>Whispering Vale</b> &nbsp; ${this.fps} fps<br>` +
      `x ${info.x.toFixed(0)} &nbsp; y ${info.y.toFixed(0)} &nbsp; z ${info.z.toFixed(0)}<br>` +
      `${info.biome} &nbsp;·&nbsp; ${info.chunks} chunks &nbsp;·&nbsp; ${h}:${m.toString().padStart(2, '0')}` +
      modeLine;
  }
}
