import { describe, expect, it, vi } from 'vitest';
import { Unit } from '../src/entities/Unit';
import { Building } from '../src/entities/Building';
import { BuildingKind, Era, UnitKind } from '../src/core/types';
import { Projectile } from '../src/entities/Projectile';
import { Vec3 } from '../src/sim/Vec3';
import { ResourceNode } from '../src/entities/ResourceNode';

const noBuildContext = {} as never;

describe('headless simulation entities', () => {
  it('keeps an authored quarry’s drawn size across a save', () => {
    const quarry = new ResourceNode('well', 3, 4, 300);
    quarry.scale = 2.4;
    const save = quarry.toSave();
    expect(save.scale).toBe(2.4);
    const loaded = new ResourceNode('well', save.x, save.z, save.amount);
    loaded.applySave(save);
    expect(loaded.scale).toBe(2.4);
    // The scattered stone stays at its usual size and writes nothing extra.
    expect(new ResourceNode('well', 0, 0, 100).toSave().scale).toBeUndefined();
  });

  it('keeps a cane brake’s plant and a grove tree’s species across a save', () => {
    const brake = new ResourceNode('tree', 5, 6, 120);
    brake.reed = 'totora';
    const tree = new ResourceNode('tree', 7, 8, 180);
    tree.variant = 'sauce';
    for (const node of [brake, tree]) {
      const save = node.toSave();
      const loaded = new ResourceNode('tree', save.x, save.z, save.amount);
      loaded.applySave(save);
      expect(loaded.reed).toBe(node.reed);
      expect(loaded.variant).toBe(node.variant);
    }
    expect(new ResourceNode('tree', 0, 0, 100).toSave()).not.toHaveProperty('reed');
  });

  it('takes a named commander gender over the unit-id split', () => {
    const manco = new Unit(UnitKind.SOLDIER, 0, Era.TAHUANTINSUYO, noBuildContext, 2);
    expect(manco.gender).toBe('female');
    manco.tag = 'manco_capac';
    expect(manco.gender).toBe('male');
    const ocllo = new Unit(UnitKind.WORKER, 0, Era.TAHUANTINSUYO, noBuildContext, 3);
    expect(ocllo.gender).toBe('male');
    ocllo.tag = 'mama_ocllo';
    expect(ocllo.gender).toBe('female');
  });

  it('creates and updates a unit without a view or DOM', () => {
    const unit = new Unit(UnitKind.WORKER, 0, Era.FORMATIVE, noBuildContext);
    expect(unit.view).toBeNull();
    expect(unit.unitView).toBeNull();
    unit.setContext({
      getHeight: () => 0,
      findPath: () => [],
      findApproachPath: () => [],
      reachableToNode: () => false,
      isWalkable: () => true,
      isWater: () => false,
      nearestWalkable: () => null,
      unitsNear: () => [],
      enemiesNear: () => [],
      entitiesById: new Map(),
      resourceNodes: new Map(),
      buildings: new Map(),
      resolveDamage: () => {},
      spawnProjectile: () => {},
      particles: null,
      players: [],
      getPlayer: () => ({}) as never,
      event: () => {},
      gather: () => {},
      recordHarvest: () => {},
      worldSize: 128,
      period: 0,
      unitSpawn: () => false,
      techComplete: () => {},
    });
    expect(() => unit.update(1 / 60, 0)).not.toThrow();
    unit.takeDamage(unit.maxHp + 1);
    expect(unit.dead).toBe(true);
  });

  it('advances a projectile without a renderer', () => {
    const projectile = new Projectile({
      from: new Vec3(),
      target: new Vec3(1, 0, 0),
      speed: 1,
      damage: 1,
      kind: 'arrow',
      owner: 0,
    });
    projectile.update(2);
    expect(projectile.dead).toBe(true);
  });

  it('depletes a resource node without a view', () => {
    const node = new ResourceNode('tree', 3, 4, 10);
    node.subtract(10);
    expect(node.depleted).toBe(true);
    expect(node.dead).toBe(true);
  });

  it('runs a building production queue without a view', () => {
    const spawn = vi.fn(() => true);
    const building = new Building(BuildingKind.CENTER, 0, Era.FORMATIVE);
    expect(building.view).toBeNull();
    building.ctx = { players: [{ id: 0, bonus: { training: 0 } }], unitSpawn: spawn };
    building.constructionComplete = true;
    building.productionQueue.push({ unit: UnitKind.WORKER, progress: 0 });
    expect(() => building.update(100, 0)).not.toThrow();
    expect(spawn).toHaveBeenCalled();
  });
});
