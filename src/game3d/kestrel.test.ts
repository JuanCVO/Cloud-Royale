import assert from 'node:assert/strict';
import test from 'node:test';
import { SKIN_LIST } from '../../Skin/src/character/characterConfig';
import { createKestrel, createRivalModels } from './kestrel';

test('Kestrel 07 keeps its geometry and independent poses in a full room', () => {
  // Only texture painting needs a DOM. Exercise real Three.js geometry and skinning on the CPU.
  const context = new Proxy({ createLinearGradient: () => ({ addColorStop() {} }) }, {
    get(target, key) { return Reflect.get(target, key) ?? (() => {}); },
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true, value: { createElement: () => ({ getContext: () => context }) },
  });
  try {
    const local = createKestrel('arctic');
    const library = createRivalModels();
    const rivals = Array.from({ length: 29 }, (_, i) => library.create(SKIN_LIST[i % SKIN_LIST.length].id));
    try {
      assert.equal(new Set(rivals.map(r => r.root.geometry)).size, SKIN_LIST.length);
      assert.equal(new Set(rivals.map(r => r.root.skeleton)).size, 29);
      const { triangles } = local.rig.getStats();
      assert.ok(triangles > 0);
      for (const [i, rival] of rivals.entries()) {
        const mesh = rival.root;
        assert.equal(mesh.geometry.getAttribute('position').count, triangles * 3);
        mesh.position.set(30, 0, 10);
        mesh.scale.setScalar(1.35);
        for (const moving of [false, true]) {
          rival.animate(moving, i / 30);
          mesh.updateMatrixWorld(true);
          mesh.skeleton.update();
          mesh.computeBoundingBox();
          const box = mesh.boundingBox!;
          assert.ok(box.max.y > 1.65 && box.max.y < 2.15);
          assert.ok(box.min.y > -0.3 && box.min.y < 0.22);
        }
      }
    } finally {
      for (const rival of rivals) rival.dispose();
      library.dispose();
      local.dispose();
    }
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
