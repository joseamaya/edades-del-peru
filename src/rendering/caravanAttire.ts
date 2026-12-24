import * as THREE from 'three';
import { createRigAttireTools, mergeColoredGeometry } from './rigAttire';
import type { RigInstance } from './RigInstance';
import type { RigVariantHandle } from './rigVariants';

/**
 * Presentation-only cargo for the llama caravan. The pack turns the project llama into the trade unit
 * the panel names.
 * The geometry is attached to the `Back` bone so it follows the walk/eat clips.
 */
export function dressCaravan(rig: RigInstance): RigVariantHandle | null {
  const tools = createRigAttireTools(rig.root);
  const back = tools.bonePosition('Back');
  if (!back) {
    tools.dispose();
    return null;
  }

  // A woven saddle blanket over the back and two soft bales of cloth-wrapped goods, roped on: the old boxes
  // read as crates. Llamas carried about 25–30 kg in sacks and bundles (presentation abstraction).
  const blanket = new THREE.Color(0x9a3a28);
  const stripe = new THREE.Color(0xd8a040);
  const sack = new THREE.Color(0xb89a6a);
  const rope = new THREE.Color(0x3a2a1c);
  const bale = (x: number) =>
    new THREE.CapsuleGeometry(0.085, 0.24, 4, 10)
      .rotateX(Math.PI / 2)
      .scale(1, 1.15, 1)
      .translate(x, -0.06, 0);
  const band = (x: number, z: number) =>
    new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10, 1, true)
      .rotateX(Math.PI / 2)
      .scale(1, 1.15, 1)
      .translate(x, -0.06, z);
  const packPieces: [THREE.BufferGeometry, THREE.Color][] = [
    // The blanket: a cap over the back and a flap down each flank, with a woven stripe near its edge.
    [
      new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.32)
        .scale(1, 0.55, 1.15)
        .translate(0, -0.02, 0),
      blanket,
    ],
    [new THREE.BoxGeometry(0.02, 0.16, 0.42).translate(0.16, -0.06, 0), blanket],
    [new THREE.BoxGeometry(0.02, 0.16, 0.42).translate(-0.16, -0.06, 0), blanket],
    [new THREE.BoxGeometry(0.024, 0.03, 0.43).translate(0.16, -0.1, 0), stripe],
    [new THREE.BoxGeometry(0.024, 0.03, 0.43).translate(-0.16, -0.1, 0), stripe],
  ];
  const loadPieces: [THREE.BufferGeometry, THREE.Color][] = [
    // The bales hang against the flaps, each tied with two bands.
    [bale(0.25), sack],
    [bale(-0.25), sack],
    [band(0.25, -0.08), rope],
    [band(0.25, 0.08), rope],
    [band(-0.25, -0.08), rope],
    [band(-0.25, 0.08), rope],
    // The cinch over the top, from bale to bale.
    [new THREE.BoxGeometry(0.5, 0.02, 0.03).translate(0, 0.09, 0), rope],
  ];

  const merged = mergeColoredGeometry(packPieces);
  const bales = mergeColoredGeometry(loadPieces);
  if (!merged || !bales) {
    tools.dispose();
    return null;
  }

  const pack = new THREE.Mesh(tools.track(merged), tools.vertexMaterial(0.92));
  pack.name = 'attire_caravan_pack';
  tools.attach('Back', pack, back.clone().add(new THREE.Vector3(0, 0.18, 0)));

  const load = new THREE.Mesh(tools.track(bales), pack.material);
  load.name = 'attire_caravan_load';
  tools.attach('Back', load, back.clone().add(new THREE.Vector3(0, 0.18, 0)));

  return {
    dispose: tools.dispose,
    setCarrying: (carrying: boolean): void => {
      load.visible = carrying;
    },
  };
}
