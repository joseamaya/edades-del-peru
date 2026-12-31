import * as THREE from 'three';
import type { CropId } from '../model/preincaCrops';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MissionMarker } from '../campaign/types';
import { CAMP_CLOTH, CAMP_TENT, CHIEFS_TENT, tentCloth, tentDoor, tentFlap, type TentSize } from '../model/campTent';
import type { FieldCamp, FieldTent } from '../model/defs/fieldCamp';
import { canalFlowTexture } from './canal';
import {
  beaconGeometry,
  brookGeometry,
  coalGeometry,
  corvetteGeometry,
  cratesGeometry,
  earthworksGeometry,
  felledGeometry,
  flagGeometry,
  hangingBridgeGeometry,
  huascarGeometry,
  hulkGeometry,
  isletGeometry,
  laddersGeometry,
  lighterGeometry,
  lighterLoadGeometry,
  monitorGeometry,
  olivesGeometry,
  raftsGeometry,
  saplingsGeometry,
  pircaGeometry,
  puddlesGeometry,
  pouchGeometry,
  roofsGeometry,
  railsGeometry,
  sownGeometry,
  sownPlot,
  type SownPlot,
  springGeometry,
  streamGeometry,
  stretcherGeometry,
  warshipGeometry,
} from './warScenery';

/** Seconds a thrown staff is in the air, and how high it climbs over the straight line. */
const FLIGHT_SECONDS = 2.6;
const FLIGHT_ARC = 16;
const STAFF_LENGTH = 2.6;
/** The rainbow's radius in metres and its bands, from the outside in. */
const RAINBOW_RADIUS = 13;
const RAINBOW_BAND = 0.34;
const RAINBOW_BANDS = [0xd8574a, 0xe0954a, 0xe6d169, 0x6fb06a, 0x5b8fc4, 0x7a68b0] as const;

/** What lies on the water, clear of the fog of war. */
const AFLOAT: ReadonlySet<MissionMarker['kind']> = new Set(['warships', 'steamer', 'monitor', 'lighters', 'islet']);
/** Seconds a scuttled ship takes to settle, and how deep she goes. */
const SINK_SECONDS = 16;
const SINK_DEPTH = 5.2;
/** The lighters of one lane, following each other. */
const LIGHTERS = 2;

const SHIPS = {
  warship: warshipGeometry,
  corvette: corvetteGeometry,
  huascar: huascarGeometry,
  monitor: monitorGeometry,
} as const;

export type MarkerState = (objectiveId: string) => string | undefined;

/** What the markers show of the match itself: who carries a flag, and the pouches of the fallen. */
export interface MarkerField {
  bearer?(tag: string): { x: number; y: number; z: number } | undefined;
  /** Whether the player sees that ground now: what is carried hides in the fog with who carries it. */
  seen?(at: { x: number; z: number }): boolean;
  pouches?: readonly { x: number; z: number }[];
  /** How far a work turn has got, from 0 to 1. */
  progress?(objectiveId: string): number;
}

/** More pouches than ever lie on a field at once. */
const POUCHES = 96;
/** The ring that tells a pouch from the dust, in metres. */
const POUCH_RING = 0.9;

interface Entry {
  readonly def: MissionMarker;
  readonly group: THREE.Group;
  shown: boolean;
  /** Seconds since it set out (staff, boats); null once there, or when a loaded match finds it there. */
  flight: number | null;
}

/** Many small pieces of one material, drawn as one mesh. */
const UP = new THREE.Vector3(0, 1, 0);

class Pieces {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(part: THREE.BufferGeometry, x: number, y: number, z: number): void {
    const flat = part.index ? part.toNonIndexed() : part;
    if (flat !== part) part.dispose();
    this.parts.push(flat.translate(x, y, z));
  }

