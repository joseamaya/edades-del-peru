import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aoGeometry } from '../model/ProceduralModel';
import type { SpeciesId } from '../model/defs/wildlife';

/** A species model: one static body plus the geometry shared by its animated limbs. */
export interface FaunaTemplate {
  body: THREE.BufferGeometry;
  /** Quadruped leg; origin at the hip, extends down to the hoof. */
  leg?: THREE.BufferGeometry;
  /** Bird wing; origin at the shoulder, extends +X. */
  wing?: THREE.BufferGeometry;
  hipY: number;
  legX: number;
  legZFront: number;
  legZBack: number;
  shoulderX: number;
  shoulderY: number;
  shoulderZ: number;
  ground: boolean;
  flyHeight: number;
  stride: number;
  flap: number;
  /** Orbit radius around the spawn point (default: 4-7 on the ground, 12-20 in the air). */
  orbit?: number;
  /** Vertical bob amplitude and rate for fliers (default 0.25 at 1.6 rad/s). */
  bobAmp?: number;
  bobRate?: number;
}

const cache = new Map<SpeciesId, FaunaTemplate>();

export function faunaTemplate(id: SpeciesId): FaunaTemplate {
  let t = cache.get(id);
  if (!t) {
    t = id === 'llama' || id === 'alpaca' || id === 'vicuna' || id === 'deer' ? quadruped(id) : bird(id);
    cache.set(id, t);
  }
  return t;
}

/** Free the cached template geometries (game teardown). */
export function clearFaunaTemplates(): void {
  for (const t of cache.values()) {
    t.body.dispose();
    t.leg?.dispose();
    t.wing?.dispose();
  }
  cache.clear();
}

type Part = { geo: THREE.BufferGeometry; color: string };

function place(geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  return geo;
}

function box(w: number, h: number, d: number, r = 0.03): THREE.BufferGeometry {
  return r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
}

function capsule(radius: number, length: number): THREE.BufferGeometry {
  return new THREE.CapsuleGeometry(radius, length, 4, 10);
}

function sphere(radius: number): THREE.BufferGeometry {
  return new THREE.SphereGeometry(radius, 10, 8);
}

function tapered(rTop: number, rBottom: number, h: number, seg = 7): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rTop, rBottom, h, seg);
}

/** Bake per-part colour + vertex AO and merge the static parts into one geometry. */
function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const baked = parts.map((p) => {
    const out = aoGeometry(p.geo, p.color);
    p.geo.dispose();
    return out;
  });
  const flat = baked.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat, false);
  for (let i = 0; i < flat.length; i++) if (flat[i] !== baked[i]) flat[i].dispose();
  return merged ?? new THREE.BufferGeometry();
}

/** Deer pivots, shared with the Blender fauna kit (scripts/blender/build_caral_fauna_kit.py). */
export const DEER_RIG = {
  hipY: 0.78,
  legX: 0.1,
  legZFront: 0.36,
  legZBack: -0.38,
  head: [0, 1.02, 0.34] as [number, number, number],
};
/** Riparian bird shoulder and neck, shared with the Blender fauna kit. */
export const RIPARIAN_BIRD_RIG = {
  shoulderX: 0.05,
  shoulderY: 0.02,
  shoulderZ: 0,
  head: [0, 0.03, 0.13] as [number, number, number],
};

/** Chest/neck joint of a species whose kit carries an articulated head, or null. */
export function faunaHeadPivot(id: SpeciesId): { x: number; y: number; z: number } | null {
  const rig = id === 'deer' ? DEER_RIG : id === 'riparian_bird' ? RIPARIAN_BIRD_RIG : null;
  if (!rig) return null;
  const [x, y, z] = rig.head;
  return { x, y, z };
}

