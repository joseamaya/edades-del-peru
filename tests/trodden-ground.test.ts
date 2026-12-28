import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { naturalFootpath, naturalGround, setNaturalLook } from '../src/rendering/naturalLook';
import { layerDensity } from '../src/rendering/terrainLayers';
import { doorstep, pathStroke, pieceStrokes, TroddenGround, yardStrokes } from '../src/rendering/TroddenGround';

const dry = () => false;
const ground = (wet: (x: number, z: number) => boolean = dry) => new TroddenGround(64, wet, 256);
const HOUSE = { x: 32, z: 32 };
const HALF = { x: 2, z: 2 };

describe('trodden ground', () => {
  it('bares the yard before the door and leaves the back almost untouched', () => {
    const g = ground();
    g.set('house', yardStrokes(HOUSE, HALF, 0));
    expect(g.at(32, 35).trodden).toBeGreaterThan(0.9);
    expect(g.at(32, 29).trodden).toBeLessThan(0.45);
    expect(g.at(32, 27).trodden).toBe(0);
  });

  it('turns the yard with the model, which faces +Z before its yaw', () => {
    const g = ground();
    g.set('house', yardStrokes(HOUSE, HALF, Math.PI / 2));
    const door = doorstep(HOUSE, HALF.z, Math.PI / 2);
    expect(door.x).toBeGreaterThan(HOUSE.x + HALF.z);
    expect(g.at(35, 32).trodden).toBeGreaterThan(0.9);
    expect(g.at(29, 32).trodden).toBeLessThan(0.45);
  });

  it('leaves no halo behind a monument', () => {
    const g = ground();
    g.set('pyramid', yardStrokes(HOUSE, { x: 12, z: 10 }, 0));
    expect(g.at(32, 21.5).trodden).toBe(0);
    expect(g.at(19.5, 32).trodden).toBe(0);
    expect(g.at(32, 43).trodden).toBeGreaterThan(0.9);
  });

  it('takes away only the marks of the building that goes', () => {
    const both = ground();
    const alone = ground();
    const track = [pathStroke([HOUSE, { x: 50, z: 40 }], 2, 0.8)];
    alone.set('track', track);
    both.set('track', track);
    both.set('house', yardStrokes(HOUSE, HALF, 0));
    both.set('house', []);
    expect(both.texture.image.data).toEqual(alone.texture.image.data);
  });

  it('marks no water, and tells turned soil from packed earth', () => {
    const g = ground((x) => x > 32);
    g.set('anden', pieceStrokes('terrace', HOUSE, HALF, 0));
    expect(g.at(31, 32).tilled).toBeGreaterThan(0.8);
    expect(g.at(31, 32).trodden).toBe(0);
    expect(g.at(33, 32).tilled).toBe(0);
  });
});

describe('natural ground', () => {
  afterEach(() => setNaturalLook(false));

  it('gives an earth to every mission lit naturally, and none to the rest', () => {
    for (const { id, atmosphere } of MISSIONS) {
      const earths = atmosphere?.naturalLight?.ground;
      expect(!!earths, id).toBe(!!atmosphere?.naturalLight);
      if (!earths) continue;
      const light = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l;
      expect(light(earths.trodden), id).toBeGreaterThan(light(earths.tilled));
    }
  });

  it('forgets the earths when the look goes off', () => {
    setNaturalLook(true, { trodden: '#a08560', tilled: '#5f4930' });
    expect(naturalGround()?.tilled).toBe('#5f4930');
    expect(naturalFootpath()).toBeTypeOf('number');
    setNaturalLook(false, { trodden: '#a08560', tilled: '#5f4930' });
    expect(naturalGround()).toBeNull();
    expect(naturalFootpath()).toBeUndefined();
  });

  it('lays cobbles finer than turf from the high puna', () => {
    expect(layerDensity('river_cobbles')).toBeGreaterThan(layerDensity('puna_grass') * 2);
  });
});
