/**
 * Game: wires the renderer, world streaming, player, camera and HUD together.
 */
import * as THREE from 'three';
import { Input } from './input';
import { Terrain } from '../world/terrain';
import { ChunkManager } from '../world/chunk';
import { VegetationManager } from '../world/vegetation';
import { PlayerController } from '../player/controller';
import { CameraRig } from '../player/cameraRig';
import { Explorer } from '../player/explorer';
import { Sky } from '../render/sky';
import { Water } from '../render/water';
import { Hud } from '../ui/hud';
import { seedFromString, mulberry32, hash2dInt } from './rng';
import { CreatureSpawner } from '../creatures/spawner';
import { Party } from '../creatures/party';
import { Creature } from '../creatures/creature';
import { SPECIES, speciesById } from '../creatures/species';
import { DiscoveryState } from '../creatures/discovery';
import { BoulderGate } from '../world/obstacle';
import { VineThicket } from '../world/vinegate';
import { solveKind, describeKind, type AbilityKind } from '../creatures/abilities';
import { FlightController, type FlightState } from '../player/flight';
import { JournalPanel } from '../ui/journal';
import { AudioSynth, stepInterval } from '../audio/synth';
import { skyPalette } from '../render/sky';
import { writeSave, type SaveData } from '../save/storage';