function quadruped(id: 'llama' | 'alpaca' | 'vicuna' | 'deer'): FaunaTemplate {
  const llama = id === 'llama';
  const alpaca = id === 'alpaca';
  const deer = id === 'deer';
  const r = llama ? 0.3 : alpaca ? 0.29 : deer ? 0.2 : 0.24;
  const bodyLen = llama ? 0.9 : alpaca ? 0.78 : deer ? 0.86 : 0.78;
  const hipY = llama ? 0.62 : alpaca ? 0.5 : deer ? DEER_RIG.hipY : 0.58;
  const legLen = hipY;
  const colors = llama
    ? {
        body: '#8a6a4a',
        belly: '#b9a186',
        neck: '#9a7a55',
        head: '#6f5236',
        leg: '#7a5c3e',
        hoof: '#33281d',
        eye: '#1a120c',
      }
    : alpaca
      ? {
          // Fleece cream with a bare brown muzzle: the short, woolly highland camelid.
          body: '#d8cdb8',
          belly: '#efe7d6',
          neck: '#e0d5c0',
          head: '#8a7562',
          leg: '#e0d5c0',
          hoof: '#33281d',
          eye: '#1a120c',
        }
      : deer
        ? {
            body: '#8a6544',
            belly: '#d9cfbf',
            neck: '#8a6544',
            head: '#7a5838',
            leg: '#8a6544',
            hoof: '#2a2018',
            eye: '#1a120c',
          }
        : {
            body: '#b2916a',
            belly: '#e3d6bf',
            neck: '#bb9c72',
            head: '#a07f57',
            leg: '#a0805a',
            hoof: '#33281d',
            eye: '#1a120c',
          };

  const bodyTop = hipY + 2 * r * 0.9;
  const frontZ = bodyLen / 2 + r * 0.4;
  const parts: Part[] = [];

  const belly = capsule(r, bodyLen);
  place(belly, 0, hipY + r, 0, Math.PI / 2);
  parts.push({ geo: belly, color: colors.body });
  const underside = sphere(r * 0.82);
  underside.scale(1, 0.5, bodyLen / r + 0.5);
  place(underside, 0, hipY + r * 0.55, 0);
  parts.push({ geo: underside, color: colors.belly });

  const neckLen = llama ? 0.52 : alpaca ? 0.34 : 0.44;
  const tilt = 0.5;
  const baseY = bodyTop - r * 0.2;
  const baseZ = frontZ - r * 0.3;
  const neck = capsule(0.11, neckLen);
  place(neck, 0, baseY + Math.cos(tilt) * neckLen * 0.5, baseZ + Math.sin(tilt) * neckLen * 0.5, tilt);
  parts.push({ geo: neck, color: colors.neck });

  const headY = baseY + Math.cos(tilt) * neckLen;
  const headZ = baseZ + Math.sin(tilt) * neckLen;
  // A capsule head plus tapered muzzle keeps the silhouette organic at both cameras.
  const head = capsule(0.1, 0.16);
  place(head, 0, headY, headZ, Math.PI / 2);
  parts.push({ geo: head, color: colors.head });
  const muzzle = tapered(0.065, 0.085, 0.16, 7);
  place(muzzle, 0, headY - 0.02, headZ + 0.22, Math.PI / 2);
  parts.push({ geo: muzzle, color: colors.head });
  for (const side of [-1, 1]) {
    const eye = sphere(0.02);
    place(eye, side * 0.092, headY + 0.03, headZ + 0.055);
    parts.push({ geo: eye, color: colors.eye });
  }

  const earH = llama ? 0.2 : alpaca ? 0.11 : 0.16;
  for (const side of [-1, 1]) {
    const ear = new THREE.ConeGeometry(0.045, earH, 6);
    place(ear, side * 0.07, headY + 0.13, headZ - 0.02, -0.15, 0, side * -0.18);
    parts.push({ geo: ear, color: colors.head });
  }

  const tail = tapered(0.04, 0.02, llama ? 0.34 : alpaca ? 0.18 : 0.26, 6);
  place(tail, 0, hipY + r * 1.4, -(bodyLen / 2 + r * 0.5), -0.9);
  parts.push({ geo: tail, color: colors.head });

  if (llama) {
    const hump = sphere(0.2);
    hump.scale(1, 0.6, 1.2);
    place(hump, 0, bodyTop - 0.02, -0.05);
    parts.push({ geo: hump, color: colors.body });
  }

  const legParts: Part[] = [];
  const leg = tapered(0.075, 0.05, legLen, 6);
  place(leg, 0, -legLen / 2, 0);
  legParts.push({ geo: leg, color: colors.leg });
  const hoof = tapered(0.06, 0.07, 0.08, 6);
  place(hoof, 0, -legLen + 0.04, 0);
  legParts.push({ geo: hoof, color: colors.hoof });

  return {
    body: mergeParts(parts),
    leg: mergeParts(legParts),
    hipY,
    legX: deer ? DEER_RIG.legX : r * 0.62,
    legZFront: deer ? DEER_RIG.legZFront : bodyLen / 2 - 0.05,
    legZBack: deer ? DEER_RIG.legZBack : -(bodyLen / 2 - 0.05),
    shoulderX: 0,
    shoulderY: 0,
    shoulderZ: 0,
    ground: true,
    flyHeight: 0,
    stride: llama ? 5.2 : alpaca ? 6.4 : deer ? 6.5 : 6,
    flap: 0,
    // Deer graze close to their riverside roost (orbit <= 3.1; the plan keeps a dry ring of 4).
    orbit: deer ? 1.5 : undefined,
  };
}

