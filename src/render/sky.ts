/**
 * Atmosphere: gradient sky dome, sun/moon, hemisphere fill, fog and stars.
 * Time-aware: a full day/night cycle drives sky palettes, light colour and
 * intensity, star visibility and the moon disc.
 *
 * The palette and sun-arc maths are pure functions (no THREE) so they are
 * unit-tested headlessly; this class only applies them to the scene.
 */
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Pure maths (tested in tests/sky.test.ts)
// ---------------------------------------------------------------------------

export interface SkyPalette {
  zenith: number;
  horizon: number;
  haze: number;
  fog: number;
  background: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  /** 0 = day … 1 = deep night (drives the star field). */
  starAlpha: number;
  /** 0 = full dark … 1 = full daylight (drives creature/UI accents). */
  dayFactor: number;
}

/** Keyframes across 24 h. Colours are hex, art-directed by hand. */
const KEYS: Array<{ h: number; p: SkyPalette }> = [
  {
    h: 0,
    p: {
      zenith: 0x0b1026, horizon: 0x1c2b47, haze: 0x131c30, fog: 0x16233c,
      background: 0x0d1530,
      sunColor: 0x8fa8d8, sunIntensity: 0.22,
      hemiSky: 0x2a3a5c, hemiGround: 0x141c26, hemiIntensity: 0.32,
      starAlpha: 1, dayFactor: 0,
    },
  },
  {
    h: 5,
    p: {
      zenith: 0x14264c, horizon: 0x4a4468, haze: 0x2c2c44, fog: 0x3a3a58,
      background: 0x223055,
      sunColor: 0x9db0dd, sunIntensity: 0.35,
      hemiSky: 0x40507a, hemiGround: 0x232c33, hemiIntensity: 0.45,
      starAlpha: 0.55, dayFactor: 0.06,
    },
  },
  {
    h: 6.5,
    p: {
      zenith: 0x3a6ab0, horizon: 0xe8a06a, haze: 0xc98a62, fog: 0xd99e78,
      background: 0x7a86b8,
      sunColor: 0xffb070, sunIntensity: 1.1,
      hemiSky: 0x8a9cc8, hemiGround: 0x4a4438, hemiIntensity: 0.7,
      starAlpha: 0.12, dayFactor: 0.35,
    },
  },
  {
    h: 9,
    p: {
      zenith: 0x4a86c4, horizon: 0xcfe3ee, haze: 0x9db8a8, fog: 0xcfe3ee,
      background: 0x87b4d6,
      sunColor: 0xfff2dc, sunIntensity: 1.9,
      hemiSky: 0xbcd8ee, hemiGround: 0x51664a, hemiIntensity: 0.95,
      starAlpha: 0, dayFactor: 1,
    },
  },
  {
    h: 13,
    p: {
      zenith: 0x4782c2, horizon: 0xd6e8f0, haze: 0xa8c0ac, fog: 0xd6e8f0,
      background: 0x8cbadd,
      sunColor: 0xfffaf0, sunIntensity: 2.05,
      hemiSky: 0xc6dcee, hemiGround: 0x586b4e, hemiIntensity: 1,
      starAlpha: 0, dayFactor: 1,
    },
  },
  {
    h: 17.5,
    p: {
      zenith: 0x4b7cbd, horizon: 0xd8d2c0, haze: 0xb0b49c, fog: 0xd8d2c0,
      background: 0x94b2cc,
      sunColor: 0xffe8c0, sunIntensity: 1.7,
      hemiSky: 0xb8cfe2, hemiGround: 0x5c6650, hemiIntensity: 0.9,
      starAlpha: 0, dayFactor: 0.95,
    },
  },
  {
    h: 19,
    p: {
      zenith: 0x35528e, horizon: 0xe8875a, haze: 0xc06e4c, fog: 0xcf8258,
      background: 0x6e74a4,
      sunColor: 0xff9050, sunIntensity: 1.15,
      hemiSky: 0x7c86b4, hemiGround: 0x4c4238, hemiIntensity: 0.62,
      starAlpha: 0.15, dayFactor: 0.32,
    },
  },
  {
    h: 20.5,
    p: {
      zenith: 0x182852, horizon: 0x53456e, haze: 0x322c4c, fog: 0x443c62,
      background: 0x2a3462,
      sunColor: 0x9aa8d4, sunIntensity: 0.4,
      hemiSky: 0x46527e, hemiGround: 0x20262e, hemiIntensity: 0.42,
      starAlpha: 0.7, dayFactor: 0.08,
    },
  },
  {
    h: 24,
    p: {
      zenith: 0x0b1026, horizon: 0x1c2b47, haze: 0x131c30, fog: 0x16233c,
      background: 0x0d1530,
      sunColor: 0x8fa8d8, sunIntensity: 0.22,
      hemiSky: 0x2a3a5c, hemiGround: 0x141c26, hemiIntensity: 0.32,
      starAlpha: 1, dayFactor: 0,
    },
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | bl;
}

/** Sample the sky palette for an hour of the day (0…24, wraps). */
export function skyPalette(hours: number): SkyPalette {
  const h = ((hours % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h);
  const pa = a.p;
  const pb = b.p;
  return {
    zenith: lerpColor(pa.zenith, pb.zenith, t),
    horizon: lerpColor(pa.horizon, pb.horizon, t),
    haze: lerpColor(pa.haze, pb.haze, t),
    fog: lerpColor(pa.fog, pb.fog, t),
    background: lerpColor(pa.background, pb.background, t),
    sunColor: lerpColor(pa.sunColor, pb.sunColor, t),
    sunIntensity: lerp(pa.sunIntensity, pb.sunIntensity, t),
    hemiSky: lerpColor(pa.hemiSky, pb.hemiSky, t),
    hemiGround: lerpColor(pa.hemiGround, pb.hemiGround, t),
    hemiIntensity: lerp(pa.hemiIntensity, pb.hemiIntensity, t),
    starAlpha: lerp(pa.starAlpha, pb.starAlpha, t),
    dayFactor: lerp(pa.dayFactor, pb.dayFactor, t),
  };
}

/**
 * Sun arc direction (unit-ish vector, +Y up). Sunrise at 6h (east +X),
 * noon overhead, sunset at 18h (west −X). Elevation = sin of the arc.
 */
export function sunDirection(hours: number): { x: number; y: number; z: number } {
  const h = ((hours % 24) + 24) % 24;
  const a = ((h - 6) / 24) * Math.PI * 2;
  return {
    x: Math.cos(a),
    y: Math.sin(a),
    z: Math.sin(a * 0.5) * 0.25, // slight seasonal tilt so shadows travel
  };
}

// ---------------------------------------------------------------------------
// Scene-side atmosphere
// ---------------------------------------------------------------------------

const ZENITH = new THREE.Color(0x4a86c4);
const HORIZON = new THREE.Color(0xcfe3ee);
const GROUND_HAZE = new THREE.Color(0x9db8a8);
const LIGHT_RADIUS = 420;

export class Sky {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private readonly dome: THREE.Mesh;
  private readonly sunTarget = new THREE.Object3D();
  private readonly stars: THREE.Points;
  private readonly moon: THREE.Mesh;

  constructor(private readonly scene: THREE.Scene) {
    // Gradient dome (BackSide sphere, shader sky).
    const geo = new THREE.SphereGeometry(2400, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenith: { value: ZENITH.clone() },
        horizon: { value: HORIZON.clone() },
        haze: { value: GROUND_HAZE.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 zenith;
        uniform vec3 horizon;
        uniform vec3 haze;
        void main() {
          float t = clamp(vDir.y, -1.0, 1.0);
          vec3 col = mix(horizon, zenith, smoothstep(0.02, 0.55, t));
          col = mix(haze, col, smoothstep(-0.12, 0.06, t));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.frustumCulled = false;
    this.scene.add(this.dome);

    // Star field: deterministic points on the upper dome (seeded LCG).
    const starCount = 700;
    const positions = new Float32Array(starCount * 3);
    let seed = 1234567;
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < starCount; i++) {
      const u = rnd();
      const v = rnd() * 0.85 + 0.05; // keep above the horizon-ish
      const theta = u * Math.PI * 2;
      const phi = Math.acos(1 - v);
      const r = 2300;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdfe8ff,
      size: 2.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    // Moon disc (basic material, follows the opposite arc).
    this.moon = new THREE.Mesh(
      new THREE.CircleGeometry(30, 24),
      new THREE.MeshBasicMaterial({ color: 0xe8ecf8, fog: false, transparent: true, opacity: 0.9 }),
    );
    this.moon.frustumCulled = false;
    this.scene.add(this.moon);

    // Lights.
    this.hemi = new THREE.HemisphereLight(0xbcd8ee, 0x51664a, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff2dc, 1.9);
    this.sun.position.set(-220, 320, 180);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 900;
    const s = 95;
    this.sun.shadow.camera.left = -s;
    this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s;
    this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun);
    this.scene.add(this.sunTarget);
    this.sun.target = this.sunTarget;

    // Fog matched to the horizon colour.
    this.scene.fog = new THREE.FogExp2(HORIZON.getHex(), 0.0016);
    this.scene.background = new THREE.Color(0x87b4d6);
  }

  /**
   * Apply the day/night state for `hours` (0…24). Cheap: uniform/light sets
   * only, safe to call every frame.
   */
  setTimeOfDay(hours: number): void {
    const p = skyPalette(hours);
    const mat = this.dome.material as THREE.ShaderMaterial;
    (mat.uniforms.zenith.value as THREE.Color).setHex(p.zenith);
    (mat.uniforms.horizon.value as THREE.Color).setHex(p.horizon);
    (mat.uniforms.haze.value as THREE.Color).setHex(p.haze);

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(p.fog);
    (this.scene.background as THREE.Color).setHex(p.background);

    this.sun.color.setHex(p.sunColor);
    this.sun.intensity = p.sunIntensity;
    this.hemi.color.setHex(p.hemiSky);
    this.hemi.groundColor.setHex(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity;

    (this.stars.material as THREE.PointsMaterial).opacity = p.starAlpha;
    this.stars.visible = p.starAlpha > 0.02;
    (this.moon.material as THREE.MeshBasicMaterial).opacity = Math.min(1, p.starAlpha * 1.4);
    this.moon.visible = p.starAlpha > 0.02;
  }

  /** Keep the sky, sun, stars and moon centred on the player. */
  follow(px: number, py: number, pz: number, hours = 12): void {
    this.dome.position.set(px, py, pz);
    this.stars.position.set(px, py, pz);
    this.sunTarget.position.set(px, py, pz);
    this.sunTarget.updateMatrixWorld();

    // One shadow-casting key light: the sun while it is up, the moon at night.
    const dir = sunDirection(hours);
    const up = dir.y > 0;
    const d = up ? dir : { x: -dir.x, y: -dir.y, z: -dir.z };
    this.sun.position.set(px + d.x * LIGHT_RADIUS, py + d.y * LIGHT_RADIUS, pz + d.z * LIGHT_RADIUS);

    // Moon sits opposite the sun on the dome.
    const m = sunDirection(hours + 12);
    this.moon.position.set(px + m.x * 1500, py + m.y * 1500, pz + m.z * 1500);
    this.moon.lookAt(px, py, pz);
  }
}
