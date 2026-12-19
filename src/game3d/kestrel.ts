import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKIN_LIST } from '../../Skin/src/character/characterConfig';
import { createCharacterMaterials } from '../../Skin/src/character/materials';
import { createCharacterRig } from '../../Skin/src/character/createCharacterRig';
import { evaluateCharacterPose } from '../../Skin/src/character/animationMath';

export function paletteFor(id: string) {
  return SKIN_LIST.find(s => s.id === id) ?? SKIN_LIST[0];
}

// Keep the original materials, proportions and joints in the wardrobe and on the local player.
export function createKestrel(skinId: string) {
  const materials = createCharacterMaterials(paletteFor(skinId), 2);
  const rig = createCharacterRig(materials);
  rig.setHelmet('recon');
  rig.setBackpack('thruster');
  rig.setWeapon('none');
  rig.applyPose(evaluateCharacterPose('idle', 'none', 0), 0, true);
  return {
    rig, materials, root: rig.root,
    animate(moving: boolean, time: number, dt: number) {
      rig.applyPose(evaluateCharacterPose(moving ? 'run' : 'idle', 'none', time), dt);
    },
    flash(value: number) {
      materials.armorPrimary.emissive.setRGB(value, 0.05 * value, 0.03 * value);
    },
    dispose() {
      rig.dispose();
      materials.dispose();
    },
  };
}

// Remote players share four geometries. Each visible part follows its original joint,
// with its material color baked into the vertices for a single draw per rival.
export function createRivalModels() {
  const source = createKestrel('arctic');
  const geometries = new Map<string, THREE.BufferGeometry>();
  const joints: THREE.Object3D[] = [];
  const parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  source.root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh) || !node.parent) return;
    if (!joints.includes(node.parent)) joints.push(node.parent);
    parts.push(node);
  });

  function geometryFor(id: string) {
    const existing = geometries.get(id);
    if (existing) return existing;
    source.materials.applyPalette(paletteFor(id));
    const pieces = parts.map(part => {
      part.updateMatrix();
      const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      g.applyMatrix4(part.matrix);
      const count = g.getAttribute('position').count;
      const color = part.material.color.clone().add(part.material.emissive.clone().multiplyScalar(0.55));
      const colors = new Float32Array(count * 3);
      const indices = new Uint16Array(count * 4);
      const weights = new Float32Array(count * 4);
      const joint = joints.indexOf(part.parent!);
      for (let i = 0; i < count; i++) {
        color.toArray(colors, i * 3);
        indices[4 * i] = joint;
        weights[4 * i] = 1;
      }
      g.deleteAttribute('uv');
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
      return g;
    });
    const geometry = mergeGeometries(pieces);
    geometries.set(id, geometry);
    return geometry;
  }

  return {
    create(id: string) {
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 });
      const root = new THREE.SkinnedMesh(geometryFor(id), material);
      const bones = joints.map(() => new THREE.Bone());
      for (const bone of bones) {
        bone.matrixAutoUpdate = false;
        root.add(bone);
      }
      const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
      root.bind(skeleton, new THREE.Matrix4());
      root.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5);

      function animate(moving: boolean, time: number) {
        source.rig.applyPose(evaluateCharacterPose(moving ? 'run' : 'idle', 'none', time), 0, true);
        source.root.updateMatrixWorld();
        for (const [i, joint] of joints.entries()) {
          bones[i].matrix.copy(joint.matrixWorld);
          bones[i].matrixWorldNeedsUpdate = true;
        }
      }
      animate(false, 0);
      return {
        root, animate,
        flash(value: number) { material.emissive.setRGB(value, 0.05 * value, 0.03 * value); },
        dispose() { skeleton.dispose(); material.dispose(); },
      };
    },
    dispose() {
      source.dispose();
      geometries.forEach(geo => geo.dispose());
      geometries.clear();
    },
  };
}
