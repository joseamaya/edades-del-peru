import * as THREE from 'three';
import type { Unit } from '../entities/Unit';
import { COMMANDERS, commanderById, hasFieldMarker } from '../model/defs/commanders';

const MAX_HEROES = Object.values(COMMANDERS).filter((commander) => hasFieldMarker(commander)).length;
const _dummy = new THREE.Object3D();

/** Zoom fraction of the map maximum above which only the gold ring remains (`CharacterLabels` follows it). */
export const HERO_DETAIL_ZOOM = 0.5;

/**
 * Field identity for the named characters: a gold ring on the ground, at every zoom. Close in, the nameplate
 * says who it is. Nothing stands in the world beside them: the old banner pole and crest had no bearer, so
 * they read as sticks gliding along in the air.
 */
export class HeroMarkers {
  readonly group = new THREE.Group();
  private readonly rings: THREE.InstancedMesh;

  constructor(scene: THREE.Scene) {
    this.group.name = 'hero-markers';
    // Per-instance geometry and material: a match disposes its own, so they must never be module-level.
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.95, 1.15, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      MAX_HEROES,
    );
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.count = 0;
    this.rings.frustumCulled = false;
    this.group.add(this.rings);
    scene.add(this.group);
  }

  /** Follow the player's living heroes and field commanders (Cáceres, Pizarro, Pumacahua). */
  sync(units: Iterable<Unit>): void {
    let count = 0;
    for (const unit of units) {
      if (count === MAX_HEROES) break;
      if (unit.dead || unit.owner !== 0 || !hasFieldMarker(commanderById(unit.tag))) continue;
      _dummy.position.set(unit.pos.x, unit.pos.y + 0.06, unit.pos.z);
      _dummy.updateMatrix();
      this.rings.setMatrixAt(count++, _dummy.matrix);
    }
    this.rings.count = count;
    this.rings.instanceMatrix.needsUpdate = true;
    this.group.visible = count > 0;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.rings.geometry.dispose();
    (this.rings.material as THREE.Material).dispose();
    this.rings.dispose();
  }
}
