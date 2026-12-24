import type * as THREE from 'three';
import type { Building } from '../entities/Building';

/** Seconds a field takes to wither without water, and to come back once it is watered. */
const WITHER = 80;
const RECOVER = 18;
interface Field {
  view: unknown;
  /** Shared by the materials of the field's model. */
  parched: { value: number };
}

/** Turn what is green in a material to straw as `parched` grows; the earth only pales. */
function witherable(material: THREE.Material, parched: { value: number }): void {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uParched = parched;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uParched;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float green = smoothstep(0.0, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
          vec3 straw = vec3(0.47, 0.32, 0.13) * (0.5 + 2.2 * diffuseColor.g);
          vec3 pale = mix(diffuseColor.rgb, vec3(0.42, 0.31, 0.2), 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(pale, straw, green), uParched);
        }`,
      );
  };
  material.customProgramCacheKey = () => `${key()}|wither`;
  material.needsUpdate = true;
}

/**
 * Fields left without water turn to straw before the player's eyes and green up again when it comes back. Only
 * the look: what a dry field yields is the simulation's.
 */
export class FieldWither {
  private readonly fields = new Map<number, Field>();

  /** `dryness` is what each field tends to: 0 watered .. 1 parched. */
  update(dt: number, farms: Iterable<Building>, dryness: (farm: Building) => number): void {
    const standing = new Set<number>();
    for (const farm of farms) {
      if (!farm.isFarm || farm.dead || !farm.constructionComplete || !farm.view) continue;
      standing.add(farm.id);
      const target = dryness(farm);
      let field = this.fields.get(farm.id);
      if (!field) this.fields.set(farm.id, (field = { view: null, parched: { value: target } }));
      const { parched } = field;
      const step = dt / (target > parched.value ? WITHER : RECOVER);
      parched.value += Math.max(-step, Math.min(step, target - parched.value));
      // A field that never lacked water keeps its plain material.
      if (parched.value > 0 && field.view !== farm.view) this.adopt(field, farm);
    }
    for (const id of this.fields.keys()) if (!standing.has(id)) this.fields.delete(id);
  }

  /** How parched a field looks (0..1). */
  parchedAt(id: number): number {
    return this.fields.get(id)?.parched.value ?? 0;
  }

  /** A rebuilt model brings its own materials. */
  private adopt(field: Field, farm: Building): void {
    field.view = farm.view;
    farm.view!.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
        if (m) witherable(m, field.parched);
    });
  }
}
