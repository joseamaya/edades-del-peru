import * as THREE from 'three';

/** Streaks at full strength; a light shower draws a share of them. */
const STREAKS = 1400;
/** Half the side of the square the rain falls in, and its height, around the camera's target (metres). */
const REACH = 70;
const HEIGHT = 46;

/**
 * Torrential rain around the camera (an El Niño-type episode): one draw call of slanted streaks that wrap
 * inside a box following the view. Presentation only: it never touches the simulation.
 */
export class Rain {
  private readonly lines: THREE.LineSegments;
  private readonly material: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    const seeds = new Float32Array(STREAKS * 6);
    const ends = new Float32Array(STREAKS * 2);
    // A fixed scatter, not Math.random: captures of the same moment look the same.
    const scatter = (i: number, k: number): number => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = 0; i < STREAKS; i++) {
      const seed = [scatter(i, 1), scatter(i, 2), scatter(i, 3)];
      seeds.set([...seed, ...seed], i * 6);
      ends.set([0, 1], i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    geometry.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        level: { value: 0 },
        center: { value: new THREE.Vector3() },
      },
      vertexShader: /* glsl */ `
        attribute float aEnd;
        uniform float time;
        uniform vec3 center;
        varying float vEnd;
        void main() {
          vEnd = aEnd;
          vec2 side = vec2(${REACH.toFixed(1)} * 2.0);
          // Wrap on the world, not on the camera: panning must not drag the shower along.
          vec2 xz = mod(position.xy * side - center.xz, side) - side * 0.5 + center.xz;
          float fall = fract(position.z - time * (1.1 + position.x * 0.4));
          vec3 p = vec3(xz.x, center.y + fall * ${HEIGHT.toFixed(1)}, xz.y);
          p += vec3(0.35, 2.4, 0.1) * aEnd;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float level;
        varying float vEnd;
        void main() {
          gl_FragColor = vec4(0.78, 0.83, 0.86, level * (0.12 + 0.3 * vEnd));
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.lines = new THREE.LineSegments(geometry, this.material);
    this.lines.name = 'rain';
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.lines);
  }

  update(level: number, x: number, y: number, z: number, time: number): void {
    this.lines.visible = level > 0.02;
    if (!this.lines.visible) return;
    this.lines.geometry.setDrawRange(0, Math.ceil(STREAKS * level) * 2);
    this.material.uniforms.level!.value = level;
    this.material.uniforms.time!.value = time;
    (this.material.uniforms.center!.value as THREE.Vector3).set(x, y, z);
  }

  dispose(): void {
    this.lines.removeFromParent();
    this.lines.geometry.dispose();
    this.material.dispose();
  }
}
