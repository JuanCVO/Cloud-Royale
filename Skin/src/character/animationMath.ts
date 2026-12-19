import type { AnimationId, WeaponId } from './characterConfig';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CharacterPose {
  rootY: number;
  rootRotY: number;
  pelvisY: number;
  pelvisRot: Vec3Tuple;
  spineRot: Vec3Tuple;
  chestRot: Vec3Tuple;
  headRot: Vec3Tuple;
  leftShoulderRot: Vec3Tuple;
  leftElbowRot: Vec3Tuple;
  rightShoulderRot: Vec3Tuple;
  rightElbowRot: Vec3Tuple;
  leftHipRot: Vec3Tuple;
  leftKneeRot: Vec3Tuple;
  leftAnkleRot: Vec3Tuple;
  rightHipRot: Vec3Tuple;
  rightKneeRot: Vec3Tuple;
  rightAnkleRot: Vec3Tuple;
  thrusterIntensity: number;
  scarfSway: number;
}

function v(x = 0, y = 0, z = 0): Vec3Tuple {
  return { x, y, z };
}

/**
 * Pure deterministic procedural pose evaluator for the Battle Royale character rig.
 * Returns target local Euler rotations (radians) and root height offsets for a given
 * animation state, equipped weapon type, and elapsed time (seconds).
 */
