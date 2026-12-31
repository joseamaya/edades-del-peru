import * as THREE from 'three';
import type { PackLoad } from '../model/defs/mountedCharacters';
import { mergeColoredGeometry, type RigAttireTools } from './rigAttire';

type Part = [THREE.BufferGeometry, THREE.Color];

const WOOD = new THREE.Color(0x7a5a38);
const DARK_WOOD = new THREE.Color(0x5a4028);
const IRON = new THREE.Color(0x3a3632);
const ROPE = new THREE.Color(0xa08a5c);
const PINE = new THREE.Color(0xa8854f);

/** Half the width of the mule's barrel at the seat bone, where a load hangs. */
const FLANK = 0.27;

/** A straw-stuffed pad over the back, two crossed wooden forks and the girth ropes. */
function packSaddle(pad: number): Part[] {
  const parts: Part[] = [];
  const shell = new THREE.CylinderGeometry(0.31, 0.31, 0.62, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  parts.push([shell.rotateX(Math.PI / 2), new THREE.Color(pad)]);
  for (const z of [-0.2, 0.2]) {
    for (const lean of [-0.5, 0.5])
      parts.push([new THREE.BoxGeometry(0.04, 0.3, 0.05).rotateZ(lean).translate(lean * -0.12, 0.36, z), DARK_WOOD]);
    parts.push([
      new THREE.CylinderGeometry(0.318, 0.318, 0.035, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, z * 0.6),
      ROPE,
    ]);
  }
  return parts;
}

function kegs(): Part[] {
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    const lay = (g: THREE.BufferGeometry, z: number) =>
      g.rotateX(Math.PI / 2).translate(side * (FLANK + 0.13), 0.02, z);
    parts.push([lay(new THREE.CylinderGeometry(0.17, 0.2, 0.27, 12), 0.135), WOOD]);
    parts.push([lay(new THREE.CylinderGeometry(0.2, 0.17, 0.27, 12), -0.135), WOOD]);
    for (const z of [-0.2, 0, 0.2])
      parts.push([lay(new THREE.CylinderGeometry(0.206, 0.206, 0.03, 12, 1, true), z), IRON]);
  }
  return parts;
}

function cartridgeBoxes(): Part[] {
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const y of [-0.12, 0.12])
      parts.push([new THREE.BoxGeometry(0.24, 0.22, 0.5).translate(side * (FLANK + 0.1), y, 0), PINE]);
    for (const z of [-0.15, 0.15])
      parts.push([new THREE.BoxGeometry(0.26, 0.48, 0.03).translate(side * (FLANK + 0.1), 0, z), ROPE]);
  }
  return parts;
}

/**
 * Turns the shared horse into a pack mule: long ears, a pack saddle and its load. No drawing of the army's own mules
 * was found; the saddle is the plain Andean packer's one, as an abstraction. Returns how to change the load.
 */
export function dressMule(
  tools: RigAttireTools,
  seatBone: string,
  look: { pad: number; coat: number },
): (load: PackLoad | null) => void {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  tools.ownedMaterials.push(material);
  const place = (bone: string, parts: Part[], name: string, lift: THREE.Vector3): THREE.Mesh | null => {
    const at = tools.bonePosition(bone);
    const merged = mergeColoredGeometry(parts);
    if (!at || !merged) return null;
    const mesh = new THREE.Mesh(tools.track(merged), material);
    mesh.name = name;
    mesh.castShadow = true;
    tools.attach(bone, mesh, at.clone().add(lift));
    return mesh;
  };
  const coat = new THREE.Color(look.coat);
  const ears: Part[] = [];
  for (const side of [-1, 1]) {
    ears.push([
      new THREE.ConeGeometry(0.055, 0.34, 7)
        .scale(1, 1, 0.55)
        .translate(0, 0.17, 0)
        .rotateZ(side * -0.3)
        .rotateX(-0.12)
        .translate(side * 0.07, 0, 0),
      coat,
    ]);
  }
  place('Head', ears, 'attire_mule_ears', new THREE.Vector3(0, 0.1, 0));
  const lift = new THREE.Vector3(0, 0.04, 0);
  place(seatBone, packSaddle(look.pad), 'attire_mule_saddle', lift);
  const loads: Partial<Record<PackLoad, THREE.Mesh | null>> = {
    water: place(seatBone, kegs(), 'attire_mule_kegs', lift),
    cartridges: place(seatBone, cartridgeBoxes(), 'attire_mule_boxes', lift),
  };
  const show = (load: PackLoad | null): void => {
    for (const [name, mesh] of Object.entries(loads)) if (mesh) mesh.visible = name === load;
  };
  show(null);
  return show;
}
