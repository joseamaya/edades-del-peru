import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import meleeClipsUrl from '../assets/models/melee_clips.glb?url';

/** Blows with their recovery, and what a man does between them. */
export const SWINGS = ['Swing_A', 'Swing_B', 'Sword_Regular_C'] as const;
export const GUARD = 'Idle_Shield_Loop';
export const PARRY = 'Sword_Block';

let pack: Promise<readonly THREE.AnimationClip[]> | null = null;

/** The shared combat clips (Quaternius, Universal Animation Library 2, CC0), on the figures' own skeleton. */
export function loadMeleeClips(): Promise<readonly THREE.AnimationClip[]> {
  pack ??= new GLTFLoader()
    .loadAsync(meleeClipsUrl)
    .then((gltf) => gltf.animations)
    .catch((err: unknown) => {
      console.warn('[models] no combat clips:', err);
      return [];
    });
  return pack;
}

/** Two clips played one after the other, as one. */
function joined(name: string, first: THREE.AnimationClip, second: THREE.AnimationClip): THREE.AnimationClip {
  const tail = new Map(second.tracks.map((track) => [track.name, track]));
  const tracks = first.tracks.map((track) => {
    const next = tail.get(track.name);
    if (!next) return track;
    const out = track.clone();
    const size = track.getValueSize();
    // The second clip opens on the pose the first ends in: that key is dropped.
    out.times = new Float32Array([...track.times, ...Array.from(next.times.slice(1), (t) => t + first.duration)]);
    out.values = new Float32Array([...track.values, ...next.values.slice(size)]);
    return out;
  });
  return new THREE.AnimationClip(name, first.duration + second.duration, tracks);
}

export function addMeleeClips(into: Map<string, THREE.AnimationClip>, clips: readonly THREE.AnimationClip[]): void {
  const first = into.get('Sword_Regular_A');
  const by = new Map(clips.map((clip) => [clip.name, clip]));
  const [aRec, b, bRec] = ['Sword_Regular_A_Rec', 'Sword_Regular_B', 'Sword_Regular_B_Rec'].map((n) => by.get(n));
  if (!first || !aRec || !b || !bRec) return;
  for (const clip of clips) into.set(clip.name, clip);
  into.set('Swing_A', joined('Swing_A', first, aRec));
  into.set('Swing_B', joined('Swing_B', b, bRec));
}
