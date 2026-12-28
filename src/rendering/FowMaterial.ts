import * as THREE from 'three';
import { FOW_DIM_GLSL } from './fowGlsl';

/** Shared uniforms so every fogged material samples the same grid (see `Fow`). */
export interface FowUniforms {
  fowMap: { value: THREE.Texture | null };
  fowEnabled: { value: number };
  mapSize: { value: number };
}

/** Create the shared fog-of-war uniforms (assigned to materials by `applyFow`). */
export function createFowUniforms(): FowUniforms {
  return { fowMap: { value: null }, fowEnabled: { value: 0 }, mapSize: { value: 0 } };
}

/** Materials already patched; the uniforms are shared, so a second call would duplicate the shader. */
const patched = new WeakSet<THREE.Material>();

/**
 * Dim `material` with the fog-of-war grid, matching the terrain shader
 * (`Terrain.ts`, via the shared `FOW_DIM_GLSL`): unexplored black, explored
 * dimmed, currently visible clear. The grid is sampled in world XZ, so the layer
 * dims glued to the relief without a second visibility system. The uniforms are
 * shared, so toggling fog updates every patched material at once.
 *
 * Only the colour is dimmed. Multiplying alpha as well made opaque landscape/site
 * meshes write alpha 0; the post-processed frame then showed them as white slabs
 * (SwiftShader, the backend used for the review captures). A dark RGB over the
 * black unexplored terrain is enough to hide them; transparent field/path overlays
 * keep their alpha and rely on the same RGB dimming.
 */
export function applyFow(material: THREE.Material, u: FowUniforms): void {
  // The uniforms are per match, but some materials outlive it: the vegetation kits and shared GLBs are
  // cached for the session. Rebinding is all a later match needs: the shader reads the current binding.
  material.userData.fow = u;
  // A second patch would declare the varyings twice and break the shader (a group can be decorated
  // again when its kit model arrives).
  if (patched.has(material)) return;
  patched.add(material);
  const previous = material.onBeforeCompile;
  const bound = (): FowUniforms => material.userData.fow as FowUniforms;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    // Live views of the current binding, so a compiled program follows a rebind without recompiling.
    shader.uniforms.fowMap = {
      get value() {
        return bound().fowMap.value;
      },
    };
    shader.uniforms.fowEnabled = {
      get value() {
        return bound().fowEnabled.value;
      },
    };
    shader.uniforms.fowMapSize = {
      get value() {
        return bound().mapSize.value;
      },
    };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFowWorld;')
      .replace(
        '#include <project_vertex>',
        // Each instance is dimmed where it stands, not at its mesh's origin.
        `#include <project_vertex>
  vec4 fowAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    fowAt = instanceMatrix * fowAt;
  #endif
  vFowWorld = (modelMatrix * fowAt).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D fowMap;\nuniform float fowEnabled;\nuniform float fowMapSize;\nvarying vec3 vFowWorld;\n${FOW_DIM_GLSL}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float fow = 1.0;
        if (fowEnabled > 0.5) {
          fow = fowDim(texture2D(fowMap, vFowWorld.xz / fowMapSize).r);
          gl_FragColor.rgb *= fow;
        }`,
      )
      // The haze is added after the dimming: it is dimmed too, or the unexplored land would glow with it.
      .replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace(/\bfogColor\b/, 'fogColor * fow'));
  };
  // A material may bring its own program variant (the colonial tile desaturation); keep it in the key so
  // two fow materials with different shader hooks do not share a compiled program.
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|fow-v4`;
  material.needsUpdate = true;
}

/** Apply the fog grid to every (unique) mesh material under `root`. */
export function applyFowToObject(root: THREE.Object3D, u: FowUniforms): void {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      applyFow(m, u);
    }
  });
}
