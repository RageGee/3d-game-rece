/**
 * DOM-based HUD: title screen, help overlay, and a debug/status readout.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private readonly title: HTMLElement;
  private readonly help: HTMLElement;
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

    this.help = document.createElement('div');
    this.help.style.cssText =
      'position:absolute;bottom:16px;left:50%;transform:translateX(-50%);' +
      'background:rgba(10,22,30,0.55);padding:10px 18px;border-radius:12px;' +
      'font-size:13px;letter-spacing:0.3px;white-space:nowrap;';
    this.help.innerHTML =
      '<b>WASD</b> move &nbsp;·&nbsp; <b>Shift</b> sprint &nbsp;·&nbsp; <b>Space</b> jump/swim up &nbsp;·&nbsp; <b>Mouse</b> look &nbsp;·&nbsp; <b>Wheel</b> zoom &nbsp;·&nbsp; <b>H</b> hide help';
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
      <div style="margin-top:18px;font-size:12.5px;opacity:0.75;">
        Phase 1 build · procedural terrain · more to come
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

  /** Update the status readout (call every frame). */
  update(dt: number, info: { x: number; y: number; z: number; biome: string; chunks: number; timeOfDay: number }): void {
    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsTime);
      this.frames = 0;
      this.fpsTime = 0;
    }
    const h = Math.floor(info.timeOfDay);
    const m = Math.floor((info.timeOfDay - h) * 60);
    this.status.innerHTML =
      `<b>Whispering Vale</b> &nbsp; ${this.fps} fps<br>` +
      `x ${info.x.toFixed(0)} &nbsp; y ${info.y.toFixed(0)} &nbsp; z ${info.z.toFixed(0)}<br>` +
      `${info.biome} &nbsp;·&nbsp; ${info.chunks} chunks &nbsp;·&nbsp; ${h}:${m.toString().padStart(2, '0')}`;
  }
}