function bird(id: 'condor' | 'pelican' | 'riparian_bird'): FaunaTemplate {
  if (id === 'riparian_bird') return smallBird();
  const condor = id === 'condor';
  const parts: Part[] = [];
  const bodyColor = condor ? '#2b2b30' : '#e2e5e6';
  const bodyR = condor ? 0.19 : 0.18;
  const bodyLen = condor ? 0.62 : 0.5;

  const body = capsule(bodyR, bodyLen);
  place(body, 0, 0, 0, Math.PI / 2);
  parts.push({ geo: body, color: bodyColor });

  if (condor) {
    const collar = tapered(bodyR * 0.95, bodyR * 0.75, 0.12, 10);
    place(collar, 0, 0.02, bodyLen * 0.42, Math.PI / 2);
    parts.push({ geo: collar, color: '#e8e4dc' });
    const head = sphere(0.11);
    place(head, 0, 0.07, bodyLen * 0.5 + 0.12);
    parts.push({ geo: head, color: '#a53a2a' });
    const beak = new THREE.ConeGeometry(0.04, 0.16, 6);
    place(beak, 0, 0.05, bodyLen * 0.5 + 0.24, Math.PI / 2);
    parts.push({ geo: beak, color: '#d8c9a0' });
  } else {
    const head = sphere(0.1);
    place(head, 0, 0.06, bodyLen * 0.5 + 0.1);
    parts.push({ geo: head, color: bodyColor });
    const beak = tapered(0.03, 0.05, 0.34, 6);
    place(beak, 0, 0.02, bodyLen * 0.5 + 0.26, Math.PI / 2);
    parts.push({ geo: beak, color: '#d9822b' });
    const pouch = sphere(0.09);
    pouch.scale(1, 0.8, 1.5);
    place(pouch, 0, -0.04, bodyLen * 0.5 + 0.26);
    parts.push({ geo: pouch, color: '#c9741f' });
  }

  const tailW = condor ? 0.36 : 0.24;
  const tail = box(tailW, 0.03, condor ? 0.3 : 0.2, 0.01);
  place(tail, 0, 0, -(bodyLen / 2 + (condor ? 0.18 : 0.12)), -0.2);
  parts.push({ geo: tail, color: bodyColor });

  // swept wing in the XZ plane (span +X, chord Z, thin in Y)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.45, 0.14);
  shape.lineTo(condor ? 1.25 : 0.82, 0.04);
  shape.lineTo(condor ? 1.05 : 0.7, -0.2);
  shape.lineTo(0.4, -0.2);
  shape.closePath();
  const wing = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  wing.rotateX(-Math.PI / 2);
  wing.translate(0, 0.02, 0);
  const wingParts: Part[] = [{ geo: wing, color: condor ? '#242428' : '#d3d8da' }];
  if (condor) {
    const tip = box(0.22, 0.045, 0.2, 0.01);
    place(tip, 1.05, 0.02, -0.02);
    wingParts.push({ geo: tip, color: '#e8e4dc' });
  }

  return {
    body: mergeParts(parts),
    wing: mergeParts(wingParts),
    hipY: 0,
    legX: 0,
    legZFront: 0,
    legZBack: 0,
    shoulderX: bodyR * 0.75,
    shoulderY: 0.05,
    shoulderZ: 0,
    ground: false,
    flyHeight: condor ? 10 : 6.5,
    stride: 0,
    flap: condor ? 1.3 : 2.3,
  };
}

/**
 * Generic small riparian bird (the dossier documents "aves" in the Supe riparian forest without naming
 * a species). Flocks orbit close to their roost and lift and settle (large, slow bob).
 */
function smallBird(): FaunaTemplate {
  const color = '#6a5c50';
  const body = capsule(0.07, 0.24);
  place(body, 0, 0, 0, Math.PI / 2);
  const head = sphere(0.055);
  place(head, 0, 0.04, 0.19);
  const beak = new THREE.ConeGeometry(0.015, 0.06, 4);
  place(beak, 0, 0.035, 0.26, Math.PI / 2);
  const tail = box(0.12, 0.02, 0.18, 0.005);
  place(tail, 0, 0, -0.24);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.06);
  shape.lineTo(0.38, 0.03);
  shape.lineTo(0.34, -0.08);
  shape.lineTo(0, -0.06);
  shape.closePath();
  const wing = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false });
  wing.rotateX(-Math.PI / 2);
  return {
    body: mergeParts([
      { geo: body, color },
      { geo: head, color },
      { geo: beak, color: '#b0894e' },
      { geo: tail, color },
    ]),
    wing: mergeParts([{ geo: wing, color: '#584c42' }]),
    hipY: 0,
    legX: 0,
    legZFront: 0,
    legZBack: 0,
    ...RIPARIAN_BIRD_RIG,
    ground: false,
    flyHeight: 2,
    stride: 0,
    flap: 9,
    orbit: 4,
    bobAmp: 1.7,
    bobRate: 0.35,
  };
}
