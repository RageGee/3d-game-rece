/**
 * Procedural creature models: each archetype is assembled from primitives at
 * runtime (no external assets), with distinct silhouettes and lightweight
 * procedural animation. Colour comes from the species definition.
 */
import * as THREE from 'three';
import type { SpeciesDef } from './species';

export interface AnimState {
  /** Accumulated movement phase (walk cycle). */
  phase: number;
  /** 0..1 movement blend. */
  speed: number;
  /** 0..1 alertness (fleeing/curious). */
  alert: number;
}

export interface CreatureModel {
  root: THREE.Group;
  update(dt: number, anim: AnimState): void;
}

/**
 * Deterministic blink envelope: returns an eye-scale factor (≈1 open,
 * ≈0.12 during a blink). Pure — tested in tests/models.test.ts.
 */
export function eyeBlink(phase: number): number {
  const w = ((phase * 0.37) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return w > Math.PI * 2 - 0.22 ? 0.12 : 1;
}

function mat(color: number, flat = true): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, flatShading: flat });
}

function addEye(parent: THREE.Group, x: number, y: number, z: number, r = 0.08): THREE.Group {
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(x, y, z);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), mat(0x1c2129, true));
  eyeGroup.add(eye);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.38, 6, 6), mat(0xf2f6fa, true));
  glint.position.set(r * 0.3, r * 0.35, r * 0.72);
  eyeGroup.add(glint);
  parent.add(eyeGroup);
  return eyeGroup;
}

/** Mossling: round mossy critter with ears, a head-leaf and stubby feet. */
function buildMossling(sp: SpeciesDef): CreatureModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 11), mat(sp.colorPrimary));
  torso.scale.set(1, 0.88, 1.06);
  torso.position.y = 0.62;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), mat(sp.colorSecondary));
  belly.position.set(0, 0.42, 0.32);
  body.add(belly);

  // Ears.
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 6), mat(sp.colorPrimary));
    ear.position.set(side * 0.34, 1.28, -0.04);
    ear.rotation.z = side * -0.5;
    ear.castShadow = true;
    body.add(ear);
  }

  // Head leaf.
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 5), mat(sp.colorSecondary));
  stem.position.set(0, 1.32, 0.06);
  body.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(sp.colorAccent));
  leaf.scale.set(1.4, 0.45, 0.8);
  leaf.position.set(0.12, 1.5, 0.06);
  leaf.rotation.z = -0.5;
  body.add(leaf);

  const eyes = [addEye(body, -0.2, 0.82, 0.55), addEye(body, 0.2, 0.82, 0.55)];

  // Feet.
  for (const side of [-1, 1]) {
    for (const fz of [-0.22, 0.3]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), mat(sp.colorSecondary));
      foot.position.set(side * 0.3, 0.12, fz);
      body.add(foot);
    }
  }

  return {
    root,
    update(dt, anim) {
      void dt;
      const bounce = Math.sin(anim.phase * 3.1) * anim.speed;
      const breathe = Math.sin(anim.phase * 0.9) * 0.02 * (1 - anim.speed);
      body.position.y = Math.abs(bounce) * 0.22 + breathe;
      const squash = 1 + Math.sin(anim.phase * 3.1 + Math.PI / 2) * 0.08 * anim.speed;
      body.scale.set(1 / squash, squash * (1 + breathe), 1 / squash);
      body.rotation.z = Math.sin(anim.phase * 1.5) * 0.07 * anim.speed;
      // Leaf wiggle: faster when alert.
      leaf.rotation.z = -0.5 + Math.sin(anim.phase * (2 + anim.alert * 6)) * (0.12 + anim.alert * 0.25);
      const blink = eyeBlink(anim.phase);
      for (const e of eyes) e.scale.y = blink;
    },
  };
}

