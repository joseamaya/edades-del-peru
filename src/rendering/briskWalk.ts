import * as THREE from 'three';

/** Name of the derived clip a rig on foot plays when the campaign pace takes it past a walk. */
export const BRISK_WALK_CLIP = 'Brisk_Walk_Loop';

/** Keys per cycle: a leg swing needs little more than the authored walk's own density. */
const SAMPLES = 32;
/** Share of the jog each part takes. Legs reach further; the trunk and the arms stay those of someone walking. */
const JOG_SHARE: readonly (readonly [RegExp, number])[] = [
  [/^(thigh|calf|foot|ball)_/, 0.5],
  [/^(upperarm|lowerarm)_/, 0.2],
  [/^spine_01$/, 0.3],
];

const nodeOf = (track: THREE.KeyframeTrack): string => track.name.slice(0, track.name.lastIndexOf('.'));

/** A quaternion track read at a share of its clip (0–1, wrapping). */
function reader(track: THREE.KeyframeTrack, duration: number): (share: number, out: THREE.Quaternion) => void {
  const sample = track.InterpolantFactoryMethodLinear(new Float32Array(4)) as THREE.Interpolant;
  return (share, out) => {
    out.fromArray(sample.evaluate((((share % 1) + 1) % 1) * duration) as unknown as number[]).normalize();
  };
}

/**
 * A brisk walk between the authored walk and the jog: at the campaign pace the plain walk has to run at more
 * than twice its cadence, and the jog reads as fleeing. It lasts one walk cycle; the jog's cycle is turned to
 * the phase where its thighs swing with the walk's, or the blend would cancel the stride. Legs bent further under
 * the walk's own pelvis hang clear of the ground: `groundClip` lowers it until a foot is down again.
 */
export function briskWalkClip(walk: THREE.AnimationClip, jog: THREE.AnimationClip): THREE.AnimationClip {
  const jogTracks = new Map(jog.tracks.map((t) => [t.name, t]));
  const a = new THREE.Quaternion();
  const b = new THREE.Quaternion();
  const thighs = walk.tracks
    .filter((t) => /^thigh_[lr]\.quaternion$/.test(t.name) && jogTracks.has(t.name))
    .map((t) => [reader(t, walk.duration), reader(jogTracks.get(t.name)!, jog.duration)] as const);
  let phase = 0;
  let best = Infinity;
  for (let s = 0; s < SAMPLES; s++) {
    let gap = 0;
    for (const [w, j] of thighs)
      for (let i = 0; i < SAMPLES; i++) {
        w(i / SAMPLES, a);
        j((i + s) / SAMPLES, b);
        gap += a.angleTo(b);
      }
    if (gap < best) {
      best = gap;
      phase = s / SAMPLES;
    }
  }
  const tracks = walk.tracks.map((track) => {
    const share = JOG_SHARE.find(([part]) => part.test(nodeOf(track)))?.[1];
    const other = jogTracks.get(track.name);
    if (share === undefined || !other || !track.name.endsWith('.quaternion')) return track;
    const w = reader(track, walk.duration);
    const j = reader(other, jog.duration);
    const times = new Float32Array(SAMPLES + 1);
    const values = new Float32Array((SAMPLES + 1) * 4);
    for (let i = 0; i <= SAMPLES; i++) {
      times[i] = (i / SAMPLES) * walk.duration;
      w(i / SAMPLES, a);
      j(i / SAMPLES + phase, b);
      a.slerp(b, share).toArray(values, i * 4);
    }
    return new THREE.QuaternionKeyframeTrack(track.name, times, values);
  });
  return new THREE.AnimationClip(BRISK_WALK_CLIP, walk.duration, tracks);
}

const FEET = /^(foot|ball)_[lr]$/;

/**
 * The clip with its pelvis moved up or down at every key so that the lower foot always touches the ground, at the
 * height where `walk` sets that same joint down. A walk has no moment in the air, whatever its legs were blended from.
 */
