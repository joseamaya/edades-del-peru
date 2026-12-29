import * as THREE from 'three';

/** Sheets of vapour, one over another, and half the side of each around the camera's target (metres). */
const SHEETS = 3;
const REACH = 130;

/**
 * Ground fog of the coast (the camanchaca): sheets of drifting vapour over the ground around the camera, one draw
 * call. The pattern is fixed to the world and moves with the wind, not with the view. Presentation only.
 */
export class Mist {
  readonly mesh: THREE.InstancedMesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly place = new THREE.Matrix4();
  private height: number | null = null;

  constructor(scene: THREE.Scene) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { level: { value: 0 }, time: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 at;
        varying vec3 world;
        void main() {
          at = uv * 2.0 - 1.0;
          vec4 p = instanceMatrix * vec4(position, 1.0);
          world = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float level;
        uniform float time;
        varying vec2 at;
        varying vec3 world;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
        }
        void main() {
          vec2 p = (world.xz + vec2(time * 1.1, time * 0.4)) / 46.0 + world.y * 0.37;
          float cloud = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 - 3.0) * 0.15;
          float edge = 1.0 - smoothstep(0.45, 1.0, length(at));
          // Close to the eye a sheet would read as a pane of glass.
          float near = smoothstep(4.0, 30.0, distance(cameraPosition, world));
          // The player looks down on the field: from there it is only a breath over the ground, and thick at eye level.
          float along = mix(1.0, 0.07, smoothstep(0.1, 0.5, abs(normalize(cameraPosition - world).y)));
          gl_FragColor = vec4(0.84, 0.85, 0.84, level * edge * near * along * (0.03 + 0.3 * smoothstep(0.34, 0.78, cloud)));
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Vapour has no edge where it meets a slope.
      depthTest: false,
    });
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(REACH * 2, REACH * 2).rotateX(-Math.PI / 2),
      this.material,
      SHEETS,
    );
    this.mesh.name = 'mist';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  update(level: number, x: number, z: number, time: number, ground: (x: number, z: number) => number): void {
    this.mesh.visible = level > 0.02;
    if (!this.mesh.visible) return;
    this.material.uniforms.level!.value = level;
    this.material.uniforms.time!.value = time;
    // The sheets rise and sink with the ground under the view, without jumping at the brow of a wall.
    const floor = ground(x, z);
    this.height = this.height === null ? floor : this.height + (floor - this.height) * 0.03;
    for (let i = 0; i < SHEETS; i++) {
      this.place.makeTranslation(x, this.height + 1.5 + i * 2.6, z);
      this.mesh.setMatrixAt(i, this.place);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.material.dispose();
  }
}