export function evaluateCharacterPose(
  animation: AnimationId,
  weapon: WeaponId,
  time: number,
): CharacterPose {
  const hasTwoHanded = weapon === 'rifle' || weapon === 'smg';
  const hasBlade = weapon === 'blade';

  switch (animation) {
    case 'idle': {
      const breath = Math.sin(time * 2.1);
      const sway = Math.sin(time * 1.05);
      const headScan = Math.sin(time * 0.65) * 0.14;

      return {
        rootY: 0,
        rootRotY: 0.16,
        pelvisY: 0.95 + breath * 0.007,
        pelvisRot: v(0.02, -0.18, 0.012 * sway),
        spineRot: v(0.03 + breath * 0.014, 0.1, -0.01 * sway),
        chestRot: v(0.02 + breath * 0.018, 0.08, 0),
        headRot: v(-0.01 + breath * 0.012, headScan, 0.02 * sway),
        leftShoulderRot: hasTwoHanded
          ? v(-0.44 + breath * 0.018, 0.36, 0.16)
          : v(0.06 + sway * 0.03, 0.08, 0.16),
        leftElbowRot: hasTwoHanded
          ? v(-1.12, 0.44, 0)
          : v(-0.28 + breath * 0.02, 0, 0),
        rightShoulderRot: hasTwoHanded
          ? v(-0.34 + breath * 0.018, -0.14, -0.18)
          : hasBlade
            ? v(-0.22 + breath * 0.025, -0.12, -0.24)
            : v(0.05 - sway * 0.03, -0.08, -0.16),
        rightElbowRot: hasTwoHanded
          ? v(-1.02, -0.48, 0)
          : hasBlade
            ? v(-0.72 + breath * 0.02, -0.15, 0)
            : v(-0.26 + breath * 0.02, 0, 0),
        leftHipRot: v(-0.1, 0.16, -0.085),
        leftKneeRot: v(0.16, 0, 0),
        leftAnkleRot: v(-0.06, 0, 0.085),
        rightHipRot: v(0.1, -0.14, 0.085),
        rightKneeRot: v(0.1, 0, 0),
        rightAnkleRot: v(-0.2, 0, -0.085),
        thrusterIntensity: 0.45 + 0.1 * Math.sin(time * 3.5),
        scarfSway: Math.sin(time * 1.9) * 0.06,
      };
    }

    case 'run': {
      const freq = 7.4;
      const phase = time * freq;
      const strideL = Math.sin(phase);
      const strideR = Math.sin(phase + Math.PI);
      const bounce = Math.abs(Math.cos(phase)) * 0.065;

      const leftKnee = Math.max(0.08, -Math.cos(phase) * 0.72 + 0.45);
      const rightKnee = Math.max(0.08, -Math.cos(phase + Math.PI) * 0.72 + 0.45);

      return {
        rootY: 0,
        rootRotY: 0,
        pelvisY: 0.9 + bounce,
        pelvisRot: v(0.14, strideL * 0.14, strideL * 0.05),
        spineRot: v(0.18, -strideL * 0.14, -strideL * 0.04),
        chestRot: v(0.08, -strideL * 0.1, 0),
        headRot: v(-0.22, strideL * 0.06, 0),
        leftShoulderRot: hasTwoHanded
          ? v(-0.56 + strideR * 0.12, 0.44, 0.14)
          : v(strideR * 0.68, 0.06, 0.16),
        leftElbowRot: hasTwoHanded
          ? v(-1.18, 0.48, 0)
          : v(-0.95 - Math.max(0, strideR) * 0.35, 0, 0),
        rightShoulderRot: hasTwoHanded
          ? v(-0.44 + strideL * 0.1, -0.2, -0.22)
          : v(strideL * 0.68, -0.06, -0.16),
        rightElbowRot: hasTwoHanded
          ? v(-1.08, -0.52, 0)
          : v(-0.95 - Math.max(0, strideL) * 0.35, 0, 0),
        leftHipRot: v(strideL * 0.66 - 0.1, 0, -0.04),
        leftKneeRot: v(leftKnee, 0, 0),
        leftAnkleRot: v(-leftKnee * 0.45 + 0.12, 0, 0.04),
        rightHipRot: v(strideR * 0.66 - 0.1, 0, 0.04),
        rightKneeRot: v(rightKnee, 0, 0),
        rightAnkleRot: v(-rightKnee * 0.45 + 0.12, 0, -0.04),
        thrusterIntensity: 0.8 + 0.15 * Math.sin(phase * 2),
        scarfSway: 0.24 + Math.sin(phase) * 0.12,
      };
    }

    case 'aim': {
      const micro = Math.sin(time * 2.6) * 0.012;
      return {
        rootY: 0,
        rootRotY: 0.34,
        pelvisY: 0.86 + micro * 0.4,
        pelvisRot: v(0.08, -0.22, 0),
        spineRot: v(0.12, -0.12, 0),
        chestRot: v(0.06, -0.08, 0),
        headRot: v(-0.12, 0.34, -0.06),
        leftShoulderRot: hasTwoHanded
          ? v(-0.84 + micro, 0.42, 0.12)
          : v(-0.65, 0.3, 0.22),
        leftElbowRot: hasTwoHanded
          ? v(-0.88, 0.46, 0)
          : v(-1.1, 0, 0),
        rightShoulderRot: hasTwoHanded
          ? v(-0.82 + micro, 0.04, -0.14)
          : hasBlade
            ? v(-0.78, -0.18, -0.3)
            : v(-0.82, -0.08, -0.18),
        rightElbowRot: hasTwoHanded
          ? v(-0.78, -0.12, 0)
          : hasBlade
            ? v(-0.92, 0.18, 0)
            : v(-0.78, 0, 0),
        leftHipRot: v(-0.34, 0.18, -0.1),
        leftKneeRot: v(0.56, 0, 0),
        leftAnkleRot: v(-0.24, 0, 0.09),
        rightHipRot: v(0.16, -0.22, 0.1),
        rightKneeRot: v(0.36, 0, 0),
        rightAnkleRot: v(-0.48, 0, -0.09),
        thrusterIntensity: 0.55,
        scarfSway: Math.sin(time * 2.2) * 0.04,
      };
    }

    case 'drop': {
      const hover = Math.sin(time * 3.4) * 0.055;
      const bank = Math.sin(time * 1.7) * 0.08;
      return {
        rootY: 0.36 + hover,
        rootRotY: bank,
        pelvisY: 0.94,
        pelvisRot: v(0.26, 0, bank * 0.6),
        spineRot: v(0.16, 0, 0),
        chestRot: v(0.12, 0, 0),
        headRot: v(-0.38, Math.sin(time * 1.2) * 0.12, 0),
        leftShoulderRot: v(-0.45, 0.2, 0.68 + Math.sin(time * 4.5) * 0.05),
        leftElbowRot: v(-0.55, 0, 0),
        rightShoulderRot: hasTwoHanded
          ? v(-0.68, -0.15, -0.35)
          : v(-0.45, -0.2, -0.68 - Math.sin(time * 4.5) * 0.05),
        rightElbowRot: hasTwoHanded ? v(-0.85, 0, 0) : v(-0.55, 0, 0),
        leftHipRot: v(-0.42 + Math.sin(time * 3.8) * 0.05, 0.12, 0.16),
        leftKneeRot: v(0.72, 0, 0),
        leftAnkleRot: v(0.28, 0, 0),
        rightHipRot: v(-0.18 - Math.sin(time * 3.8) * 0.05, -0.12, -0.16),
        rightKneeRot: v(0.54, 0, 0),
        rightAnkleRot: v(0.32, 0, 0),
        thrusterIntensity: 1.85 + 0.35 * Math.sin(time * 18),
        scarfSway: 0.45 + Math.sin(time * 11) * 0.16,
      };
    }

    case 'victory': {
      const groove = Math.sin(time * 2.8);
      const lift = Math.sin(time * 1.4) * 0.06;
      return {
        rootY: 0,
        rootRotY: -0.12 + Math.sin(time * 0.9) * 0.06,
        pelvisY: 0.97 + Math.abs(groove) * 0.012,
        pelvisRot: v(-0.04, 0.12, groove * 0.025),
        spineRot: v(-0.06, -0.06, -groove * 0.02),
        chestRot: v(-0.05, -0.06, 0),
        headRot: v(-0.08 + lift * 0.5, 0.14 + Math.sin(time * 1.1) * 0.1, 0.04),
        leftShoulderRot: v(-0.18, 0.14, 0.34),
        leftElbowRot: v(-0.82, 0.35, 0),
        rightShoulderRot: v(-2.05 + lift, -0.12, -0.32),
        rightElbowRot: v(-0.48 + lift, 0, 0),
        leftHipRot: v(-0.12, 0.18, 0.09),
        leftKneeRot: v(0.16, 0, 0),
        leftAnkleRot: v(-0.04, 0, -0.06),
        rightHipRot: v(0.08, -0.16, -0.08),
        rightKneeRot: v(0.08, 0, 0),
        rightAnkleRot: v(-0.16, 0, 0.06),
        thrusterIntensity: 1.0 + 0.25 * Math.sin(time * 5),
        scarfSway: Math.sin(time * 2.5) * 0.09,
      };
    }
  }
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
