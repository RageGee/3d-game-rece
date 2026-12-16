/**
 * The player's explorer character: a stylized low-poly figure assembled from
 * primitives (no external assets), with procedural walk/idle animation.
 */
import * as THREE from 'three';
import type { PlayerController } from './controller';

const SKIN = 0xe8b88a;
const SHIRT = 0x3e6e8e;
const PANTS = 0x4a4238;
const SCARF = 0xc7563e;
const HAIR = 0x3a2c22;
const BOOTS = 0x2e2620;

export class Explorer {
  readonly root = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly body = new THREE.Group();
  private bob = 0;

  constructor() {
    const mat = (color: number, rough = 0.85): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, flatShading: true });

    // Torso.
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.52, 6, 12), mat(SHIRT));
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.body.add(torso);

    // Scarf.
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 16), mat(SCARF));
    scarf.position.y = 1.52;
    scarf.rotation.x = Math.PI / 2;
    this.body.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.05), mat(SCARF));
    tail.position.set(0.18, 1.3, 0.32);
    tail.rotation.x = 0.35;
    this.body.add(tail);

    // Head.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), mat(SKIN));
    head.position.y = 1.86;
    head.castShadow = true;
    this.body.add(head);

    // Hair cap.
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(HAIR));
    hair.position.y = 1.92;
    this.body.add(hair);

    // Eyes.
    const eyeGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const eyeMat = mat(0x20242c, 0.35);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.1, 1.88, 0.235);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    this.body.add(eyeL, eyeR);

    // Pack on the back (creature-trainer satchel).
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), mat(0x8a6b43));
    pack.position.set(0, 1.18, -0.42);
    pack.castShadow = true;
    this.body.add(pack);

    this.root.add(this.body);

    // Limbs (pivot at the shoulder/hip).
    this.leftLeg.add(this.limb(0.13, 0.78, PANTS, BOOTS, -0.39));
    this.rightLeg.add(this.limb(0.13, 0.78, PANTS, BOOTS, 0.39));
    this.leftArm.add(this.limb(0.1, 0.66, SHIRT, SKIN, -0.52, 1.38));
    this.rightArm.add(this.limb(0.1, 0.66, SHIRT, SKIN, 0.52, 1.38));
    this.root.add(this.leftLeg, this.rightLeg, this.leftArm, this.rightArm);
  }

  private limb(
    radius: number,
    length: number,
    color: number,
    endColor: number,
    x: number,
    y = 0.78,
  ): THREE.Group {
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, length * 0.62, 4, 8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }),
    );
    m1.position.y = -length * 0.42;
    m1.castShadow = true;
    const m2 = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: endColor, roughness: 0.85, flatShading: true }),
    );
    m2.position.y = -length * 0.82;
    g.add(m1, m2);
    g.position.set(x, y, 0);
    return g;
  }

  /** Sync visuals with player state; call every frame. */
  update(dt: number, player: PlayerController): void {
    this.root.position.set(player.position.x, player.position.y, player.position.z);

    // Smooth facing.
    const targetRot = player.facing;
    let diff = targetRot - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 12);

    // Walk cycle.
    const swing = Math.sin(player.walkPhase * 2.2) * player.moveBlend;
    const swing2 = Math.cos(player.walkPhase * 2.2) * player.moveBlend;
    this.leftLeg.rotation.x = swing * 0.85;
    this.rightLeg.rotation.x = -swing * 0.85;
    this.leftArm.rotation.x = -swing * 0.75;
    this.rightArm.rotation.x = swing * 0.75;

    // Idle bob & lean.
    this.bob += dt;
    const idle = Math.sin(this.bob * 1.8) * 0.02 * (1 - player.moveBlend);
    this.body.position.y = idle + Math.abs(swing2) * 0.045;
    this.body.rotation.x = player.moveBlend * 0.09;
  }
}