  into(group: THREE.Group, owner: MissionMarkers, material: THREE.Material): void {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    const mesh = new THREE.Mesh(owner.own(merged), owner.own(material));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/**
 * Things the script leaves on the ground: a staff that is thrown and stands (or falls) where it lands, the landmarks
 * a people plants on its fields, a rainbow over a hill, the stakes and pits of a defence, a camp for one night. Each one follows the state of the objectives that raise and
 * remove it, so a loaded match shows the same ground without a save field. Presentation only.
 */
export class MissionMarkers {
  readonly group = new THREE.Group();
  private readonly entries: Entry[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  /** The streaks on a spring's water, drawn downstream as time passes. */
  private flow: THREE.Texture | null = null;
  private synced = false;

  constructor(
    scene: THREE.Scene,
    markers: readonly MissionMarker[],
    private readonly groundAt: (x: number, z: number) => number,
    decorate?: (root: THREE.Object3D) => void,
    private readonly waterLevel = 0,
  ) {
    this.group.name = 'mission-markers';
    for (const def of markers) {
      const group = new THREE.Group();
      group.name = `mission-marker:${def.kind}:${def.from ?? 'opening'}`;
      group.visible = false;
      if (def.kind === 'staff') this.buildStaff(group);
      else if (def.kind === 'landmarks') this.buildLandmarks(group, def);
      else if (def.kind === 'rainbow') this.buildRainbow(group, def);
      else if (def.kind === 'spring') this.buildSpring(group, def);
      else if (def.kind === 'stakes') this.buildStakes(group, def);
      else if (def.kind === 'pits') this.buildPits(group, def);
      else if (def.kind === 'thorn_wall') this.buildThornWall(group, def);
      else if (def.kind === 'boats') this.buildBoats(group, def);
      else if (def.kind === 'sap') this.buildSap(group, def);
      else if (def.kind === 'warships') this.buildWarships(group, def);
      else if (def.kind === 'steamer') {
        this.buildShip(group, SHIPS[def.ship ?? 'warship']());
        this.buildSmoke(group);
      } else if (def.kind === 'monitor') {
        this.buildShip(group, monitorGeometry());
        group.position.set(def.at.x, waterLevel, def.at.z);
        group.rotation.y = def.yaw;
      } else if (def.kind === 'lighters') this.buildLighters(group, def);
      else if (def.kind === 'islet') {
        this.buildShip(group, isletGeometry(def.rx, def.rz));
        group.position.set(def.at.x, waterLevel, def.at.z);
      } else if (def.kind === 'coal') this.buildPainted(group, coalGeometry(def.at, groundAt));
      else if (def.kind === 'hulk') {
        this.buildPainted(group, hulkGeometry());
        group.position.set(def.at.x, groundAt(def.at.x, def.at.z), def.at.z);
        group.rotation.y = def.yaw;
      } else if (def.kind === 'rails') this.buildPainted(group, railsGeometry(def.path, groundAt));
      else if (def.kind === 'brook' && def.look) this.buildStream(group, def);
      else if (def.kind === 'brook')
        this.buildWater(group, (wide) => brookGeometry(def.path, def.width * wide, groundAt), 2.3);
      else if (def.kind === 'puddles') this.buildWater(group, (wide) => puddlesGeometry(def.at, wide, groundAt), 1.25);
      else if (def.kind === 'olives') this.buildPainted(group, olivesGeometry(def.at, groundAt));
      else if (def.kind === 'rafts') this.buildPainted(group, raftsGeometry(def.at, groundAt));
      else if (def.kind === 'saplings') this.buildPainted(group, saplingsGeometry(def.at, groundAt));
      else if (def.kind === 'felled') this.buildPainted(group, felledGeometry(def.at, groundAt));
      else if (def.kind === 'sown' && def.crops) this.buildSown(group, def.plots, def.crops);
      else if (def.kind === 'sown') this.buildPainted(group, sownGeometry(def.plots, groundAt)).castShadow = false;
      else if (def.kind === 'earthworks') this.buildPainted(group, earthworksGeometry(def.runs, groundAt));
      else if (def.kind === 'beacon') this.buildPainted(group, beaconGeometry(def.at, groundAt));
      else if (def.kind === 'crates') this.buildPainted(group, cratesGeometry(def.at, groundAt));
      else if (def.kind === 'hanging_bridge') this.buildPainted(group, hangingBridgeGeometry(def.a, def.b, groundAt));
      else if (def.kind === 'pirca') this.buildPainted(group, pircaGeometry(def.a, def.b, groundAt));
      else if (def.kind === 'ladders') this.buildPainted(group, laddersGeometry(def.at, def.height, groundAt));
      else if (def.kind === 'roofs') this.buildPainted(group, roofsGeometry(def.houses, def.tile, groundAt));
      else if (def.kind === 'stretcher') this.buildPainted(group, stretcherGeometry());
      else if (def.kind === 'flag') this.buildFlag(group, def);
      else if (def.kind === 'field_camp') this.buildFieldCamp(group, def.camp);
      else this.buildCamp(group, def);
      // The rainbow hangs in the sky and the squadron stands off the coast: the fog of war lies on the ground.
      if (!AFLOAT.has(def.kind) && def.kind !== 'rainbow') decorate?.(group);
      this.group.add(group);
      this.entries.push({ def, group, shown: false, flight: null });
    }
    this.decorate = decorate;
    scene.add(this.group);
  }

  private readonly decorate?: (root: THREE.Object3D) => void;
  private pouches: THREE.InstancedMesh[] | null = null;
  private shownPouches = '';

  /** Follow the objectives; `dt` in seconds. */
  update(dt: number, state: MarkerState, field: MarkerField = {}): void {
    this.layPouches(field.pouches ?? []);
    if (this.flow) this.flow.offset.y = (this.flow.offset.y - dt * 0.3) % 1;
    for (const entry of this.entries) {
      const { def, group } = entry;
      const shown = (!def.from || state(def.from) === 'completed') && !(def.until && state(def.until) === 'completed');
      if (shown !== entry.shown) {
        entry.shown = shown;
        group.visible = shown;
        // Only what sets out before our eyes travels: found in place on the first pass, it went before the save.
        entry.flight =
          shown && this.synced && (def.kind === 'staff' || def.kind === 'boats' || def.kind === 'steamer') ? 0 : null;
        if (shown && def.kind === 'staff' && entry.flight === null) this.landStaff(entry);
        if (shown && def.kind === 'steamer') this.steam(entry, entry.flight === null ? 1 : 0);
        if (shown && def.kind === 'boats') this.rowBoats(entry, entry.flight === null ? 1 : 0);
      }
      if (shown && def.kind === 'steamer') group.children[1]!.visible = !!def.burns && state(def.burns) === 'completed';
      if (shown && def.kind === 'monitor' && !group.userData.sunk && state(def.sinks) === 'completed') {
        group.userData.sunk = true;
        if (this.synced) entry.flight = 0;
        else this.sink(entry, 1);
      }
      if (def.kind === 'earthworks' && shown) {
        // Laid out in order along its course, so drawing the first part of it is drawing what is dug.
        const ratio = state(def.grows) === 'completed' ? 1 : Math.min(1, field.progress?.(def.grows) ?? 0);
        const { geometry } = group.children[0] as THREE.Mesh;
        geometry.setDrawRange(0, Math.floor((geometry.getAttribute('position').count * ratio) / 3) * 3);
        group.visible = ratio > 0;
      }
      if (def.kind === 'lighters' && shown) this.rowLighters(entry, dt, state);
      if (def.kind === 'flag' && def.tag && shown) {
        const hand = field.bearer?.(def.tag);
        group.visible = !!hand;
        if (hand) group.position.set(hand.x + 0.35, hand.y + 0.5, hand.z);
      }
      if (def.kind === 'stretcher' && shown) {
        const [front, back] = [field.bearer?.(def.front), field.bearer?.(def.back)];
        group.visible = !!front && !!back && (field.seen?.(front) ?? true);
        if (front && back) {
          group.position.set((front.x + back.x) / 2, (front.y + back.y) / 2, (front.z + back.z) / 2);
          group.rotation.y = Math.atan2(back.x - front.x, back.z - front.z);
        }
      }
      if (entry.flight === null) continue;
      entry.flight += dt;
      if (def.kind === 'boats') {
        const t = Math.min(1, entry.flight / def.seconds);
        this.rowBoats(entry, t);
        if (t >= 1) entry.flight = null;
        continue;
      }
      if (def.kind === 'steamer' || def.kind === 'monitor') {
        const t = Math.min(1, entry.flight / (def.kind === 'steamer' ? def.seconds : SINK_SECONDS));
        if (def.kind === 'steamer') this.steam(entry, t);
        else this.sink(entry, t);
        if (t >= 1) entry.flight = null;
        continue;
      }
      if (entry.flight >= FLIGHT_SECONDS) {
        entry.flight = null;
        this.landStaff(entry);
      } else this.flyStaff(entry, entry.flight / FLIGHT_SECONDS);
    }
    this.synced = true;
  }

  private painted: THREE.Material | null = null;

  /** One vertex-coloured mesh, all of them on the same material. */
  private buildPainted(group: THREE.Group, geometry: THREE.BufferGeometry): THREE.Mesh {
    this.painted ??= this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
    const mesh = new THREE.Mesh(this.geometry(geometry), this.painted);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  /** Fields sown plant by plant, a draw call each, so only those in view cost anything. */
  private buildSown(group: THREE.Group, plots: readonly SownPlot[], crops: readonly CropId[]): void {
    const material = this.material(
      new THREE.MeshStandardMaterial({ color: 0xe8ded2, vertexColors: true, roughness: 0.95 }),
    );
    plots.forEach((plot, k) => {
      const mesh = sownPlot(plot, crops[k % crops.length]!, k, material, this.groundAt);
      this.geometry(mesh.geometry);
      group.add(mesh);
    });
  }

  /** A stream with the look of a spring's water: streaks drawn downstream, over its damp margin. */
  private buildStream(group: THREE.Group, def: Extract<MissionMarker, { kind: 'brook' }>): void {
    const silty = def.look === 'quebrada';
    const draped = silty || def.look === 'rivulet';
    this.flowingWater(
      group,
      streamGeometry(def.path, def.width, this.groundAt, silty ? 1.8 : 0.9, draped, silty),
      streamGeometry(def.path, def.width, this.groundAt, 0, draped, silty),
      'stream_water',
      silty ? 0x7f8570 : undefined,
    );
  }

  /** Still or slow water, and its wet margin `spread` times as wide. */
  private buildWater(group: THREE.Group, shape: (wide: number) => THREE.BufferGeometry, spread: number): void {
    const water = this.material(
      new THREE.MeshStandardMaterial({
        color: 0x6b7563,
        roughness: 0.32,
        transparent: true,
        opacity: 0.88,
      }),
    );
    // The wet, green margin the water keeps alive.
    const margin = this.material(
      new THREE.MeshStandardMaterial({ color: 0x55602f, roughness: 1, transparent: true, opacity: 0.55 }),
    );
    const banks = new THREE.Mesh(this.geometry(shape(spread)), margin);
    banks.position.y = -0.04;
    banks.receiveShadow = true;
    group.add(banks);
    const mesh = new THREE.Mesh(this.geometry(shape(1)), water);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  /** One ship on its own iron, seen through the fog of war that the other pieces lie under. */
  private buildShip(group: THREE.Group, geometry: THREE.BufferGeometry): void {
    const iron = this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 }));
    const mesh = new THREE.Mesh(this.geometry(geometry), iron);
    mesh.castShadow = true;
    group.add(mesh);
  }

  /** What pours from a ship that has been hit, trailing astern. */
  private buildSmoke(group: THREE.Group): void {
    const soot = this.material(
      new THREE.MeshBasicMaterial({ color: 0x3d3935, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    const puffs = Array.from({ length: 7 }, (_, i) => {
      const puff = new THREE.IcosahedronGeometry(0.9 + i * 0.42, 1);
      return puff.translate(Math.sin(i * 2.1) * 0.5, 2.6 + i * 1.5, 1 - i * 1.6);
    });
    const plume = new THREE.Mesh(this.geometry(mergeGeometries(puffs)), soot);
    for (const puff of puffs) puff.dispose();
    plume.visible = false;
    group.add(plume);
  }

  /** `t` of the way along her course, bows first. */
  private steam({ def, group }: Entry, t: number): void {
    if (def.kind !== 'steamer') return;
    const legs = def.path.slice(1).map((b, i) => Math.hypot(b.x - def.path[i]!.x, b.z - def.path[i]!.z));
    let left = legs.reduce((sum, l) => sum + l, 0) * t;
    for (const [i, length] of legs.entries()) {
      const [a, b] = [def.path[i]!, def.path[i + 1]!];
      if (left > length && i < legs.length - 1) {
        left -= length;
        continue;
      }
      const k = Math.min(1, left / length);
      group.position.set(a.x + (b.x - a.x) * k, this.waterLevel, a.z + (b.z - a.z) * k);
      const turn = Math.atan2(b.x - a.x, b.z - a.z) - group.rotation.y;
      group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (t === 0 || t === 1 ? 1 : 0.04);
      return;
    }
  }

  /** Loaded one way and empty the other, for as long as any of the works they serve is under way. */
  private rowLighters({ def, group }: Entry, dt: number, state: MarkerState): void {
    if (def.kind !== 'lighters') return;
    const working = def.works.some((id) => state(id) === 'activo');
    const clock = (group.userData.clock = ((group.userData.clock as number | undefined) ?? 0) + (working ? dt : 0));
    const { a, b } = def;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    group.children.forEach((boat, i) => {
      // There and back in one turn: a pause at each end, while she is loaded and emptied.
      const turn = (clock / def.seconds + i / LIGHTERS) % 1;
      const out = turn < 0.5;
      const leg = (out ? turn : turn - 0.5) * 2;
      const k = THREE.MathUtils.smoothstep(leg, 0.12, 0.88);
      const way = out ? k : 1 - k;
      const side = (out ? 1 : -1) * 1.5 * Math.sin(Math.PI * k);
      boat.position.set(
        a.x + (b.x - a.x) * way + Math.cos(yaw) * side,
        this.waterLevel + Math.sin(clock * 1.7 + i * 2) * 0.05,
        a.z + (b.z - a.z) * way - Math.sin(yaw) * side,
      );
      boat.rotation.y = out ? yaw : yaw + Math.PI;
      boat.children[1]!.visible = out;
    });
  }

  private buildLighters(group: THREE.Group, def: Extract<MissionMarker, { kind: 'lighters' }>): void {
    const paint = this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
    const hull = this.geometry(lighterGeometry());
    const load = this.geometry(lighterLoadGeometry(def.cargo));
    for (let i = 0; i < LIGHTERS; i++) {
      const boat = new THREE.Group();
      for (const geometry of [hull, load]) {
        const mesh = new THREE.Mesh(geometry, paint);
        mesh.castShadow = true;
        boat.add(mesh);
      }
      group.add(boat);
    }
  }

  /** Down by the stern, slowly, until the water closes over the turret. */
  private sink({ def, group }: Entry, t: number): void {
    if (def.kind !== 'monitor') return;
    group.position.y = this.waterLevel - SINK_DEPTH * t * t;
    group.rotation.x = -0.16 * Math.sin(Math.PI * Math.min(1, t * 1.2));
    group.visible = t < 1;
  }

  private buildWarships(group: THREE.Group, def: Extract<MissionMarker, { kind: 'warships' }>): void {
    // Its own material: the squadron is seen through the fog of war that the other pieces lie under.
    const iron = this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 }));
    const ship = this.geometry(warshipGeometry());
    for (const p of def.at) {
      const mesh = new THREE.Mesh(ship, iron);
      mesh.position.set(p.x, this.waterLevel, p.z);
      mesh.rotation.y = p.yaw;
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  private buildFlag(group: THREE.Group, def: Extract<MissionMarker, { kind: 'flag' }>): void {
    this.buildPainted(group, flagGeometry(def.nation));
    group.position.set(def.at.x, this.groundAt(def.at.x, def.at.z), def.at.z);
  }

  /** The pouches of the fallen, each in a pale ring so it is found in the dust. */
  private layPouches(at: readonly { x: number; z: number }[]): void {
    const key = at.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
    if (key === this.shownPouches) return;
    this.shownPouches = key;
    if (!this.pouches) {
      const leather = this.material(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      const glow = this.material(
        new THREE.MeshBasicMaterial({ color: 0xf2d27a, transparent: true, opacity: 0.75, depthWrite: false }),
      );
      const ring = new THREE.RingGeometry(POUCH_RING - 0.13, POUCH_RING, 28)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.12, 0);
      this.pouches = [
        new THREE.InstancedMesh(this.geometry(pouchGeometry().scale(1.4, 1.4, 1.4)), leather, POUCHES),
        new THREE.InstancedMesh(this.geometry(ring), glow, POUCHES),
      ];
      const group = new THREE.Group();
      group.name = 'mission-pouches';
      group.add(...this.pouches);
      for (const mesh of this.pouches) mesh.frustumCulled = false;
      this.decorate?.(group);
      this.group.add(group);
    }
    const place = new THREE.Matrix4();
    at.slice(0, POUCHES).forEach((p, i) => {
      place.makeRotationY(i * 2.4).setPosition(p.x, this.groundAt(p.x, p.z), p.z);
      for (const mesh of this.pouches!) mesh.setMatrixAt(i, place);
    });
    for (const mesh of this.pouches) {
      mesh.count = Math.min(at.length, POUCHES);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private landStaff({ def, group }: Entry): void {
    if (def.kind !== 'staff') return;
    group.position.set(def.pos.x, this.groundAt(def.pos.x, def.pos.z), def.pos.z);
    // Fertile ground swallows it whole and only the head shows; loose soil lets it fall over.
    if (def.sinks) {
      group.position.y -= STAFF_LENGTH * 0.45;
      group.rotation.set(0, 0, 0.05);
    } else {
      group.position.y += 0.12;
      group.rotation.set(0, 0.6, Math.PI / 2 - 0.08);
    }
  }

  private flyStaff({ def, group }: Entry, t: number): void {
    if (def.kind !== 'staff') return;
    const at = (k: number): THREE.Vector3 => {
      const y0 = this.groundAt(def.thrownFrom.x, def.thrownFrom.z) + 1.8;
      const y1 = this.groundAt(def.pos.x, def.pos.z);
      return new THREE.Vector3(
        def.thrownFrom.x + (def.pos.x - def.thrownFrom.x) * k,
        y0 + (y1 - y0) * k + Math.sin(Math.PI * k) * FLIGHT_ARC,
        def.thrownFrom.z + (def.pos.z - def.thrownFrom.z) * k,
      );
    };
    const here = at(t);
    group.position.copy(here);
    // The point leads: the staff lies along its own path.
    const heading = at(Math.min(1, t + 0.02))
      .sub(here)
      .normalize();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), heading);
  }

  /** `t` 0 is out on the water, 1 with the bows on the beach. The oars pull until then. */
  private rowBoats({ def, group }: Entry, t: number): void {
    if (def.kind !== 'boats') return;
    group.children.forEach((boat, i) => {
      const from = def.at[i]!;
      const lane = (i - (def.at.length - 1) / 2) * 3.4;
      const yaw = Math.atan2(def.to.x - from.x, def.to.z - from.z);
      // Each one stops where its own bows touch the beach, not on a ruled line.
      const way = t * (boat.userData.beach ??= this.beachOn(from, { x: def.to.x + lane, z: def.to.z }));
      const x = from.x + (def.to.x + lane - from.x) * way;
      const z = from.z + (def.to.z - from.z) * way;
      const sway = t < 1 ? Math.sin(t * 70 + i) : 0;
      boat.position.set(x, Math.max(this.waterLevel - 0.05, this.groundAt(x, z) + 0.32) + sway * 0.05, z);
      boat.rotation.set(0, yaw, sway * 0.03);
      // Ashore the men are the mission's own troops: nobody stays drawn on the thwarts.
      boat.children[1]!.visible = t < 1;
      for (const [k, oars] of boat.children.slice(2).entries())
        oars.rotation.y = (k ? -1 : 1) * (t < 1 ? Math.sin(t * 70 + i) * 0.4 : 1.32);
    });
  }

  /** How much of the way `from` → `to` is water, plus the metre or so a boat runs up the sand. */
  private beachOn(from: { x: number; z: number }, to: { x: number; z: number }): number {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    for (let d = 0; d < length; d += 0.5) {
      const k = d / length;
      if (this.groundAt(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k) > this.waterLevel + 0.15) return k;
    }
    return 1;
  }

  /** One hull with its rowers and soldiers, shared by every boat, and two banks of oars that pull. */
  private buildBoats(group: THREE.Group, def: Extract<MissionMarker, { kind: 'boats' }>): void {
    const paint = (g: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      const c = new THREE.Color(color);
      const n = flat.getAttribute('position').count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
      return flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    };
    const LENGTH = 7.6;
    // Half a barrel, pinched at the bow and the stern.
    const hull = new THREE.CylinderGeometry(1, 1, LENGTH, 10, 12, true, Math.PI / 2, Math.PI)
      .rotateX(-Math.PI / 2)
      .scale(1, 0.75, 1);
    const at = hull.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const end = Math.abs(at.getZ(i)) / (LENGTH / 2);
      at.setX(i, at.getX(i) * Math.sqrt(Math.max(0, 1 - end ** 3)));
      at.setY(i, at.getY(i) * (1 - 0.35 * end ** 2) + 0.55 + 0.3 * end ** 3);
    }
    const parts = [paint(hull, 0x5a3d27)];
    for (let k = -2; k <= 2; k++)
      parts.push(paint(new THREE.BoxGeometry(1.7, 0.07, 0.3).translate(0, 0.32, k), 0x7a5a3a));
    const crew: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 10; k++) {
      const x = k % 2 ? 0.42 : -0.42;
      const z = (Math.floor(k / 2) - 2) * 1.15;
      crew.push(paint(new THREE.CapsuleGeometry(0.2, 0.5, 3, 7).translate(x, 0.75, z), k < 6 ? 0x2c3a55 : 0xb9b2a0));
      crew.push(paint(new THREE.SphereGeometry(0.15, 7, 5).translate(x, 1.28, z), 0x9a6a4a));
      crew.push(paint(new THREE.CylinderGeometry(0.16, 0.14, 0.2, 7).translate(x, 1.42, z), 0x1d1f26));
    }
    const body = this.geometry(mergeGeometries(parts));
    const men = this.geometry(mergeGeometries(crew));
    for (const part of [...parts, ...crew]) part.dispose();
    const bank = [-1, 0, 1].map((k) =>
      new THREE.CylinderGeometry(0.035, 0.05, 2.6, 5).rotateZ(Math.PI / 2 - 0.22).translate(1.9, 0.35, k * 1.2),
    );
    const oars = this.geometry(mergeGeometries(bank));
    for (const oar of bank) oar.dispose();
    const wood = this.material(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    );
    const pole = this.material(new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }));
    for (let i = 0; i < def.at.length; i++) {
      const boat = new THREE.Group();
      const shell = new THREE.Mesh(body, wood);
      shell.castShadow = true;
      boat.add(shell, new THREE.Mesh(men, wood));
      for (const side of [1, -1]) {
        const mesh = new THREE.Mesh(oars, pole);
        const mount = new THREE.Group();
        mesh.rotation.y = side > 0 ? 0 : Math.PI;
        mount.add(mesh);
        boat.add(mount);
      }
      group.add(boat);
    }
  }

