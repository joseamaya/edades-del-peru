import * as THREE from 'three';
import type { RigInstance } from './RigInstance';
import { createRigPose, type RigPose } from './rigPose';
import { raisedForearm } from './handGrip';

/** How a lord is held this frame: seated on a litter, or down before another. */
export interface CourtPose {
  /** 0 standing .. 1 seated. */
  seated: number;
  /** Height of the seat over the ground, in world metres. */
  seatHeight: number;
  /** 0 standing .. 1 on the knees with the body bowed to the ground. */
  prostrate: number;
  /** 0 standing .. 1 sitting on the ground with the knees drawn up. */
  squat?: number;
  /** 0 standing .. 1 on the knees with the body upright and the hands before it. */
  kneel?: number;
}

const BONES = [
  'thigh_l',
  'thigh_r',
  'calf_l',
  'calf_r',
  'spine_01',
  'spine_02',
  'spine_03',
  'upperarm_l',
  'upperarm_r',
  'lowerarm_l',
  'lowerarm_r',
  'hand_l',
  'hand_r',
] as const;

/** Length of the thigh as a share of the hip's height: how far the hips drop when the knees touch the ground. */
const KNEEL_DROP = 0.5;

/** How far the hips drop, as a share of their height, when the body sits on the ground. */
const SQUAT_DROP = 0.8;

/** Seats or bows a rig on top of its idle clip. Presentation only. */
export class CourtPoser {
  private readonly pose: RigPose;
  private readonly hip: number;

  constructor(private readonly rig: RigInstance) {
    this.pose = createRigPose(rig, BONES);
    const pelvis = rig.root.getObjectByName('pelvis');
    let hip = 0.95;
    if (pelvis) {
      rig.root.updateMatrixWorld(true);
      hip = rig.root.worldToLocal(pelvis.getWorldPosition(new THREE.Vector3())).y;
    }
    this.hip = hip;
  }

  reset(): void {
    this.pose.reset();
  }

  /**
   * Turn the joints. `scale` is the world size of one of the rig's metres. Returns how far the figure goes up (or
   * down) from where it stands, in world metres: the rig's root is the unit's own group, which is placed after this.
   */
  apply(court: CourtPose, scale: number): number {
    const { seated, prostrate, squat = 0, kneel = 0 } = court;
    const { pose } = this;
    for (const side of ['l', 'r'] as const) {
      const out = side === 'l' ? 1 : -1;
      pose.turn(`thigh_${side}`, 'z', 9 * out * seated);
      pose.turn(`thigh_${side}`, 'x', -96 * seated - 42 * prostrate - 118 * squat - 14 * kneel);
      pose.turn(`calf_${side}`, 'x', 96 * seated + 128 * prostrate + 138 * squat + 104 * kneel);
      pose.turn(`upperarm_${side}`, 'x', -24 * seated - 78 * prostrate - 46 * squat + 4 * kneel);
      // A lord whose clips raise his arms on a weapon would sit with both fists at his face.
      const raised = this.rig.raisedArms?.includes(side) ? raisedForearm(side) * Math.max(seated, squat, kneel) : 0;
      pose.turn(`lowerarm_${side}`, 'x', raised - 30 * seated - 18 * prostrate - 38 * squat - 34 * kneel);
      pose.turn(`upperarm_${side}`, 'z', -16 * out * seated);
      // Seated, the palms go down on the knees: with the forearm forward, its own axis is z.
      pose.turn(`lowerarm_${side}`, 'z', 40 * out * seated);
      pose.turn(`hand_${side}`, 'z', 45 * out * seated);
    }
    for (const spine of ['spine_01', 'spine_02', 'spine_03'])
      pose.turn(spine, 'x', 19 * prostrate + 7 * squat + 5 * kneel);
    const seatLift = court.seatHeight / scale + 0.1 - this.hip;
    return (seated * seatLift - this.hip * ((prostrate + kneel) * KNEEL_DROP + squat * SQUAT_DROP)) * scale;
  }
}