export function groundClip(
  root: THREE.Object3D,
  clip: THREE.AnimationClip,
  walk: THREE.AnimationClip,
): THREE.AnimationClip {
  const pelvis = root.getObjectByName('pelvis');
  const feet: THREE.Object3D[] = [];
  root.traverse((bone) => {
    if (FEET.test(bone.name)) feet.push(bone);
  });
  if (!pelvis?.parent || !feet.length) return clip;
  const mixer = new THREE.AnimationMixer(root);
  const at = new THREE.Vector3();
  const pose = (source: THREE.AnimationClip, share: number): number[] => {
    const action = mixer.clipAction(source);
    action.play();
    action.time = share * source.duration;
    mixer.update(0);
    root.updateMatrixWorld(true);
    return feet.map((foot) => root.worldToLocal(foot.getWorldPosition(at)).y);
  };
  const down = feet.map(() => Infinity);
  for (let i = 0; i < SAMPLES; i++) pose(walk, i / SAMPLES).forEach((y, f) => (down[f] = Math.min(down[f]!, y)));
  mixer.stopAllAction();

  const times = new Float32Array(SAMPLES + 1);
  const values = new Float32Array((SAMPLES + 1) * 3);
  for (let i = 0; i <= SAMPLES; i++) {
    // The last key closes the loop on the first.
    const clear = Math.min(...pose(clip, (i % SAMPLES) / SAMPLES).map((y, f) => y - down[f]!));
    root.worldToLocal(pelvis.getWorldPosition(at)).y -= clear;
    pelvis.parent.worldToLocal(root.localToWorld(at)).toArray(values, i * 3);
    times[i] = (i / SAMPLES) * clip.duration;
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  const track = new THREE.VectorKeyframeTrack('pelvis.position', times, values);
  const rest = clip.tracks.filter((t) => t.name !== track.name);
  return new THREE.AnimationClip(clip.name, clip.duration, [...rest, track]);
}

/**
 * The clip with both feet laid flat, as they were modelled: the source's idle stands on the balls of the feet, heels
 * three centimetres up. Only for a clip that never lifts a foot.
 */
export function levelFeet(root: THREE.Object3D, clip: THREE.AnimationClip): THREE.AnimationClip {
  let skeleton: THREE.Skeleton | undefined;
  root.traverse((o) => (skeleton ??= (o as THREE.SkinnedMesh).skeleton));
  if (!skeleton) return clip;
  const { bones, boneInverses } = skeleton;
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  const flat = new THREE.Quaternion();
  const held = new THREE.Quaternion();
  const up = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  const tracks: THREE.KeyframeTrack[] = [];
  for (const side of ['l', 'r']) {
    const i = bones.findIndex((bone) => bone.name === `foot_${side}`);
    const foot = bones[i];
    if (!foot?.parent) continue;
    // Which way the modelled sole faces up, as the foot bone sees it.
    const sole = upright.clone().transformDirection(boneInverses[i]!);
    const times = new Float32Array(SAMPLES + 1);
    const values = new Float32Array((SAMPLES + 1) * 4);
    for (let s = 0; s <= SAMPLES; s++) {
      action.time = ((s % SAMPLES) / SAMPLES) * clip.duration;
      mixer.update(0);
      root.updateMatrixWorld(true);
      foot.getWorldQuaternion(held);
      flat.setFromUnitVectors(up.copy(sole).applyQuaternion(held), upright).multiply(held);
      foot.parent
        .getWorldQuaternion(held)
        .invert()
        .multiply(flat)
        .toArray(values, s * 4);
      times[s] = (s / SAMPLES) * clip.duration;
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${foot.name}.quaternion`, times, values));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  const names = new Set(tracks.map((track) => track.name));
  const rest = clip.tracks.filter((track) => !names.has(track.name));
  return new THREE.AnimationClip(clip.name, clip.duration, [...rest, ...tracks]);
}