/** Gustwing: sleek gliding bird with long wings and a beak. */
function buildGustwing(sp: SpeciesDef): CreatureModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 9), mat(sp.colorPrimary));
  torso.scale.set(1, 0.82, 1.5);
  torso.position.y = 1.15;
  torso.castShadow = true;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mat(sp.colorSecondary));
  chest.position.set(0, 1.02, 0.42);
  body.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(sp.colorPrimary));
  head.position.set(0, 1.62, 0.72);
  head.castShadow = true;
  body.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), mat(sp.colorAccent));
  beak.position.set(0, 1.58, 1.05);
  beak.rotation.x = Math.PI / 2;
  body.add(beak);

  const eyes = [addEye(body, -0.17, 1.7, 0.86, 0.07), addEye(body, 0.17, 1.7, 0.86, 0.07)];

  // Tail feathers.
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 6), mat(sp.colorSecondary));
  tail.position.set(0, 1.18, -0.95);
  tail.rotation.x = -Math.PI / 2.25;
  body.add(tail);

  // Wings (pivot at the shoulder).
  const wings: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    const shape = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.72), mat(sp.colorPrimary));
    shape.position.x = side * 0.95;
    shape.castShadow = true;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.5), mat(sp.colorSecondary));
    tip.position.set(side * 1.95, 0, -0.12);
    wing.add(shape, tip);
    wing.position.set(side * 0.38, 1.42, 0.05);
    body.add(wing);
    wings.push(wing);
  }

  // Legs (dangle).
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.55, 5), mat(sp.colorAccent));
    leg.position.set(side * 0.18, 0.62, 0.18);
    body.add(leg);
  }

  return {
    root,
    update(dt, anim) {
      void dt;
      const flap = Math.sin(anim.phase * 4.2) * (0.35 + anim.speed * 0.45);
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
      const breathe = Math.sin(anim.phase * 0.85) * 0.015 * (1 - anim.speed);
      body.position.y =
        Math.sin(anim.phase * 2.1) * (0.12 + anim.alert * 0.1) + anim.speed * 0.25 + breathe;
      body.rotation.x = -0.06 - anim.speed * 0.12 - anim.alert * 0.08;
      body.rotation.y = Math.sin(anim.phase * 1.05) * 0.06;
      const blink = eyeBlink(anim.phase);
      for (const e of eyes) e.scale.y = blink;
    },
  };
}

/** Stoneling: sturdy quadruped with back plates and a heavy gait. */
function buildStoneling(sp: SpeciesDef): CreatureModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 1.15, 6, 10), mat(sp.colorPrimary));
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 1.05;
  torso.castShadow = true;
  body.add(torso);

  // Back plates.
  for (let i = 0; i < 3; i++) {
    const plate = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.52, 5), mat(sp.colorAccent));
    plate.position.set(0, 1.62 + i * 0.05, -0.35 + i * 0.42);
    plate.rotation.x = -0.25 + i * 0.12;
    plate.castShadow = true;
    body.add(plate);
  }

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.58, 0.62), mat(sp.colorSecondary));
  head.position.set(0, 1.12, 1.12);
  head.castShadow = true;
  body.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.34), mat(sp.colorPrimary));
  snout.position.set(0, 0.98, 1.52);
  body.add(snout);

  const eyes = [addEye(body, -0.22, 1.24, 1.44, 0.075), addEye(body, 0.22, 1.24, 1.44, 0.075)];

  // Tail.
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.85), mat(sp.colorSecondary));
  tail.position.set(0, 1.12, -1.32);
  tail.rotation.x = 0.25;
  body.add(tail);

  // Four legs with hip pivots.
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-0.62, 0.62]) {
      const leg = new THREE.Group();
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.5, 4, 8), mat(sp.colorSecondary));
      upper.position.y = -0.38;
      upper.castShadow = true;
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mat(sp.colorAccent));
      foot.position.y = -0.82;
      foot.scale.set(1, 0.6, 1.15);
      leg.add(upper, foot);
      leg.position.set(sx * 0.52, 1.02, sz);
      body.add(leg);
      legs.push(leg);
    }
  }

  return {
    root,
    update(dt, anim) {
      void dt;
      const gait = anim.phase * 2.35;
      legs[0].rotation.x = Math.sin(gait) * 0.55 * anim.speed;
      legs[3].rotation.x = Math.sin(gait) * 0.55 * anim.speed;
      legs[1].rotation.x = Math.sin(gait + Math.PI) * 0.55 * anim.speed;
      legs[2].rotation.x = Math.sin(gait + Math.PI) * 0.55 * anim.speed;
      const breathe = Math.sin(anim.phase * 0.75) * 0.012 * (1 - anim.speed);
      body.position.y = Math.abs(Math.sin(gait)) * 0.07 * anim.speed + breathe;
      body.rotation.z = Math.sin(gait) * 0.03 * anim.speed;
      body.rotation.x = anim.speed * 0.05 + anim.alert * 0.06;
      const blink = eyeBlink(anim.phase);
      for (const e of eyes) e.scale.y = blink;
    },
  };
}

