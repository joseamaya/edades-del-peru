import fs from 'fs';
import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, meshopt, prune, resample, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { cliArg } from './lib.mjs';

/**
 * Bring the Caral worker to an RTS unit budget. The Quaternius base bodies are about 12k triangles
 * each, mostly hidden under the cotton tunic and skirt; at game camera distances that detail is
 * invisible but it dominated a late Caral scene (35 workers drew 1.2M triangles). The bodies, the long
 * hair and the tunics are simplified in place (skin weights, UVs and normals stay per vertex, open
 * borders such as hems are locked), and the GLB is re-encoded with meshopt compression.
 *
 * Usage: node scripts/simplify_human_base.mjs [--file=src/assets/models/human_base.glb]
 * `yarn models:build` runs it after rebuilding the worker from its sources.
 */
/**
 * Triangle budget and simplification ratio per part. Parts already within budget are left alone, so
 * the script is idempotent.
 */
const PART_BUDGETS = {
  Body_f: { budget: 4000, ratio: 0.2, regions: true },
  Body_m: { budget: 4000, ratio: 0.2, regions: true },
  Hair_f: { budget: 1000, ratio: 0.3 },
  Hair_m: { budget: 1000, ratio: 0.6 },
  attire_tunic_f: { budget: 1000, ratio: 0.35 },
  attire_tunic_m: { budget: 1000, ratio: 0.45 },
};
/** The hero's longer tunic is a silhouette layer, not hidden detail: keep it through the meshopt pass. */
const HERO_BUDGETS = { ...PART_BUDGETS, attire_tunic_m: { budget: 2800, ratio: 0.45 } };
const hero = process.argv.includes('--hero');
const budgets = hero ? HERO_BUDGETS : PART_BUDGETS;

export async function simplifyHumanBase(file) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const document = await io.read(file);
  const report = [];
  let changed = false;
  for (const node of document.getRoot().listNodes()) {
    const mesh = node.getMesh();
    const part = budgets[node.getName()];
    if (!mesh || !part) continue;
    for (const prim of mesh.listPrimitives()) {
      const before = (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3;
      if (before <= part.budget) {
        report.push(`${node.getName()}: ${before} tris (already within budget)`);
        continue;
      }
      if (part.regions) simplifyBodyByRegion(node, prim);
      else simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: part.ratio, error: 0.01, lockBorder: true });
      const after = prim.getIndices().getCount() / 3;
      report.push(`${node.getName()}: ${before} -> ${after} tris`);
      changed = true;
    }
  }
  // The hero may already be within every part budget, but the round-trip export still needs meshopt.
  if (changed || hero) {
    await document.transform(
      weld(),
      resample({ tolerance: 1e-4 }),
      prune(),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    await io.write(file, document);
  }
  return report;
}

/**
 * Share of each body region's triangles kept. A uniform 20 % pass crushed the face and the fingers into
 * shards (the eyes, nose and knuckles are small features next to the limbs); the limbs and the torso,
 * mostly under garments, take the cut instead.
 */
const REGION_KEEP = { rest: 0.2, head: 0.5, hand: 0.35 };

/** Body region of a skinned vertex by its strongest joint. */
function bodyRegion(name) {
  if (name === 'Head' || name === 'neck_01') return 'head';
  return /^(hand|index|middle|ring|pinky|thumb)_/.test(name) ? 'hand' : 'rest';
}

/**
 * Simplify the body one region at a time: each pass locks the other regions' vertices, so the face and the
 * hands keep more of their detail than the limbs and the torso.
 */
function simplifyBodyByRegion(node, prim) {
  const joints = node
    .getSkin()
    .listJoints()
    .map((joint) => joint.getName());
  const position = prim.getAttribute('POSITION');
  const normal = prim.getAttribute('NORMAL');
  const jointsAttr = prim.getAttribute('JOINTS_0');
  const weightsAttr = prim.getAttribute('WEIGHTS_0');
  const count = position.getCount();
  const regionOf = [];
  const j = [];
  const w = [];
  for (let v = 0; v < count; v++) {
    jointsAttr.getElement(v, j);
    weightsAttr.getElement(v, w);
    let best = 0;
    for (let k = 1; k < 4; k++) if (w[k] > w[best]) best = k;
    regionOf.push(bodyRegion(joints[j[best]]));
  }
  const positions = new Float32Array(position.getArray());
  const normals = new Float32Array(normal.getArray());
  let indices = new Uint32Array(prim.getIndices().getArray());
  const trianglesIn = (region) => {
    let n = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const regions = [regionOf[indices[t]], regionOf[indices[t + 1]], regionOf[indices[t + 2]]];
      if (regions.every((r) => r === region)) n++;
    }
    return n;
  };
  for (const region of ['rest', 'hand', 'head']) {
    const lock = new Uint8Array(count);
    for (let v = 0; v < count; v++) lock[v] = regionOf[v] === region ? 0 : 1;
    const own = trianglesIn(region);
    const target = (indices.length / 3 - own * (1 - REGION_KEEP[region])) * 3;
    const [next] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      positions,
      3,
      normals,
      3,
      [0.5, 0.5, 0.5],
      lock,
      Math.floor(target / 3) * 3,
      0.02,
      ['LockBorder'],
    );
    indices = next;
  }
  prim.getIndices().setArray(indices.slice());
  compactPrimitive(prim);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = path.resolve(cliArg('file', 'src/assets/models/human_base.glb'));
  const before = fs.statSync(file).size;
  for (const line of await simplifyHumanBase(file)) console.log(line);
  console.log(`${path.relative(process.cwd(), file)}: ${before} -> ${fs.statSync(file).size} bytes`);
}
