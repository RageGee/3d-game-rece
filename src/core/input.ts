/**
 * Input manager: keyboard state, mouse look deltas, pointer lock, wheel zoom.
 */
export class Input {
  readonly keys = new Set<string>();
  /** Keys pressed since the last consumePress/clearPresses (edge triggers). */
  readonly justPressed = new Set<string>();
  /** Accumulated mouse look (radians) since last consume. */
  lookYaw = 0;
  lookPitch = 0;
  /** Desired camera zoom offset from wheel (-1..1 per event burst). */
  zoomDelta = 0;
  pointerLocked = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.keys.has(e.code)) this.justPressed.add(e.code);
    this.keys.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  };
  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };
  private readonly onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked) return;
    this.lookYaw += e.movementX * 0.0026;
    this.lookPitch += e.movementY * 0.0022;
  };
  private readonly onWheel = (e: WheelEvent): void => {
    this.zoomDelta += e.deltaY * 0.0012;
    e.preventDefault();
  };
  private readonly onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (!this.pointerLocked) {
      this.keys.clear();
      this.justPressed.clear();
    }
  };

  constructor(private readonly canvas: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  requestLock(): void {
    if (!this.pointerLocked) {
      // Pointer lock must be requested from a user gesture; callers invoke
      // this from click handlers.
      void this.canvas.requestPointerLock();
    }
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** Edge-triggered press: true exactly once per physical key press. */
  consumePress(code: string): boolean {
    return this.justPressed.delete(code);
  }

  /** Drop any unconsumed presses (call at end of frame). */
  clearPresses(): void {
    this.justPressed.clear();
  }

  /** Consume accumulated look input. */
  consumeLook(): { yaw: number; pitch: number } {
    const { lookYaw, lookPitch } = this;
    this.lookYaw = 0;
    this.lookPitch = 0;
    return { yaw: lookYaw, pitch: lookPitch };
  }

  consumeZoom(): number {
    const z = this.zoomDelta;
    this.zoomDelta = 0;
    return z;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
  }
}
