import * as THREE from 'three';
import type { AuthoredRock, AuthoredRockKind } from '../model/defs/authoredTerrain';
import { applyFow, type FowUniforms } from './FowMaterial';
import { getGroundPBR } from './Biomes';

/**
 * Rocks read from the authored relief (outcrops on the crests and steep faces, boulders on the hills,
 * stones at their foot and down the gullies), drawn as a few instanced meshes. Visual only: no entities,
 * no obstacles. A building or a road painted on the ground hides the rocks under it (`hideWithin`).
 */

interface KindStyle {
  /** Icosahedron subdivision: the big outcrops need more facets than a stone. */
  detail: number;
  /** Shape variants (one instanced mesh each). */
  variants: number;
  /** Scale of the unit shape (x, y, z) per metre of rock size. */
  shape: readonly [number, number, number];
  /** Share of the height sunk into the ground. */
  sink: number;
  /** Horizontal strata (0 none .. 1 stepped), for the layered outcrops. */
  strata: number;
  /** Noise amplitude of the surface. */
  rough: number;
  /** How far the rock leans with the slope (0 upright, 1 on the ground's normal). */
  lean: number;
  castShadow: boolean;
}

const STYLES: Record<AuthoredRockKind, KindStyle> = {
  outcrop: {
    detail: 2,
    variants: 3,
    shape: [1, 0.42, 0.7],
    sink: 0.3,
    strata: 0.7,
    rough: 0.26,
    lean: 0.7,
    castShadow: true,
  },
  boulder: {
    detail: 1,
    variants: 3,
    shape: [1, 0.72, 0.88],
    sink: 0.25,
    strata: 0.2,
    rough: 0.2,
    lean: 0.4,
    castShadow: true,
  },
  stone: {
    detail: 0,
    variants: 2,
    shape: [1, 0.55, 0.85],
    sink: 0.2,
    strata: 0,
    rough: 0.16,
    lean: 0.8,
    castShadow: false,
  },
};

/** World texture scale of the rock albedo (one tile per ~3 m). */
const ROCK_UV_SCALE = 0.32;
/**
 * The photo is a red sandstone and the hills a grey-brown granite: the shader keeps a third of the photo's
 * saturation (its strata and grain stay) and the instances add this warm grey.
 */
const ROCK_SATURATION = 0.3;
const ROCK_TINT = [1.12, 1.04, 0.92] as const;