/** Brookskip: big-eyed river hopper with folded hind legs. */
function buildBrookskip(sp: SpeciesDef): CreatureModel {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 9), mat(sp.colorPrimary));
  torso.scale.set(1, 0.8, 1.15);
  torso.position.y = 0.52;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 9), mat(sp.colorPrimary));
  head.position.set(0, 0.92, 0.42);
  head.scale.set(1.15, 0.9, 1);
  head.castShadow = true;
  body.add(head);

  // Big eyes on top.
  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.19, 9, 7), mat(sp.colorSecondary));
    bump.position.set(side * 0.26, 1.28, 0.28);
    body.add(bump);
    eyes.push(addEye(body, side * 0.29, 1.32, 0.44, 0.11));
  }

  // Smile.
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 10, Math.PI), mat(sp.colorSecondary));
  mouth.position.set(0, 0.82, 0.82);
  mouth.rotation.x = -0.15;
  body.add(mouth);

  // Hind legs (folded).
  const hind: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 8), mat(sp.colorSecondary));
    thigh.rotation.z = side * 1.15;
    thigh.position.set(side * 0.3, 0.22, -0.18);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 4, 8), mat(sp.colorSecondary));
    shin.rotation.z = side * -0.9;
    shin.position.set(side * 0.62, 0.16, -0.32);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), mat(sp.colorAccent));
    foot.position.set(side * 0.74, 0.08, -0.1);
    foot.scale.set(1, 0.5, 1.6);
    leg.add(thigh, shin, foot);
    body.add(leg);
    hind.push(leg);
  }

  // Front feet.
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 6), mat(sp.colorAccent));
    foot.position.set(side * 0.3, 0.1, 0.52);
    foot.scale.set(1, 0.55, 1.4);
    body.add(foot);
  }

  return {
    root,
    update(dt, anim) {
      void dt;
      const hop = Math.abs(Math.sin(anim.phase * 3.4)) * anim.speed;
      const breathe = Math.sin(anim.phase * 1.1) * 0.02 * (1 - anim.speed);
      body.position.y = hop * 0.42 + breathe;
      const squash = 1 - hop * 0.16;
      body.scale.set(1 + hop * 0.1, squash * (1 + breathe), 1 + hop * 0.1);
      hind[0].rotation.x = -hop * 0.9;
      hind[1].rotation.x = -hop * 0.9;
      body.rotation.x = anim.speed * 0.14 + anim.alert * -0.07;
      const blink = eyeBlink(anim.phase);
      for (const e of eyes) e.scale.y = blink;
    },
  };
}

export function buildCreatureModel(sp: SpeciesDef): CreatureModel {
  let model: CreatureModel;
  switch (sp.archetype) {
    case 'mossling':
      model = buildMossling(sp);
      break;
    case 'gustwing':
      model = buildGustwing(sp);
      break;
    case 'stoneling':
      model = buildStoneling(sp);
      break;
    case 'brookskip':
      model = buildBrookskip(sp);
      break;
  }
  model.root.scale.setScalar(sp.size);
  return model;
}
