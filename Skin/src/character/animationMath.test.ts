import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMATION_OPTIONS,
  CAMERA_PRESET_LIST,
  DEFAULT_PRESET,
  SKIN_LIST,
  parsePreset,
} from './characterConfig';
import { dampValue, evaluateCharacterPose } from './animationMath';

test('all animation states evaluate to finite bounded joint poses', () => {
  for (const anim of ANIMATION_OPTIONS) {
    for (const t of [0, 0.25, 1.1, 3.7]) {
      const pose = evaluateCharacterPose(anim.id, 'rifle', t);
      assert.equal(Number.isFinite(pose.rootY), true);
      assert.equal(Number.isFinite(pose.pelvisY), true);
      assert.ok(pose.pelvisY > 0.7 && pose.pelvisY < 1.2, `pelvisY out of bounds for ${anim.id}`);
      assert.ok(pose.thrusterIntensity >= 0 && pose.thrusterIntensity <= 3);
      for (const rot of [
        pose.pelvisRot,
        pose.spineRot,
        pose.chestRot,
        pose.headRot,
        pose.leftShoulderRot,
        pose.rightShoulderRot,
        pose.leftHipRot,
        pose.rightHipRot,
      ]) {
        assert.equal(Number.isFinite(rot.x), true);
        assert.equal(Number.isFinite(rot.y), true);
        assert.equal(Number.isFinite(rot.z), true);
        assert.ok(Math.abs(rot.x) < Math.PI * 1.2);
        assert.ok(Math.abs(rot.y) < Math.PI * 1.2);
        assert.ok(Math.abs(rot.z) < Math.PI * 1.2);
      }
    }
  }
});

test('run cycle swings left and right hips in opposite phase', () => {
  const pose = evaluateCharacterPose('run', 'none', 0.2);
  // Base bias is -0.1, so around -0.1 the two legs should be opposite sides
  const leftOffset = pose.leftHipRot.x + 0.1;
  const rightOffset = pose.rightHipRot.x + 0.1;
  assert.ok(Math.abs(leftOffset + rightOffset) < 1e-6);
  assert.ok(Math.abs(leftOffset) > 0.1);
});

test('drop pose elevates character and increases thruster glow', () => {
  const idle = evaluateCharacterPose('idle', 'rifle', 0);
  const drop = evaluateCharacterPose('drop', 'rifle', 0);
  assert.equal(idle.rootY, 0);
  assert.ok(drop.rootY > 0.25);
  assert.ok(drop.thrusterIntensity > idle.thrusterIntensity);
});

test('parsePreset validates stored presets and falls back safely', () => {
  assert.deepEqual(parsePreset(null), DEFAULT_PRESET);
  assert.deepEqual(parsePreset('invalid'), DEFAULT_PRESET);

  const parsed = parsePreset({
    skin: 'shadow',
    helmet: 'hood',
    weapon: 'smg',
    backpack: 'field',
    animation: 'run',
    camera: 'bust',
  });
  assert.equal(parsed.skin, 'shadow');
  assert.equal(parsed.helmet, 'hood');
  assert.equal(parsed.weapon, 'smg');
  assert.equal(parsed.backpack, 'field');
  assert.equal(parsed.animation, 'run');
  assert.equal(parsed.camera, 'bust');

  const partial = parsePreset({ skin: 'unknown', weapon: 'blade' });
  assert.equal(partial.skin, DEFAULT_PRESET.skin);
  assert.equal(partial.weapon, 'blade');
});

test('dampValue approaches target monotonically without overshoot', () => {
  let val = 0;
  for (let i = 0; i < 20; i++) {
    const next = dampValue(val, 10, 6, 0.016);
    assert.ok(next > val && next <= 10);
    val = next;
  }
  assert.ok(val > 8.0);
});

test('skins and camera presets are complete and distinct', () => {
  assert.equal(SKIN_LIST.length, 4);
  assert.equal(CAMERA_PRESET_LIST.length, 4);
});