export interface GameOptions {
  seedText?: string;
  /** Restore point from a previous session (save/load). */
  restore?: SaveData | null;
}

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly input: Input;
  private readonly terrain: Terrain;
  private readonly chunks: ChunkManager;
  private readonly vegetation: VegetationManager;
  private readonly player: PlayerController;
  private readonly rig: CameraRig;
  private readonly explorer: Explorer;
  private readonly sky: Sky;
  private readonly water: Water;
  private readonly hud: Hud;
  private readonly spawner: CreatureSpawner;
  private readonly party = new Party();
  private readonly boulder: BoulderGate;
  private readonly vine: VineThicket;
  readonly seedText: string;
  readonly seed: number;
  private mounted: Creature | null = null;
  private flight: FlightController | null = null;
  private lastFlightState: FlightState | null = null;
  private befriendProgress = 0;
  private discovery: DiscoveryState;
  private readonly journal: JournalPanel;
  private discoveryTimer = 0;
  private readonly audio = new AudioSynth();
  private stepAccum = 0;
  private prevVy = 0;
  private wasGround = true;
  private befriendTarget: Creature | null = null;
  private saveTimer = 0;
  private readonly clock = new THREE.Clock();
  private elapsed = 0;
  private timeOfDay = 9.5;
  /** Real seconds per full in-game day (8 minutes). */
  private static readonly DAY_SECONDS = 480;
  private disposed = false;

  constructor(container: HTMLElement, options: GameOptions = {}) {
    const seedText = options.seedText ?? 'whispering-vale';
    const seed = seedFromString(seedText);
    this.seedText = seedText;
    this.seed = seed;

    // Renderer.
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.1,
      3200,
    );

    this.input = new Input(this.renderer.domElement);
    this.terrain = new Terrain(seed);
    this.chunks = new ChunkManager(this.scene, this.terrain);
    this.vegetation = new VegetationManager(this.scene, this.terrain, seed);
    const spawn = this.terrain.spawnPoint();
    this.player = new PlayerController(this.terrain, spawn);
    this.rig = new CameraRig(this.camera, this.terrain, this.player);
    this.explorer = new Explorer();
    this.scene.add(this.explorer.root);
    this.sky = new Sky(this.scene);
    this.water = new Water(this.scene);
    this.hud = new Hud(container);
    this.discovery = new DiscoveryState(SPECIES.map((s) => s.id));
    this.journal = new JournalPanel(container, SPECIES);
    this.spawner = new CreatureSpawner(this.scene, this.terrain, seed);
    this.boulder = new BoulderGate(this.scene, this.terrain, spawn.x + 4, spawn.z - 150);
    this.vine = new VineThicket(this.scene, this.terrain, spawn.x - 140, spawn.z - 60);
    this.hud.setParty([]);

    // Start the camera behind the player.
    this.rig.yaw = Math.PI * 1.15;
    this.chunks.warmUp(this.player.position.x, this.player.position.z);
    this.vegetation.warmUp(this.player.position.x, this.player.position.z);

    // Input UX: click to (re)acquire pointer lock.
    const canvas = this.renderer.domElement;
    canvas.addEventListener('click', this.onCanvasClick);
    window.addEventListener('keydown', this.onGlobalKeyDown);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('beforeunload', this.onBeforeUnload);

    // Restore saved progress (Phase 5).
    if (options.restore) {
      this.restoreSave(options.restore);
      this.hud.toast('Welcome back — progress restored.');
    }
  }

  start(): void {
    this.clock.start();
    this.renderer.setAnimationLoop(this.tick);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    this.timeOfDay = (this.timeOfDay + (dt / Game.DAY_SECONDS) * 24) % 24;

    // Systems.
    if (this.mounted) {
      this.updateMounted(dt);
    } else {
      this.player.update(dt, this.input, this.rig.movementYaw());
      // Environmental gate collision (until cleared).
      const resolved = this.resolveGates(this.player.position.x, this.player.position.z);
      this.player.position.x = resolved.x;
      this.player.position.z = resolved.z;
      this.updateFootsteps(dt);
    }
    this.rig.update(dt, this.input);
    this.explorer.update(dt, this.player);
    this.chunks.update(this.player.position.x, this.player.position.z);
    this.vegetation.update(this.player.position.x, this.player.position.z);
    this.boulder.update(dt);
    this.vine.update(dt);
    if (this.boulder.announceOnce(this.player.position.x, this.player.position.z)) {
      this.hud.toast('A pile of boulders blocks the northern shortcut…');
    }
    if (this.vine.announceOnce(this.player.position.x, this.player.position.z)) {
      this.hud.toast('A wall of thick vines chokes the forest path…');
    }

    // Creatures & party.
    const px = this.player.position.x;
    const pz = this.player.position.z;
    this.spawner.update(dt, px, pz, { x: px, z: pz });
    this.party.update(dt, px, pz, this.player.facing, this.mounted);
    if (!this.hud.titleVisible) {
      this.updateInteraction(dt);
      this.updatePartySelection();
      this.updateActions();
      this.scanDiscoveries(dt);
    }
    this.water.update(dt, this.player.position.x, this.player.position.z);
    this.audio.update(dt, skyPalette(this.timeOfDay).dayFactor);
    this.sky.follow(this.player.position.x, this.player.position.y, this.player.position.z, this.timeOfDay);
    this.sky.setTimeOfDay(this.timeOfDay);

    // Periodic autosave (never while the title screen is up).
    this.saveTimer += dt;
    if (this.saveTimer >= 45 && !this.hud.titleVisible) {
      this.saveTimer = 0;
      this.saveGame();
    }

    // HUD: in-game day clock (0..24h), driven by the day/night cycle.
    const timeOfDay = this.timeOfDay;
    const biome = this.terrain.biomeAt(this.player.position.x, this.player.position.z);
    let mode: string | undefined;
    if (this.flight && this.flight.state !== 'grounded') {
      const labels: Record<FlightState, string> = {
        grounded: 'perched',
        takeoff: 'takeoff',
        ascending: 'climbing',
        cruising: 'cruising',
        descending: 'descending',
        landing: 'landing',
      };
      const alt = this.player.position.y - this.terrain.height(this.player.position.x, this.player.position.z);
      mode = `Flight: ${labels[this.flight.state]} · ${alt.toFixed(0)}m AGL`;
    }
    this.hud.update(dt, {
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
      biome: biome.name,
      chunks: this.chunks.chunkCount,
      timeOfDay,
      mode,
    });

    this.renderer.render(this.scene, this.camera);
    this.input.clearPresses();
  };

  /** Nearest wild creature within interaction range. */
  private nearestWild(maxDist: number): Creature | null {
    let best: Creature | null = null;
    let bestD = maxDist;
    for (const c of this.spawner.creatures) {
      if (c.recruited) continue;
      const d = Math.hypot(
        c.position.x - this.player.position.x,
        c.position.z - this.player.position.z,
      );
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /** Context interaction prompts + hold-E befriending. */
  private updateInteraction(dt: number): void {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const agl = this.player.position.y - this.terrain.height(px, pz);

    // 1. Blocked gates (highest priority; ground-level only).
    for (const gate of this.gateList()) {
      if (!gate.solved && gate.distTo(px, pz) < 9.5 && agl < 8) {
        const solver = this.party
          .list()
          .find((m) => solveKind(m.species.capabilities, gate.solvableBy) !== null);
        if (solver) {
          const kind = solveKind(solver.species.capabilities, gate.solvableBy)!;
          this.hud.showPrompt(`Press F — ${solver.species.name} ${describeKind(kind)} the ${gate.label}`, null);
        } else {
          this.hud.showPrompt(gate.hint, null);
        }
        this.befriendProgress = 0;
        return;
      }
    }

    // 2. Befriend a nearby wild creature (hold E; ground-level only).
    const target = agl < 4 ? this.nearestWild(3.4) : null;
    if (target) {
      if (target !== this.befriendTarget) {
        this.befriendTarget = target;
        this.befriendProgress = 0;
      }

      // Party full: static hint only (no hold progress, no toast spam).
      if (this.party.full) {
        this.befriendProgress = 0;
        this.hud.showPrompt('Party is full — four companions max', null);
        return;
      }

      const holding = this.input.isDown('KeyE');
      if (holding) {
        this.befriendProgress = Math.min(1, this.befriendProgress + dt / 1.1);
        if (this.befriendProgress >= 1) {
          this.befriendProgress = 0;
          this.spawner.remove(target);
          this.party.add(target);
          this.discovery.recruit(target.species.id);
          this.refreshJournal();
          this.audio.befriend();
          this.hud.toast(`${target.species.name} joined your party!`);
          this.hud.setParty(this.party.info());
          this.hud.hidePrompt();
          return;
        }
      } else {
        this.befriendProgress = Math.max(0, this.befriendProgress - dt * 1.6);
      }

      this.hud.showPrompt(
        `Hold E — Befriend ${target.species.name}`,
        holding ? this.befriendProgress : null,
      );
      return;
    }

    this.befriendProgress = 0;
    this.befriendTarget = null;

    // 3. Riding / flight prompts.
    if (this.mounted) {
      if (this.flight) {
        const airborne = this.flight.state !== 'grounded';
        this.hud.showPrompt(
          airborne
            ? `Flying ${this.mounted.species.name} — Space/Shift ascend/descend · R — land first`
            : `Riding ${this.mounted.species.name} — Space to take off · R to dismount`,
          null,
        );
      } else {
        this.hud.showPrompt(`Riding ${this.mounted.species.name} — Press R to dismount`, null);
      }
      return;
    }
    const rideable = this.party
      .list()
      .find((m) => this.isMountable(m) && m.position.distanceTo(this.player.position) < 5);
    if (rideable) {
      const verb = rideable.species.flightProfile ? 'Ride/Fly' : 'Ride';
      this.hud.showPrompt(`Press R — ${verb} ${rideable.species.name}`, null);
      return;
    }

    this.hud.hidePrompt();
  }

  /** Keys 1-4 select the active party member (edge-triggered). */
  private updatePartySelection(): void {
    for (let i = 0; i < 4; i++) {
      if (this.input.consumePress(`Digit${i + 1}`)) {
        if (i < this.party.size) {
          this.party.select(i);
          this.hud.setParty(this.party.info());
        }
      }
    }
  }

  /** Edge-triggered actions: R ride/dismount, F smash, K quick save. */
  private updateActions(): void {
    if (this.input.consumePress('KeyR')) {
      if (this.mounted) {
        this.dismount();
      } else {
        this.tryMount();
      }
    }
    if (this.input.consumePress('KeyF')) {
      this.tryInteract();
    }
    if (this.input.consumePress('KeyK')) {
      this.saveGame();
      this.hud.toast('Progress saved.');
    }
    if (this.input.consumePress('KeyJ')) {
      this.refreshJournal();
      this.journal.toggle();
    }
    if (this.input.consumePress('KeyM')) {
      const muted = this.audio.toggleMute();
      this.hud.toast(muted ? 'Sound muted (M).' : 'Sound on.');
    }
  }

  /** Footstep cadence + jump/land sounds while walking. */
  private updateFootsteps(dt: number): void {
    const v = this.player.velocity;
    const speed = Math.hypot(v.x, v.z);
    if (this.player.onGround && speed > 2) {
      this.stepAccum += speed * dt;
      if (this.stepAccum >= stepInterval()) {
        this.stepAccum = 0;
        this.audio.step();
      }
    } else {
      this.stepAccum = 0;
    }
    if (this.prevVy <= 0.5 && v.y > 3) this.audio.jump();
    if (!this.wasGround && this.player.onGround) this.audio.land();
    this.prevVy = v.y;
    this.wasGround = this.player.onGround;
  }

  /** Throttled sighting scan: wild creatures nearby count as discoveries. */
  private scanDiscoveries(dt: number): void {
    this.discoveryTimer += dt;
    if (this.discoveryTimer < 0.5) return;
    this.discoveryTimer = 0;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    for (const c of this.spawner.creatures) {
      const d = Math.hypot(c.position.x - px, c.position.z - pz);
      if (d < 15 && this.discovery.discover(c.species.id)) {
        this.refreshJournal();
        this.audio.discovery();
        this.hud.toast(`New species discovered: ${c.species.name}! (J — journal)`);
      }
    }
  }

  private refreshJournal(): void {
    this.journal.render(SPECIES, (id) => this.discovery.statusOf(id), this.discovery.counts());
  }

  /**
   * Uniform view over environmental gates (boulders, vines, …). Obstacles
   * declare ability kinds — never species — so any capable creature solves them.
   */
  private gateList(): Array<{
    label: string;
    hint: string;
    solved: boolean;
    solvableBy: readonly AbilityKind[];
    distTo: (x: number, z: number) => number;
    clear: (instant?: boolean) => void;
  }> {
    return [
      {
        label: 'boulders',
        hint: 'The boulders are too heavy — a strong creature could smash them',
        solved: this.boulder.smashed,
        solvableBy: this.boulder.solvableBy,
        distTo: (x, z) => this.boulder.distTo(x, z),
        clear: (i) => this.boulder.smash(i),
      },
      {
        label: 'vines',
        hint: 'Dense vines block the path — a sharp or strong creature could clear them',
        solved: this.vine.cleared,
        solvableBy: this.vine.solvableBy,
        distTo: (x, z) => this.vine.distTo(x, z),
        clear: (i) => this.vine.clear(i),
      },
    ];
  }

  /** Sequential circle-collision resolution against every unresolved gate. */
  private resolveGates(x: number, z: number): { x: number; z: number } {
    let r = this.boulder.resolve(x, z);
    r = this.vine.resolve(r.x, r.z);
    return r;
  }

  /** Creatures that can be mounted: ground riding or aerial mounts. */
  private isMountable(m: Creature): boolean {
    return (
      (m.species.capabilities.ride || m.species.capabilities.flight) &&
      (m.species.capabilities.flight ? m.species.flightProfile !== undefined : true)
    );
  }

  /** Mount the nearest mountable party member. */
  private tryMount(): void {
    const rideable = this.party
      .list()
      .find((m) => this.isMountable(m) && m.position.distanceTo(this.player.position) < 5);
    if (!rideable) return;
    this.mounted = rideable;
    this.explorer.root.visible = false;
    this.player.velocity.x = 0;
    this.player.velocity.y = 0;
    this.player.velocity.z = 0;

    const profile = rideable.species.flightProfile;
    rideable.flightPosed = profile !== undefined;
    if (profile) {
      this.flight = new FlightController(
        profile,
        (x, z) => this.terrain.height(x, z),
        rideable.position.x,
        rideable.position.z,
        (x, z, altitude) => (altitude < 8 ? this.resolveGates(x, z) : { x, z }),
      );
      this.flight.heading = rideable.heading;
      this.lastFlightState = 'grounded';
      this.hud.toast(`Riding ${rideable.species.name}! Press Space to take off.`);
    } else {
      this.hud.toast(`Riding ${rideable.species.name}. Hold Shift to gallop!`);
    }
    this.hud.setParty(this.party.info());
  }

  private dismount(): void {
    const m = this.mounted;
    if (!m) return;
    // Flying mounts must land before the rider can step off.
    if (this.flight && this.flight.state !== 'grounded') {
      this.hud.toast('Land before dismounting — hold Shift to descend.');
      return;
    }
    // Step off to the left of the mount.
    const side = m.heading + Math.PI / 2;
    this.player.position.x = m.position.x + Math.cos(side) * 1.9;
    this.player.position.z = m.position.z + Math.sin(side) * 1.9;
    this.player.position.y = this.terrain.height(this.player.position.x, this.player.position.z) + 0.05;
    this.player.facing = m.heading;
    this.mounted = null;
    m.flightPosed = false;
    this.flight = null;
    this.lastFlightState = null;
    this.explorer.root.visible = true;
    this.hud.toast('Dismounted.');
    this.hud.setParty(this.party.info());
  }

  /** Camera-relative movement direction from WASD (unit vector or zero). */
  private moveDir(): { dirX: number; dirZ: number } {
    let fwd = 0;
    let strafe = 0;
    if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp')) fwd += 1;
    if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown')) fwd -= 1;
    if (this.input.isDown('KeyD') || this.input.isDown('ArrowRight')) strafe += 1;
    if (this.input.isDown('KeyA') || this.input.isDown('ArrowLeft')) strafe -= 1;

    const mag = Math.hypot(fwd, strafe);
    if (mag < 1e-4) return { dirX: 0, dirZ: 0 };
    fwd /= mag;
    strafe /= mag;
    const yaw = this.rig.movementYaw();
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    return {
      dirX: -sin * fwd + cos * strafe,
      dirZ: -cos * fwd - sin * strafe,
    };
  }

  /** Player movement while mounted: ground riding or aerial flight. */
  private updateMounted(dt: number): void {
    const m = this.mounted;
    if (!m) return;

    const { dirX, dirZ } = this.moveDir();

    if (this.flight) {
      // Aerial mount: the FlightController owns movement in all states.
      const snap = this.flight.update(dt, {
        dirX,
        dirZ,
        ascend: this.input.isDown('Space'),
        descend: this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight'),
      });
      m.poseFlight(dt, snap);
      this.player.position.x = snap.x;
      this.player.position.y = snap.y + 1.05;
      this.player.position.z = snap.z;
      this.player.facing = snap.heading;

      // Feedback on meaningful flight-state changes.
      if (snap.state !== this.lastFlightState) {
        const prev = this.lastFlightState;
        this.lastFlightState = snap.state;
        if (snap.state === 'takeoff') {
          this.audio.takeoff();
          this.hud.toast('Takeoff!');
        } else if (snap.state === 'landing') {
          this.hud.toast('Landing…');
        } else if (snap.state === 'grounded' && prev === 'landing') {
          this.audio.landFlight();
          this.hud.toast('Landed safely.');
        }
      }
      return;
    }

    // Ground mount.
    const sprint = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    const speed = m.species.runSpeed * (sprint ? 3.4 : 2.2);
    m.ride(dt, dirX, dirZ, speed);

    // The player sits on the mount; keep the camera target on the creature.
    this.player.position.x = m.position.x;
    this.player.position.y = m.position.y;
    this.player.position.z = m.position.z;
    this.player.facing = m.heading;

    // The mount still collides with environmental gates.
    const resolved = this.resolveGates(m.position.x, m.position.z);
    m.position.x = resolved.x;
    m.position.z = resolved.z;
    this.player.position.x = resolved.x;
    this.player.position.z = resolved.z;
  }

  /** Try to clear the nearest environmental gate with a capable party member. */
  private tryInteract(): void {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const agl = this.player.position.y - this.terrain.height(px, pz);
    if (agl > 8) return;
    for (const gate of this.gateList()) {
      if (gate.solved || gate.distTo(px, pz) > 11) continue;
      const solver = this.party
        .list()
        .find((m) => solveKind(m.species.capabilities, gate.solvableBy) !== null);
      if (!solver) {
        this.hud.toast(`No creature in your party can clear the ${gate.label}.`);
        return;
      }
      const kind = solveKind(solver.species.capabilities, gate.solvableBy)!;
      gate.clear();
      if (kind === 'smash') this.audio.smash();
      else this.audio.cut();
      this.hud.toast(`${solver.species.name} ${describeKind(kind)} through! The way is open.`);
      this.saveGame();
      return;
    }
  }

  /** Build the current save payload. */
  private makeSaveData(): SaveData {
    return {
      version: 1,
      seedText: this.seedText,
      player: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        facing: this.player.facing,
      },
      party: this.party.list().map((m) => ({
        speciesId: m.species.id,
        x: m.position.x,
        z: m.position.z,
      })),
      boulderSmashed: this.boulder.smashed,
      vineCleared: this.vine.cleared,
      playTime: this.elapsed,
      timeOfDay: this.timeOfDay,
      ...this.discovery.serialize(),
      savedAt: new Date().toISOString(),
    };
  }

  private saveGame(): void {
    writeSave(this.makeSaveData());
  }

  private restoreSave(data: SaveData): void {
    this.player.position.x = data.player.x;
    this.player.position.y = data.player.y;
    this.player.position.z = data.player.z;
    this.player.facing = data.player.facing;
    this.elapsed = data.playTime;
    this.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay : 9.5;
    this.discovery = DiscoveryState.restore(data, SPECIES.map((s) => s.id));
    this.refreshJournal();

    data.party.forEach((entry, i) => {
      try {
        const species = speciesById(entry.speciesId);
        const creature = new Creature(
          species,
          entry.x,
          entry.z,
          this.terrain,
          mulberry32(hash2dInt(this.seed, i, 0x5a7e)),
        );
        this.scene.add(creature.model.root);
        this.party.add(creature);
      } catch {
        // Unknown species in an old save: skip it.
      }
    });
    this.hud.setParty(this.party.info());

    if (data.vineCleared) {
      this.vine.clear(true);
    }
    if (data.boulderSmashed) {
      this.boulder.smash(true);
    }
  }

  private readonly onBeforeUnload = (): void => {
    // Don't create a save from a session that never left the title screen.
    if (!this.hud.titleVisible) this.saveGame();
  };

  private readonly onCanvasClick = (): void => {
    this.audio.unlock();
    if (this.hud.titleVisible) this.hud.hideTitle();
    this.input.requestLock();
  };

  private readonly onGlobalKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (e.code === 'KeyH') this.hud.toggleHelp();
  };

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    window.removeEventListener('keydown', this.onGlobalKeyDown);
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    this.input.dispose();
    this.chunks.dispose();
    this.vegetation.dispose();
    this.spawner.dispose();
    this.party.dispose();
    this.boulder.dispose();
    this.vine.dispose();
    this.journal.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    window.removeEventListener('resize', this.onResize);
  }
}
