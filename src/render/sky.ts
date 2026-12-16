/**
 * Atmosphere: gradient sky dome, sun/moon light, hemisphere fill, and fog.
 * Follows the player so the world feels endless. Day/night arrives later.
 */
import * as THREE from 'three';

const ZENITH = new THREE.Color(0x4a86c4);
const HORIZON = new THREE.Color(0xcfe3ee);
const GROUND_HAZE = new THREE.Color(0x9db8a8);

export class Sky {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  private readonly dome: THREE.Mesh;
  private readonly sunTarget = new THREE.Object3D();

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

  /** Keep the sky, sun and fog centred on the player. */
  follow(px: number, py: number, pz: number): void {
    this.dome.position.set(px, py, pz);
    this.sun.position.set(px - 220, py + 320, pz + 180);
    this.sunTarget.position.set(px, py, pz);
    this.sunTarget.updateMatrixWorld();
  }
}
