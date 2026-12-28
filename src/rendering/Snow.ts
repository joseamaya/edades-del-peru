import * as THREE from 'three';

/** Flakes at full strength. */
const FLAKES = 1600;
/** Half the side of the square the snow falls in, and its height, around the camera's target (metres). */
const REACH = 60;
const HEIGHT = 34;

/**
 * A quiet snowfall around the camera: one draw call of drifting flakes that wrap inside a box following the view, as
 * `Rain` does. Presentation only: it never touches the simulation.
 */
export class Snow {
  private readonly points: THREE.Points;
  private readonly material: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    // A fixed scatter, not Math.random: captures of the same moment look the same.
    const scatter = (i: number, k: number): number => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const seeds = new Float32Array(FLAKES * 3);
    for (let i = 0; i < FLAKES; i++) seeds.set([scatter(i, 1), scatter(i, 2), scatter(i, 3)], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        level: { value: 0 },
        center: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `
        uniform float time;
        uniform vec3 center;
        void main() {
          vec2 side = vec2(${REACH.toFixed(1)} * 2.0);
          float sway = time * (0.5 + position.x * 0.4) + position.y * 40.0;
          vec2 drift = vec2(sin(sway) * 1.2 + time * 0.9, cos(sway * 0.8) * 1.2);
          // Wrap on the world, not on the camera: panning must not drag the snow along.
          vec2 xz = mod(position.xy * side + drift - center.xz, side) - side * 0.5 + center.xz;
          float fall = fract(position.z - time * (0.05 + position.x * 0.03));
          vec4 mv = viewMatrix * vec4(xz.x, center.y + fall * ${HEIGHT.toFixed(1)}, xz.y, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((90.0 + 70.0 * position.y) / -mv.z, 1.5, 6.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float level;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(0.93, 0.95, 0.98, level * 0.8 * (1.0 - smoothstep(0.25, 0.5, d)));
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'snow';
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }

  update(level: number, x: number, y: number, z: number, time: number): void {
    this.points.visible = level > 0.02;
    if (!this.points.visible) return;
    this.points.geometry.setDrawRange(0, Math.ceil(FLAKES * level));
    this.material.uniforms.level!.value = level;
    this.material.uniforms.time!.value = time;
    (this.material.uniforms.center!.value as THREE.Vector3).set(x, y, z);
  }

  dispose(): void {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