  private buildSap(group: THREE.Group, def: Extract<MissionMarker, { kind: 'sap' }>): void {
    const length = Math.hypot(def.b.x - def.a.x, def.b.z - def.a.z);
    const [tx, tz] = [(def.b.x - def.a.x) / length, (def.b.z - def.a.z) / length];
    const side = Math.sign((def.facing.x - def.a.x) * -tz + (def.facing.z - def.a.z) * tx) || 1;
    const [nx, nz] = [-tz * side, tx * side];
    const floor = new Pieces();
    const steps = Math.ceil(length / 1.2);
    for (let i = 0; i <= steps; i++) {
      const k = (i / steps) * length;
      const wander = Math.sin(i * 1.7) * 0.15;
      const x = def.a.x + tx * k + nx * wander;
      const z = def.a.z + tz * k + nz * wander;
      const patch = new THREE.CircleGeometry(1.35, 9).rotateX(-Math.PI / 2);
      floor.add(patch, x, this.groundAt(x, z) + 0.05 + (i % 2) * 0.01, z);
    }
    floor.into(group, this, new THREE.MeshStandardMaterial({ color: 0x4d3b29, roughness: 1 }));
    // Wicker gabions shoulder to shoulder, filled with the earth of the ditch.
    const wicker = new Pieces();
    const earth = new Pieces();
    for (let k = 2.2; k < length - 2.2; k += 1.02) {
      const x = def.a.x + tx * k + nx * 1.3;
      const z = def.a.z + tz * k + nz * 1.3;
      const y = this.groundAt(x, z);
      const tall = 0.95 + 0.1 * Math.sin(k * 5);
      wicker.add(new THREE.CylinderGeometry(0.5, 0.44, tall, 9, 1, true), x, y + tall / 2, z);
      earth.add(
        new THREE.SphereGeometry(0.47, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1),
        x,
        y + tall - 0.05,
        z,
      );
    }
    wicker.into(
      group,
      this,
      new THREE.MeshStandardMaterial({ color: 0x6a4f30, roughness: 1, flatShading: true, side: THREE.DoubleSide }),
    );
    earth.into(group, this, new THREE.MeshStandardMaterial({ color: 0x7a6044, roughness: 1 }));
  }

