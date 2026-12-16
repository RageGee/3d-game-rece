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
import { seedFromString } from './rng';
import { CreatureSpawner } from '../creatures/spawner';
import { Party } from '../creatures/party';
import type { Creature } from '../creatures/creature';

export interface GameOptions {
  seedText?: string;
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
  private befriendProgress = 0;
  private befriendTarget: Creature | null = null;
  private readonly clock = new THREE.Clock();
  private elapsed = 0;
  private disposed = false;

  constructor(container: HTMLElement, options: GameOptions = {}) {
    const seedText = options.seedText ?? 'whispering-vale';
    const seed = seedFromString(seedText);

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
    this.player = new PlayerController(this.terrain);
    this.rig = new CameraRig(this.camera, this.terrain, this.player);
    this.explorer = new Explorer();
    this.scene.add(this.explorer.root);
    this.sky = new Sky(this.scene);
    this.water = new Water(this.scene);
    this.hud = new Hud(container);
    this.spawner = new CreatureSpawner(this.scene, this.terrain, seed);
    this.hud.setParty([]);

    // Start the camera behind the player.
    this.rig.yaw = Math.PI * 1.15;
    this.chunks.warmUp(this.player.position.x, this.player.position.z);
    this.vegetation.warmUp(this.player.position.x, this.player.position.z);

    // Input UX: click to (re)acquire pointer lock.
    const canvas = this.renderer.domElement;
    canvas.addEventListener('click', () => {
      if (this.hud.titleVisible) this.hud.hideTitle();
      this.input.requestLock();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyH') this.hud.toggleHelp();
    });
    window.addEventListener('resize', this.onResize);
  }

  start(): void {
    this.clock.start();
    this.renderer.setAnimationLoop(this.tick);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Systems.
    this.player.update(dt, this.input, this.rig.movementYaw());
    this.rig.update(dt, this.input);
    this.explorer.update(dt, this.player);
    this.chunks.update(this.player.position.x, this.player.position.z);
    this.vegetation.update(this.player.position.x, this.player.position.z);

    // Creatures & party.
    const px = this.player.position.x;
    const pz = this.player.position.z;
    this.spawner.update(dt, px, pz, { x: px, z: pz });
    this.party.update(dt, px, pz, this.player.facing, null);
    this.updateInteraction(dt);
    this.updatePartySelection();
    this.water.update(dt, this.player.position.x, this.player.position.z);
    this.sky.follow(this.player.position.x, this.player.position.y, this.player.position.z);

    // HUD: a slow day clock (0..24h) for atmosphere; full cycle comes in Phase 2.
    const timeOfDay = (9.5 + this.elapsed / 120) % 24;
    const biome = this.terrain.biomeAt(this.player.position.x, this.player.position.z);
    this.hud.update(dt, {
      x: this.player.position.x,
      y: this.player.position.y,
      z: this.player.position.z,
      biome: biome.name,
      chunks: this.chunks.chunkCount,
      timeOfDay,
    });

    this.renderer.render(this.scene, this.camera);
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

  /** Hold-E befriending with a progress bar. */
  private updateInteraction(dt: number): void {
    const target = this.nearestWild(3.4);
    if (!target) {
      this.befriendProgress = 0;
      this.befriendTarget = null;
      this.hud.hidePrompt();
      return;
    }

    if (target !== this.befriendTarget) {
      this.befriendTarget = target;
      this.befriendProgress = 0;
    }

    const holding = this.input.isDown('KeyE');
    if (holding) {
      this.befriendProgress = Math.min(1, this.befriendProgress + dt / 1.1);
      if (this.befriendProgress >= 1) {
        this.befriendProgress = 0;
        if (this.party.full) {
          this.hud.toast('Party is full — four companions max.');
        } else {
          this.spawner.remove(target);
          this.party.add(target);
          this.hud.toast(`${target.species.name} joined your party!`);
          this.hud.setParty(this.party.info());
        }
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
  }

  /** Keys 1-4 select the active party member. */
  private updatePartySelection(): void {
    for (let i = 0; i < 4; i++) {
      if (this.input.isDown(`Digit${i + 1}`)) {
        if (i < this.party.size) {
          this.party.select(i);
          this.hud.setParty(this.party.info());
        }
      }
    }
  }

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.input.dispose();
    this.chunks.dispose();
    this.vegetation.dispose();
    this.spawner.dispose();
    this.party.dispose();
    this.renderer.dispose();
    window.removeEventListener('resize', this.onResize);
  }
}