function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** A lumpy unit rock: a displaced icosahedron, flat-shaded, its base flattened to sit on the ground. */
function rockGeometry(style: KindStyle, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.5, style.detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // Three random waves give a lumpy surface that is the same for a vertex shared by several faces.
  const waves = [0, 1, 2, 3].map((i) => {
    const d = new THREE.Vector3(hash(seed + i * 3.1) - 0.5, hash(seed + i * 5.7) - 0.5, hash(seed + i * 7.3) - 0.5);
    return { dir: d.normalize(), freq: 3 + hash(seed + i * 11.9) * 5, phase: hash(seed + i * 13.3) * 6.28 };
  });
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let bump = 0;
    for (const w of waves) bump += Math.sin(v.dot(w.dir) * w.freq + w.phase);
    v.multiplyScalar(1 + (bump / waves.length) * style.rough * 2);
    if (style.strata > 0) {
      const steps = 4;
      const stepped = Math.round((v.y + 0.5) * steps) / steps - 0.5;
      v.y += (stepped - v.y) * style.strata;
    }
    v.y = Math.max(v.y, -0.2);
    pos.setXYZ(i, v.x * style.shape[0], v.y * style.shape[1], v.z * style.shape[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

/** World-space triplanar albedo (the icosahedron's own UVs stretch at the poles) and its AO in alpha. */
function patchTriplanar(material: THREE.MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rockUvScale = { value: ROCK_UV_SCALE };
    shader.uniforms.rockSaturation = { value: ROCK_SATURATION };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockPos;\nvarying vec3 vRockNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        mat4 rockModel = modelMatrix;
        #ifdef USE_INSTANCING
          rockModel = modelMatrix * instanceMatrix;
        #endif
        vRockPos = (rockModel * vec4(transformed, 1.0)).xyz;
        vRockNormal = normalize(mat3(rockModel) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float rockUvScale;\nuniform float rockSaturation;\nvarying vec3 vRockPos;\nvarying vec3 vRockNormal;',
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 rockW = pow(abs(normalize(vRockNormal)), vec3(4.0));
          rockW /= max(1e-4, rockW.x + rockW.y + rockW.z);
          vec4 rockTex =
            texture2D(map, vRockPos.zy * rockUvScale) * rockW.x +
            texture2D(map, vRockPos.xz * rockUvScale + 0.37) * rockW.y +
            texture2D(map, vRockPos.xy * rockUvScale + 0.71) * rockW.z;
          vec3 rockRgb = mix(vec3(dot(rockTex.rgb, vec3(0.2126, 0.7152, 0.0722))), rockTex.rgb, rockSaturation);
          diffuseColor.rgb *= rockRgb * 1.6 * mix(1.0, rockTex.a, 0.6);
        #endif`,
      );
  };
  material.customProgramCacheKey = () => 'terrain-rocks-triplanar';
}

interface RockSlot {
  mesh: THREE.InstancedMesh;
  index: number;
  x: number;
  z: number;
  size: number;
  hidden: boolean;
}

export class TerrainRocks {
  readonly group = new THREE.Group();
  readonly count: number;
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly stoneMeshes: THREE.InstancedMesh[] = [];
  private readonly slots: RockSlot[] = [];
  private readonly material: THREE.MeshStandardMaterial;
  private readonly hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(
    rocks: readonly AuthoredRock[],
    getHeight: (x: number, z: number) => number,
    fow: FowUniforms,
    textureSlot = 'layered_rock',
    tint: readonly [number, number, number] = ROCK_TINT,
  ) {
    this.group.name = 'terrain-rocks';
    this.count = rocks.length;
    const pbr = getGroundPBR(textureSlot);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr?.albedo ?? null,
      roughness: 0.93,
      metalness: 0,
      flatShading: true,
    });
    patchTriplanar(this.material);
    applyFow(this.material, fow);

    const byMesh = new Map<string, AuthoredRock[]>();
    rocks.forEach((rock, i) => {
      const style = STYLES[rock.kind];
      const key = `${rock.kind}:${i % style.variants}`;
      const list = byMesh.get(key);
      if (list) list.push(rock);
      else byMesh.set(key, [rock]);
    });

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yawQ = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const color = new THREE.Color();
    let seed = 1;
    for (const [key, list] of byMesh) {
      const kind = key.split(':')[0] as AuthoredRockKind;
      const style = STYLES[kind];
      const geo = rockGeometry(style, seed++ * 17.3);
      const mesh = new THREE.InstancedMesh(geo, this.material, list.length);
      mesh.name = `rocks-${key}`;
      mesh.castShadow = style.castShadow;
      mesh.receiveShadow = true;
      list.forEach((rock, index) => {
        const d = Math.max(0.5, rock.size * 0.5);
        const hx = getHeight(rock.x + d, rock.z) - getHeight(rock.x - d, rock.z);
        const hz = getHeight(rock.x, rock.z + d) - getHeight(rock.x, rock.z - d);
        normal.set(-hx, 2 * d, -hz).normalize();
        q.setFromUnitVectors(up, normal.lerp(up, 1 - style.lean).normalize());
        yawQ.setFromAxisAngle(up, rock.yaw);
        q.multiply(yawQ);
        const height = rock.size * style.shape[1];
        p.set(rock.x, getHeight(rock.x, rock.z) - height * style.sink, rock.z);
        s.setScalar(rock.size);
        mesh.setMatrixAt(index, m.compose(p, q, s));
        // A little value and warmth per rock, so a cluster does not read as copies.
        const shade = 0.82 + hash(rock.x * 0.37 + rock.z * 1.91) * 0.26;
        const warm = hash(rock.x * 2.17 - rock.z * 0.53) * 0.08;
        color.setRGB(tint[0] * shade * (1 + warm), tint[1] * shade, tint[2] * shade * (1 - warm));
        mesh.setColorAt(index, color);
        this.slots.push({ mesh, index, x: rock.x, z: rock.z, size: rock.size, hidden: false });
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.meshes.push(mesh);
      if (kind === 'stone') this.stoneMeshes.push(mesh);
      this.group.add(mesh);
    }
  }

  /**
   * Hide the rocks within `radius` of a painted footprint (a building's wear, a road): they would poke
   * through it. `distance` is the footprint's own distance function, `bounds` its box.
   */
  hideWithin(
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    distance: (x: number, z: number) => number,
    radius: number,
  ): void {
    const touched = new Set<THREE.InstancedMesh>();
    for (const slot of this.slots) {
      if (slot.hidden) continue;
      const reach = slot.size * 0.45;
      if (slot.x < bounds.minX - reach || slot.x > bounds.maxX + reach) continue;
      if (slot.z < bounds.minZ - reach || slot.z > bounds.maxZ + reach) continue;
      if (distance(slot.x, slot.z) > radius + reach) continue;
      slot.hidden = true;
      slot.mesh.setMatrixAt(slot.index, this.hiddenMatrix);
      touched.add(slot.mesh);
    }
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  }

  /** Low detail drops the small stones (the most instances, the least read at a distance). */
  setLowDetail(low: boolean): void {
    for (const mesh of this.stoneMeshes) mesh.visible = !low;
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
    this.group.clear();
  }
}