  private buildStaff(group: THREE.Group): void {
    const gold = this.material(
      new THREE.MeshStandardMaterial({ color: 0xd9a93a, metalness: 0.7, roughness: 0.32, emissive: 0x4a3208 }),
    );
    const shaft = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(0.075, 0.045, STAFF_LENGTH, 8)), gold);
    shaft.position.y = STAFF_LENGTH / 2;
    const head = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(0.16, 8, 6)), gold);
    head.position.y = STAFF_LENGTH;
    for (const mesh of [shaft, head]) {
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  private buildLandmarks(group: THREE.Group, def: Extract<MissionMarker, { kind: 'landmarks' }>): void {
    const stone = this.material(
      new THREE.MeshStandardMaterial({ color: 0x8f8678, roughness: 0.95, flatShading: true }),
    );
    const upright = this.geometry(new THREE.CylinderGeometry(0.2, 0.34, 1.5, 6));
    const chock = this.geometry(new THREE.DodecahedronGeometry(0.3, 0));
    def.at.forEach((p, i) => {
      const y = this.groundAt(p.x, p.z);
      const post = new THREE.Mesh(upright, stone);
      post.position.set(p.x, y + 0.62, p.z);
      post.rotation.set(0.05 * ((i % 3) - 1), i * 1.7, 0.06 * ((i % 2) * 2 - 1));
      post.castShadow = true;
      group.add(post);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + i;
        const x = p.x + Math.cos(a) * 0.42;
        const z = p.z + Math.sin(a) * 0.42;
        const foot = new THREE.Mesh(chock, stone);
        foot.position.set(x, this.groundAt(x, z) + 0.1, z);
        foot.rotation.set(i, k, 0);
        group.add(foot);
      }
    });
  }

  private buildRainbow(group: THREE.Group, def: Extract<MissionMarker, { kind: 'rainbow' }>): void {
    group.position.set(def.pos.x, this.groundAt(def.pos.x, def.pos.z) - 2, def.pos.z);
    group.rotation.y = def.yaw ?? 0;
    RAINBOW_BANDS.forEach((color, i) => {
      const outer = RAINBOW_RADIUS - i * RAINBOW_BAND;
      const band = new THREE.Mesh(
        this.geometry(new THREE.RingGeometry(outer - RAINBOW_BAND, outer, 72, 1, 0, Math.PI)),
        this.material(
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.3,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false,
          }),
        ),
      );
      group.add(band);
    });
  }

  /** A spring at the foot of a slope: a ring of fieldstone, its water, and the runnel it leaves by. */
  private buildSpring(group: THREE.Group, def: Extract<MissionMarker, { kind: 'spring' }>): void {
    const yaw = def.yaw ?? 0;
    const y = this.groundAt(def.pos.x, def.pos.z);
    const stones = new Pieces();
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3;
      const x = def.pos.x + Math.cos(a) * 1.7;
      const z = def.pos.z + Math.sin(a) * 1.7;
      const block = new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.07, 0).scale(1.15, 0.8, 0.9).rotateY(i * 1.9);
      stones.add(block, x, Math.max(y, this.groundAt(x, z)) + 0.12, z);
    }
    // The upright slab the water comes out from under.
    stones.add(
      new THREE.BoxGeometry(1.5, 1.3, 0.34).rotateY(yaw),
      def.pos.x - Math.sin(yaw) * 1.8,
      y + 0.5,
      def.pos.z - Math.cos(yaw) * 1.8,
    );
    stones.into(group, this, new THREE.MeshStandardMaterial({ color: 0x8a8172, roughness: 0.95, flatShading: true }));
    this.flowingWater(
      group,
      springGeometry(def.pos, yaw, this.groundAt, 0.55),
      springGeometry(def.pos, yaw, this.groundAt),
      'spring_water',
    );
  }

  /** The damp margin the water keeps alive, then the water itself. */
  private flowingWater(
    group: THREE.Group,
    damp: THREE.BufferGeometry,
    sheet: THREE.BufferGeometry,
    name: string,
    color = 0x74826f,
  ): void {
    const wet = new THREE.MeshStandardMaterial({
      color: 0x4c5232,
      roughness: 1,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const margin = new THREE.Mesh(this.geometry(damp), this.material(wet));
    margin.receiveShadow = true;
    margin.renderOrder = 1;
    const flow = (this.flow ??= canalFlowTexture());
    flow.repeat.set(0.55, 0.3);
    const surface = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.2,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      map: flow,
      bumpMap: flow,
      bumpScale: 1.2,
    });
    const water = new THREE.Mesh(this.geometry(sheet), this.material(surface));
    water.name = name;
    water.receiveShadow = true;
    water.renderOrder = 2;
    group.add(margin, water);
  }

  private buildStakes(group: THREE.Group, def: Extract<MissionMarker, { kind: 'stakes' }>): void {
    const wood = new Pieces();
    def.at.forEach((p, i) => {
      const stake = new THREE.CylinderGeometry(0.015, 0.075, 1.5, 6).translate(0, 0.55, 0);
      stake.rotateX(0.5 + (i % 3) * 0.08).rotateY(def.yaw + ((i % 5) - 2) * 0.09);
      wood.add(stake, p.x, this.groundAt(p.x, p.z), p.z);
    });
    wood.into(group, this, new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 }));
  }

  /** Courses of adobe that follow the ground, and dry boughs of thorn bush in a tangle along the crest. */
  private buildThornWall(group: THREE.Group, def: Extract<MissionMarker, { kind: 'thorn_wall' }>): void {
    const adobe = new Pieces();
    const brush = new Pieces();
    const length = Math.hypot(def.b.x - def.a.x, def.b.z - def.a.z);
    const yaw = -Math.atan2(def.b.z - def.a.z, def.b.x - def.a.x);
    const along = (t: number) => ({ x: def.a.x + (def.b.x - def.a.x) * t, z: def.a.z + (def.b.z - def.a.z) * t });
    // Blocks of half a metre laid in broken courses, none quite level with the next: hand-made, still damp.
    const block = 0.5;
    const courses = Math.round(def.height / 0.2);
    const perCourse = Math.floor(length / block);
    for (let c = 0; c < courses; c++) {
      for (let i = 0; i < perCourse; i++) {
        const p = along((i + 0.5 + (c % 2 ? 0.25 : -0.25)) / perCourse);
        const uneven = Math.sin(i * 12.9 + c * 78.2) * 0.03;
        const brick = new THREE.BoxGeometry(block - 0.03, 0.18, def.thickness + uneven * 2).rotateY(yaw + uneven);
        adobe.add(brick, p.x, this.groundAt(p.x, p.z) + 0.1 + c * 0.2, p.z);
      }
    }
    const core = Math.ceil(length / 2);
    for (let i = 0; i < core; i++) {
      const p = along((i + 0.5) / core);
      const fill = new THREE.BoxGeometry(length / core, def.height + 0.3, def.thickness - 0.08).rotateY(yaw);
      adobe.add(fill, p.x, this.groundAt(p.x, p.z) + def.height / 2 - 0.16, p.z);
    }
    const boughs = Math.ceil(length * 5);
    for (let i = 0; i < boughs; i++) {
      const p = along((i + 0.5) / boughs);
      const bough = new THREE.CylinderGeometry(0.012, 0.035, 0.9 + (i % 4) * 0.18, 4);
      bough.rotateZ(0.7 + ((i * 7) % 10) * 0.09).rotateY(i * 2.4);
      brush.add(bough, p.x, this.groundAt(p.x, p.z) + def.height + 0.1 + (i % 3) * 0.1, p.z);
    }
    adobe.into(group, this, new THREE.MeshStandardMaterial({ color: 0xa27c54, roughness: 1 }));
    brush.into(group, this, new THREE.MeshStandardMaterial({ color: 0x5d4a30, roughness: 1, flatShading: true }));
  }

  /** Covered pits: a dark mouth level with the slope, the spoil banked low round it and boughs laid across. */
  private buildPits(group: THREE.Group, def: Extract<MissionMarker, { kind: 'pits' }>): void {
    const spoil = new Pieces();
    const mouths = new Pieces();
    const brush = new Pieces();
    def.at.forEach((p, i) => {
      const uneven = (k: number) => Math.sin(k * 2.3 + i * 1.9);
      mouths.add(
        this.drapedRings(p, [0, 0.55, 1.05], (ring, k) => (ring === 2 ? 0.05 * uneven(k) : 0), 0.07),
        0,
        0,
        0,
      );
      const bank = [0.05, 0.17, -0.04];
      spoil.add(
        this.drapedRings(p, [0.95, 1.2, 1.75], (_, k) => 0.09 * uneven(k), bank),
        0,
        0,
        0,
      );
      // Boughs thrown over it any way they fell, thicker towards the middle, each one resting on the slope.
      for (let k = 0; k < 22; k++) {
        const angle = i * 1.7 + k * 2.4;
        const out = 0.2 * (k % 5);
        const length = 2.1 - (k % 4) * 0.25;
        const [x, z] = [p.x + Math.cos(angle * 1.3) * out, p.z + Math.sin(angle * 1.3) * out];
        const [dx, dz] = [(Math.cos(angle) * length) / 2, (Math.sin(angle) * length) / 2];
        const from = new THREE.Vector3(x - dx, this.groundAt(x - dx, z - dz), z - dz);
        const to = new THREE.Vector3(x + dx, this.groundAt(x + dx, z + dz), z + dz);
        const bough = new THREE.CylinderGeometry(0.02, 0.05, from.distanceTo(to), 4);
        const lie = new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize());
        const mid = from.add(to).multiplyScalar(0.5);
        brush.add(bough.applyQuaternion(lie), mid.x, mid.y + 0.16 + (k % 3) * 0.03, mid.z);
      }
    });
    spoil.into(group, this, new THREE.MeshStandardMaterial({ color: 0x7c6d4d, roughness: 1 }));
    mouths.into(group, this, new THREE.MeshStandardMaterial({ color: 0x1d1610, roughness: 1 }));
    brush.into(group, this, new THREE.MeshStandardMaterial({ color: 0x6b6638, roughness: 1, flatShading: true }));
  }

  /** Concentric rings laid on the ground round `p`, so what they draw follows a slope instead of standing out of it. */
  private drapedRings(
    p: { x: number; z: number },
    radii: readonly number[],
    wobble: (ring: number, k: number) => number,
    lift: number | readonly number[],
  ): THREE.BufferGeometry {
    const sides = 18;
    const at: number[] = [];
    const index: number[] = [];
    radii.forEach((radius, ring) => {
      for (let k = 0; k < sides; k++) {
        const angle = (k / sides) * Math.PI * 2;
        const r = radius + (radius ? wobble(ring, k) : 0);
        const [x, z] = [p.x + Math.cos(angle) * r, p.z + Math.sin(angle) * r];
        at.push(x, this.groundAt(x, z) + (typeof lift === 'number' ? lift : lift[ring]!), z);
        if (!ring) continue;
        const [a, b] = [ring * sides + k, ring * sides + ((k + 1) % sides)];
        index.push(a - sides, b, a, a - sides, b - sides, b);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  /** Messes in the open: a fire, the men's blankets spread round it and their muskets piled by threes. */
  private buildBivouac(group: THREE.Group, at: readonly { x: number; z: number }[]): void {
    const wool = [0x6f6252, 0x8a7a62, 0x565049].map((color) => ({ color, pieces: new Pieces() }));
    const wood = new Pieces();
    const steel = new Pieces();
    const embers = new Pieces();
    at.forEach((p, i) => {
      this.layFire(wood, embers, p.x, p.z);
      const men = 5 + (i % 2);
      for (let k = 0; k < men; k++) {
        // A place is left open on the side the wood comes in by.
        const a = i * 1.3 + ((k + 0.5) / (men + 1)) * Math.PI * 2;
        const r = 2.1 + 0.25 * ((i + k) % 3);
        const [x, z] = [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r];
        const y = this.groundAt(x, z);
        const lie = -a + 0.25 * Math.sin(i * 2.1 + k * 1.7);
        const blanket = wool[(i + k) % 3]!.pieces;
        blanket.add(new THREE.BoxGeometry(1.7, 0.07, 0.72).rotateY(lie), x, y + 0.05, z);
        // The knapsack he sleeps on, at the end away from the fire.
        const [hx, hz] = [x + Math.cos(a) * 0.72, z + Math.sin(a) * 0.72];
        wood.add(new THREE.BoxGeometry(0.3, 0.2, 0.42).rotateY(lie), hx, y + 0.14, hz);
      }
      const back = i * 1.3 + Math.PI * 1.93;
      for (const side of [-0.35, 0.35]) {
        const [x, z] = [p.x + Math.cos(back + side) * 3.4, p.z + Math.sin(back + side) * 3.4];
        const y = this.groundAt(x, z);
        for (let k = 0; k < 3; k++) {
          const turn = (k / 3) * Math.PI * 2 + i;
          const lean = (g: THREE.BufferGeometry) => g.translate(0, 0, 0.33).rotateX(-0.26).rotateY(turn);
          wood.add(lean(new THREE.BoxGeometry(0.06, 0.95, 0.09).translate(0, 0.48, 0)), x, y, z);
          steel.add(lean(new THREE.CylinderGeometry(0.02, 0.025, 0.85, 5).translate(0, 1.2, 0)), x, y, z);
        }
      }
    });
    for (const { color, pieces } of wool)
      pieces.into(group, this, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    wood.into(group, this, new THREE.MeshStandardMaterial({ color: 0x3d2c1e, roughness: 1 }));
    steel.into(group, this, new THREE.MeshStandardMaterial({ color: 0x7c7f80, roughness: 0.5, metalness: 0.4 }));
    embers.into(group, this, new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xd9561a }));
  }

  private buildCamp(group: THREE.Group, def: Extract<MissionMarker, { kind: 'camp' }>): void {
    if (def.open) return this.buildBivouac(group, def.at);
    const hides = new Pieces();
    const doors = new Pieces();
    const logs = new Pieces();
    const embers = new Pieces();
    def.at.forEach((p, i) => {
      const y = this.groundAt(p.x, p.z);
      if (def.cloth) this.pitchTent(hides, doors, logs, p, i * 1.1);
      else hides.add(new THREE.ConeGeometry(1.7, 2, 4, 1, true).rotateY(i * 1.1), p.x, y + 0.95, p.z);
      if (i % 2) return;
      this.layFire(logs, embers, p.x + 2.6, p.z + 1.2);
    });
    hides.into(
      group,
      this,
      new THREE.MeshStandardMaterial({
        color: def.cloth ? CAMP_CLOTH : 0x9a7f5b,
        roughness: 1,
        side: THREE.DoubleSide,
        flatShading: !def.cloth,
      }),
    );
    if (def.cloth) doors.into(group, this, new THREE.MeshStandardMaterial({ color: 0x241b15, roughness: 1 }));
    logs.into(group, this, new THREE.MeshStandardMaterial({ color: 0x33261b, roughness: 1 }));
    embers.into(group, this, new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xd9561a }));
  }

  private layFire(logs: Pieces, embers: Pieces, x: number, z: number): void {
    const ground = this.groundAt(x, z);
    for (let k = 0; k < 4; k++)
      logs.add(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 5).rotateZ(1.25).rotateY(k * 1.57), x, ground + 0.12, z);
    embers.add(new THREE.ConeGeometry(0.17, 0.5, 6), x, ground + 0.36, z);
  }

  /** The tents of an Inca army (`model/defs/fieldCamp.ts`), their men's lances stuck in the ground by each door. */
  private buildFieldCamp(group: THREE.Group, camp: FieldCamp): void {
    const cloth = new Pieces();
    const doors = new Pieces();
    const wood = new Pieces();
    const embers = new Pieces();
    camp.tents.forEach((tent, i) => {
      this.pitchTent(cloth, doors, wood, tent, tent.yaw);
      this.stickLances(wood, tent, i % 2 ? 1 : -1, i);
    });
    if (camp.chief) {
      this.pitchTent(cloth, doors, wood, camp.chief, camp.chief.yaw, CHIEFS_TENT);
      for (const side of [-1, 1]) this.stickLances(wood, camp.chief, side, side + 1, CHIEFS_TENT);
    }
    for (const { x, z } of camp.hearths) this.layFire(wood, embers, x, z);
    const fabric = { color: CAMP_CLOTH, roughness: 1, side: THREE.DoubleSide };
    cloth.into(group, this, new THREE.MeshStandardMaterial(fabric));
    doors.into(group, this, new THREE.MeshStandardMaterial({ color: 0x241b15, roughness: 1 }));
    wood.into(group, this, new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }));
    embers.into(group, this, new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xd9561a }));
  }

  /** A few lances by the door, on one side of it: plain shafts cut to a point, each leaning its own way. */
  private stickLances(wood: Pieces, tent: FieldTent, side: number, seed: number, { half } = CAMP_TENT): void {
    const [cos, sin] = [Math.cos(tent.yaw), Math.sin(tent.yaw)];
    for (let k = 0; k < 3; k++) {
      const across = side * (half.w * 0.75 + k * 0.32);
      const ahead = half.d + 0.55 + (k % 2) * 0.22;
      const x = tent.x + across * cos + ahead * sin;
      const z = tent.z - across * sin + ahead * cos;
      const lean = 0.05 + ((seed + k * 2) % 4) * 0.025;
      // The foot stands a little under the ground.
      const shaft = new THREE.CylinderGeometry(0.028, 0.035, 2.5, 5).translate(0, 1.2, 0);
      const point = new THREE.ConeGeometry(0.05, 0.32, 5).translate(0, 2.6, 0);
      for (const part of [shaft, point])
        wood.add(part.rotateZ(lean).rotateY(seed * 1.9 + k * 2.3), x, this.groundAt(x, z), z);
    }
  }

  /** One ridge tent, as the camp's buildings take it: cloth, door and the two poles that hold it. */
  private pitchTent(
    cloth: Pieces,
    doors: Pieces,
    wood: Pieces,
    p: { x: number; z: number },
    yaw: number,
    size: TentSize = CAMP_TENT,
  ): void {
    const y = this.groundAt(p.x, p.z);
    cloth.add(tentCloth(size).rotateY(yaw), p.x, y, p.z);
    cloth.add(tentFlap(size).rotateY(yaw), p.x, y, p.z);
    doors.add(tentDoor(size).rotateY(yaw), p.x, y, p.z);
    const height = size.ridge + 0.25;
    for (const end of [-1, 1]) {
      const pole = new THREE.CylinderGeometry(0.05, 0.05, height, 5);
      wood.add(pole.translate(0, height / 2, end * (size.half.d + 0.06)).rotateY(yaw), p.x, y, p.z);
    }
  }

  /** Keep a geometry or a material for `dispose`. */
  own<T extends THREE.BufferGeometry | THREE.Material>(resource: T): T {
    if (resource instanceof THREE.Material) this.materials.push(resource);
    else this.geometries.push(resource);
    return resource;
  }

  private geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material<T extends THREE.Material>(material: T): T {
    this.materials.push(material);
    return material;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of this.pouches ?? []) mesh.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.flow?.dispose();
    this.entries.length = 0;
  }
}
