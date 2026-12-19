import * as THREE from 'three';
import type { BackpackId, HelmetId, WeaponId } from './characterConfig';
import { dampValue, type CharacterPose } from './animationMath';
import type { CharacterMaterialSet } from './materials';
import {
  buildAssaultRifle,
  buildCompactSmg,
  buildFieldBackpack,
  buildTacticalBlade,
  buildThrusterBackpack,
} from './createEquipment';
import {
  buildOpenHeadGoggles,
  buildReconHelmet,
  buildTacticalHood,
} from './createHeadgear';

export interface CharacterMeshStats {
  triangles: number;
  vertices: number;
  meshes: number;
}

export interface CharacterRigHandle {
  root: THREE.Group;
  setHelmet: (helmet: HelmetId) => void;
  setWeapon: (weapon: WeaponId) => void;
  setBackpack: (backpack: BackpackId) => void;
  applyPose: (pose: CharacterPose, dt: number, instant?: boolean) => void;
  getStats: () => CharacterMeshStats;
  dispose: () => void;
}

function createBeveledPlate(
  points: Array<[number, number]>,
  depth: number,
  bevel = 0.01,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function dampEuler(
  euler: THREE.Euler,
  target: { x: number; y: number; z: number },
  lambda: number,
  dt: number,
  instant: boolean,
) {
  if (instant) {
    euler.set(target.x, target.y, target.z);
  } else {
    euler.x = dampValue(euler.x, target.x, lambda, dt);
    euler.y = dampValue(euler.y, target.y, lambda, dt);
    euler.z = dampValue(euler.z, target.z, lambda, dt);
  }
}

export function createCharacterRig(
  mats: CharacterMaterialSet,
): CharacterRigHandle {
  const root = new THREE.Group();
  root.name = 'Kestrel07_Character';

  // === PELVIS & TACTICAL UTILITY BELT (y = 0.96) ===
  const pelvis = new THREE.Group();
  pelvis.name = 'Joint_Pelvis';
  pelvis.position.set(0, 0.96, 0);
  root.add(pelvis);

  // Core sculpted pelvis block
  const pelvisGeo = createBeveledPlate(
    [
      [-0.145, 0.055],
      [0.145, 0.055],
      [0.118, -0.075],
      [0.055, -0.105],
      [-0.055, -0.105],
      [-0.118, -0.075],
    ],
    0.165,
    0.016,
  );
  addMesh(pelvis, pelvisGeo, mats.undersuit, [0, -0.01, 0]);

  // Front armored codpiece plate
  const codGeo = createBeveledPlate(
    [
      [-0.068, 0.048],
      [0.068, 0.048],
      [0.046, -0.065],
      [0, -0.088],
      [-0.046, -0.065],
    ],
    0.04,
    0.008,
  );
  addMesh(pelvis, codGeo, mats.armorSecondary, [0, -0.02, 0.095]);

  // Heavy utility belt + buckle
  const beltGeo = new THREE.CylinderGeometry(0.168, 0.162, 0.064, 24);
  addMesh(pelvis, beltGeo, mats.leather, [0, 0.045, 0], [0, 0, 0], [1.02, 1, 0.72]);

  const buckleGeo = new THREE.BoxGeometry(0.082, 0.068, 0.032);
  addMesh(pelvis, buckleGeo, mats.metal, [0, 0.045, 0.118]);

  const buckleAccentGeo = new THREE.BoxGeometry(0.044, 0.022, 0.036);
  addMesh(pelvis, buckleAccentGeo, mats.armorAccent, [0, 0.045, 0.12]);

  // Tactical hip pouches & angled tassets
  const pouchGeo = new THREE.BoxGeometry(0.062, 0.082, 0.048);
  addMesh(pelvis, pouchGeo, mats.armorSecondary, [-0.11, 0.032, 0.115], [0, -0.35, 0]);
  addMesh(pelvis, pouchGeo, mats.armorSecondary, [0.11, 0.032, 0.115], [0, 0.35, 0]);

  // Rear cylindrical utility canister on belt
  const rearCanGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.16, 14);
  rearCanGeo.rotateZ(Math.PI / 2);
  addMesh(pelvis, rearCanGeo, mats.darkMetal, [0, 0.042, -0.128]);
  const rearBandGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.024, 14);
  rearBandGeo.rotateZ(Math.PI / 2);
  addMesh(pelvis, rearBandGeo, mats.armorAccent, [0, 0.042, -0.128]);

  // Side armored hip tassets
  const tassetGeo = createBeveledPlate(
    [
      [-0.065, 0.055],
      [0.065, 0.055],
      [0.052, -0.075],
      [-0.052, -0.075],
    ],
    0.022,
    0.006,
  );
  tassetGeo.rotateY(Math.PI / 2);
  addMesh(pelvis, tassetGeo, mats.armorPrimary, [-0.175, -0.015, 0.005], [0, 0, -0.16]);
  addMesh(pelvis, tassetGeo, mats.armorPrimary, [0.175, -0.015, 0.005], [0, 0, 0.16]);

  // === SPINE & ABDOMEN ===
  const spine = new THREE.Group();
  spine.name = 'Joint_Spine';
  spine.position.set(0, 0.06, 0);
  pelvis.add(spine);

  const absCoreGeo = new THREE.CylinderGeometry(0.155, 0.145, 0.24, 20);
  addMesh(spine, absCoreGeo, mats.undersuit, [0, 0.12, 0], [0, 0, 0], [1.0, 1, 0.72]);

  // Segmented ballistic abdominal ribs
  const abPlateGeo = new THREE.BoxGeometry(0.155, 0.042, 0.034);
  for (let i = 0; i < 3; i++) {
    const scaleX = 1 - i * 0.08;
    addMesh(
      spine,
      abPlateGeo,
      mats.armorSecondary,
      [0, 0.16 - i * 0.052, 0.104],
      [0.05, 0, 0],
      [scaleX, 1, 1],
    );
  }

  // === CHEST & HEROIC BALLISTIC PLATE CARRIER ===
  const chest = new THREE.Group();
  chest.name = 'Joint_Chest';
  chest.position.set(0, 0.24, 0);
  spine.add(chest);

  // V-tapered upper torso undersuit
  const torsoGeo = new THREE.CylinderGeometry(0.205, 0.152, 0.29, 20);
  addMesh(chest, torsoGeo, mats.undersuit, [0, 0.11, 0], [0, 0, 0], [1.08, 1, 0.68]);

  // Sculpted front ceramic ballistic breastplate
  const frontPlateGeo = createBeveledPlate(
    [
      [-0.175, 0.125],
      [-0.085, 0.155],
      [0.085, 0.155],
      [0.175, 0.125],
      [0.145, -0.095],
      [0.06, -0.145],
      [-0.06, -0.145],
      [-0.145, -0.095],
    ],
    0.052,
    0.014,
  );
  addMesh(chest, frontPlateGeo, mats.armorPrimary, [0, 0.115, 0.112], [-0.08, 0, 0]);

  // Layered pectoral armor plates for sculpted Battle Royale chest depth
  const pecGeo = createBeveledPlate(
    [
      [-0.072, 0.058],
      [0.072, 0.058],
      [0.062, -0.048],
      [-0.052, -0.048],
    ],
    0.024,
    0.008,
  );
  addMesh(chest, pecGeo, mats.armorPrimary, [-0.088, 0.155, 0.145], [-0.14, -0.18, 0.08]);
  addMesh(chest, pecGeo, mats.armorPrimary, [0.088, 0.155, 0.145], [-0.14, 0.18, -0.08]);

  // Upper sternum tactical accent chevron & holo core
  const sternumGeo = createBeveledPlate(
    [
      [-0.068, 0.042],
      [0.068, 0.042],
      [0.045, -0.036],
      [-0.045, -0.036],
    ],
    0.024,
    0.006,
  );
  addMesh(chest, sternumGeo, mats.armorSecondary, [0, 0.155, 0.148], [-0.1, 0, 0]);

  const coreStripGeo = new THREE.BoxGeometry(0.054, 0.015, 0.012);
  addMesh(chest, coreStripGeo, mats.emissive, [0, 0.158, 0.164]);

  // Diagonal tactical chest harness bands
  const harnessGeo = new THREE.BoxGeometry(0.036, 0.25, 0.018);
  addMesh(chest, harnessGeo, mats.leather, [-0.132, 0.11, 0.132], [-0.06, -0.15, 0.16]);
  addMesh(chest, harnessGeo, mats.leather, [0.132, 0.11, 0.132], [-0.06, 0.15, -0.16]);

  // 3 sculpted front magazine pouches across lower plate carrier
  const magPouchGeo = new THREE.BoxGeometry(0.056, 0.098, 0.044);
  const magTopGeo = new THREE.BoxGeometry(0.044, 0.022, 0.034);
  for (const mx of [-0.072, 0, 0.072]) {
    addMesh(chest, magPouchGeo, mats.armorSecondary, [mx, 0.025, 0.148], [-0.05, 0, 0]);
    addMesh(chest, magTopGeo, mats.armorAccent, [mx, 0.082, 0.148], [-0.05, 0, 0]);
  }

  // Sculpted back armor carapace
  const backPlateGeo = createBeveledPlate(
    [
      [-0.17, 0.12],
      [0.17, 0.12],
      [0.135, -0.12],
      [-0.135, -0.12],
    ],
    0.054,
    0.014,
  );
  addMesh(chest, backPlateGeo, mats.armorPrimary, [0, 0.11, -0.105], [0.06, 0, 0]);

  // Armored clavicle / collar guard (distinctive Battle Royale frame around head)
  const collarGeo = new THREE.TorusGeometry(0.135, 0.032, 10, 20, Math.PI * 1.45);
  addMesh(
    chest,
    collarGeo,
    mats.armorSecondary,
    [0, 0.242, -0.012],
    [Math.PI * 0.48, 0, Math.PI * 0.77],
  );

  // Twin collarbone shoulder straps + clips
  const strapGeo = new THREE.BoxGeometry(0.055, 0.038, 0.22);
  for (const sx of [-0.118, 0.118]) {
    addMesh(chest, strapGeo, mats.armorSecondary, [sx, 0.238, 0.01], [0.06, 0, sx > 0 ? -0.18 : 0.18]);
  }

  // Dynamic tactical scarf tail hanging from left shoulder collar
  const scarfPivot = new THREE.Group();
  scarfPivot.name = 'Joint_Scarf';
  scarfPivot.position.set(-0.15, 0.22, -0.09);
  chest.add(scarfPivot);

  const scarfGeo = createBeveledPlate(
    [
      [-0.055, 0],
      [0.055, 0],
      [0.082, -0.34],
      [0.01, -0.4],
      [-0.065, -0.32],
    ],
    0.012,
    0.004,
  );
  scarfGeo.translate(0, -0.2, 0);
  addMesh(scarfPivot, scarfGeo, mats.armorAccent, [0, 0, 0], [0.16, -0.22, -0.12]);

  // === NECK & HEAD WITH SELECTABLE HEADGEAR ===
  const neck = new THREE.Group();
  neck.name = 'Joint_Neck';
  neck.position.set(0, 0.27, 0);
  chest.add(neck);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.066, 0.11, 14);
  addMesh(neck, neckGeo, mats.undersuit, [0, 0.04, 0]);

  const head = new THREE.Group();
  head.name = 'Joint_Head';
  head.position.set(0, 0.1, 0.006);
  neck.add(head);

  const helmetMap: Record<HelmetId, THREE.Group> = {
    recon: buildReconHelmet(mats),
    hood: buildTacticalHood(mats),
    goggles: buildOpenHeadGoggles(mats),
  };
  for (const key of Object.keys(helmetMap) as HelmetId[]) {
    head.add(helmetMap[key]);
  }

  // === BACKPACK SOCKET ===
  const backpackSocket = new THREE.Group();
  backpackSocket.name = 'Socket_Backpack';
  backpackSocket.position.set(0, 0.1, -0.135);
  chest.add(backpackSocket);

  const thrusterRes = buildThrusterBackpack(mats);
  const fieldPack = buildFieldBackpack(mats);
  backpackSocket.add(thrusterRes.group);
  backpackSocket.add(fieldPack);

  // === ARMS (LEFT & RIGHT) ===
  function buildArm(side: -1 | 1) {
    const isLeft = side === -1;
    const shoulder = new THREE.Group();
    shoulder.name = isLeft ? 'Joint_LeftShoulder' : 'Joint_RightShoulder';
    shoulder.position.set(side * 0.258, 0.195, 0);
    chest.add(shoulder);

    // Shoulder ball joint + dark mechanical deltoid cap
    const ballGeo = new THREE.SphereGeometry(0.068, 16, 16);
    addMesh(shoulder, ballGeo, mats.armorSecondary);

    // Asymmetric Battle Royale shoulder pauldrons anchored snugly onto deltoid:
    // Left has heavier layered ceramic pauldron with unit "07" decal; right is streamlined tactical pauldron.
    if (isLeft) {
      const pauldronGeo = createBeveledPlate(
        [
          [-0.082, 0.064],
          [0.082, 0.064],
          [0.095, -0.052],
          [0.052, -0.105],
          [-0.052, -0.105],
          [-0.095, -0.052],
        ],
        0.038,
        0.011,
      );
      pauldronGeo.rotateY(Math.PI / 2);
      addMesh(shoulder, pauldronGeo, mats.armorPrimary, [-0.044, 0.022, 0], [0, 0, -0.24]);

      // Decal insignia plate flush on outer left pauldron
      const decalGeo = new THREE.BoxGeometry(0.012, 0.098, 0.106);
      addMesh(shoulder, decalGeo, mats.decalPlate, [-0.064, 0.02, 0], [0, 0, -0.24]);

      // Upper pauldron trim lip
      const lipGeo = new THREE.BoxGeometry(0.072, 0.022, 0.142);
      addMesh(shoulder, lipGeo, mats.armorAccent, [-0.018, 0.078, 0], [0, 0, 0.18]);
    } else {
      const slimPauldronGeo = createBeveledPlate(
        [
          [-0.074, 0.056],
          [0.074, 0.056],
          [0.084, -0.064],
          [-0.084, -0.064],
        ],
        0.034,
        0.01,
      );
      slimPauldronGeo.rotateY(Math.PI / 2);
      addMesh(shoulder, slimPauldronGeo, mats.armorSecondary, [0.044, 0.02, 0], [0, 0, 0.22]);

      const accentBandGeo = new THREE.BoxGeometry(0.036, 0.02, 0.128);
      addMesh(shoulder, accentBandGeo, mats.armorAccent, [0.054, -0.018, 0], [0, 0, 0.22]);
    }

    // Upper arm bicep
    const bicepGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.27, 14);
    addMesh(shoulder, bicepGeo, mats.undersuit, [0, -0.145, 0]);

    // Bicep armor cuff
    const cuffGeo = new THREE.CylinderGeometry(0.062, 0.056, 0.11, 10);
    addMesh(shoulder, cuffGeo, mats.armorSecondary, [0, -0.14, 0]);

    // Elbow joint
    const elbow = new THREE.Group();
    elbow.name = isLeft ? 'Joint_LeftElbow' : 'Joint_RightElbow';
    elbow.position.set(0, -0.285, 0);
    shoulder.add(elbow);

    const elbowJointGeo = new THREE.SphereGeometry(0.046, 12, 12);
    addMesh(elbow, elbowJointGeo, mats.darkMetal);

    // Armored elbow pad
    const elbowPadGeo = new THREE.BoxGeometry(0.058, 0.072, 0.036);
    addMesh(elbow, elbowPadGeo, mats.armorPrimary, [0, 0.005, -0.042]);

    // Tapered armored gauntlet / forearm
    const forearmGeo = new THREE.CylinderGeometry(0.05, 0.038, 0.24, 14);
    addMesh(elbow, forearmGeo, mats.undersuit, [0, -0.125, 0]);

    const bracerGeo = new THREE.CylinderGeometry(0.056, 0.044, 0.16, 8);
    addMesh(elbow, bracerGeo, mats.armorPrimary, [0, -0.135, 0]);

    // Left forearm has tactical holo-wrist tactical display
    if (isLeft) {
      const wristPadGeo = new THREE.BoxGeometry(0.046, 0.088, 0.028);
      addMesh(elbow, wristPadGeo, mats.darkMetal, [-0.045, -0.14, 0.015], [0, -0.35, 0]);
      const screenGeo = new THREE.BoxGeometry(0.032, 0.054, 0.008);
      addMesh(elbow, screenGeo, mats.emissive, [-0.056, -0.14, 0.021], [0, -0.35, 0]);
    }

    // Hand & armored tactical glove
    const hand = new THREE.Group();
    hand.name = isLeft ? 'Joint_LeftHand' : 'Joint_RightHand';
    hand.position.set(0, -0.255, 0);
    elbow.add(hand);

    const palmGeo = new THREE.BoxGeometry(0.044, 0.082, 0.074);
    addMesh(hand, palmGeo, mats.leather, [0, -0.035, 0.006]);

    const knuckleGeo = new THREE.BoxGeometry(0.048, 0.024, 0.068);
    addMesh(hand, knuckleGeo, mats.armorPrimary, [side * 0.008, -0.046, 0.018]);

    const fingersGeo = new THREE.BoxGeometry(0.036, 0.045, 0.052);
    addMesh(hand, fingersGeo, mats.leather, [side * -0.008, -0.078, 0.024], [0.35, 0, 0]);

    return { shoulder, elbow, hand };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // === WEAPON SOCKET ON RIGHT HAND ===
  // Oriented +90deg around X so weapon barrel (+Z) aligns along forearm (-Y) in aiming & low-ready poses
  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'Socket_RightWeapon';
  weaponSocket.position.set(0, -0.06, 0.018);
  weaponSocket.rotation.set(Math.PI * 0.5, 0, 0.08);
  rightArm.hand.add(weaponSocket);

  const weaponMap: Record<Exclude<WeaponId, 'none'>, THREE.Group> = {
    rifle: buildAssaultRifle(mats),
    smg: buildCompactSmg(mats),
    blade: buildTacticalBlade(mats),
  };
  for (const key of Object.keys(weaponMap) as Array<Exclude<WeaponId, 'none'>>) {
    weaponSocket.add(weaponMap[key]);
  }

  // === LEGS & CHUNKY BATTLE ROYALE COMBAT BOOTS ===
  function buildLeg(side: -1 | 1) {
    const isLeft = side === -1;
    const hip = new THREE.Group();
    hip.name = isLeft ? 'Joint_LeftHip' : 'Joint_RightHip';
    hip.position.set(side * 0.128, -0.04, 0);
    pelvis.add(hip);

    // Sculpted athletic combat pants thigh
    const thighGeo = new THREE.CylinderGeometry(0.095, 0.072, 0.42, 16);
    addMesh(hip, thighGeo, mats.fabricPants, [0, -0.21, 0], [0, 0, 0], [1.02, 1, 1.08]);

    // Front armored thigh plate
    const thighPlateGeo = createBeveledPlate(
      [
        [-0.055, 0.11],
        [0.055, 0.11],
        [0.044, -0.11],
        [-0.044, -0.11],
      ],
      0.024,
      0.007,
    );
    addMesh(hip, thighPlateGeo, mats.armorPrimary, [side * 0.015, -0.2, 0.068], [0.04, side * 0.2, 0]);

    // Thigh strap + side tactical gear (holster on right, canister pouch on left)
    const thighStrapGeo = new THREE.CylinderGeometry(0.084, 0.08, 0.032, 16);
    addMesh(hip, thighStrapGeo, mats.leather, [0, -0.18, 0]);

    if (isLeft) {
      const dropPouchGeo = new THREE.BoxGeometry(0.052, 0.12, 0.095);
      addMesh(hip, dropPouchGeo, mats.armorSecondary, [-0.088, -0.19, 0.005]);
      const smokeCanGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.095, 12);
      addMesh(hip, smokeCanGeo, mats.armorAccent, [-0.095, -0.19, 0.052]);
    } else {
      const holsterGeo = new THREE.BoxGeometry(0.054, 0.145, 0.088);
      addMesh(hip, holsterGeo, mats.darkMetal, [0.088, -0.19, 0.01], [0.12, 0, 0]);
      const sidearmGripGeo = new THREE.BoxGeometry(0.032, 0.068, 0.04);
      addMesh(hip, sidearmGripGeo, mats.weaponGrip, [0.092, -0.12, -0.02], [-0.45, 0, 0]);
    }

    // Knee joint (y = -0.42 from hip)
    const knee = new THREE.Group();
    knee.name = isLeft ? 'Joint_LeftKnee' : 'Joint_RightKnee';
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Sculpted hexagonal knee pad
    const kneePadGeo = new THREE.CylinderGeometry(0.064, 0.058, 0.034, 6);
    kneePadGeo.rotateX(Math.PI / 2);
    addMesh(knee, kneePadGeo, mats.armorSecondary, [0, 0.005, 0.066]);

    const kneeCapGeo = new THREE.CylinderGeometry(0.042, 0.038, 0.02, 6);
    kneeCapGeo.rotateX(Math.PI / 2);
    addMesh(knee, kneeCapGeo, mats.armorAccent, [0, 0.005, 0.078]);

    // Lower leg shin & armored greave
    const shinGeo = new THREE.CylinderGeometry(0.064, 0.048, 0.39, 14);
    addMesh(knee, shinGeo, mats.fabricPants, [0, -0.2, 0]);

    const greaveGeo = createBeveledPlate(
      [
        [-0.052, 0.13],
        [0.052, 0.13],
        [0.042, -0.12],
        [-0.042, -0.12],
      ],
      0.03,
      0.008,
    );
    addMesh(knee, greaveGeo, mats.armorPrimary, [0, -0.195, 0.048], [-0.04, 0, 0]);

    const calfGuardGeo = new THREE.BoxGeometry(0.088, 0.18, 0.044);
    addMesh(knee, calfGuardGeo, mats.armorSecondary, [0, -0.18, -0.046]);

    // Ankle & multi-part combat boot (sole bottom reaches y = -0.10 -> exact ground contact at y = 0!)
    const ankle = new THREE.Group();
    ankle.name = isLeft ? 'Joint_LeftAnkle' : 'Joint_RightAnkle';
    ankle.position.set(0, -0.4, 0);
    knee.add(ankle);

    // Boot ankle cuff
    const bootCuffGeo = new THREE.CylinderGeometry(0.06, 0.064, 0.095, 14);
    addMesh(ankle, bootCuffGeo, mats.leather, [0, -0.015, 0]);

    // Sculpted upper boot vamp
    const bootUpperGeo = new THREE.BoxGeometry(0.112, 0.068, 0.215);
    addMesh(ankle, bootUpperGeo, mats.armorSecondary, [0, -0.048, 0.046]);

    // Armored toe cap
    const toeCapGeo = createBeveledPlate(
      [
        [-0.052, -0.028],
        [0.052, -0.028],
        [0.044, 0.024],
        [-0.044, 0.024],
      ],
      0.072,
      0.01,
    );
    addMesh(ankle, toeCapGeo, mats.armorPrimary, [0, -0.054, 0.128], [0.14, 0, 0]);

    // Thick lugged rubber sole (height 0.032 centered at y = -0.084 -> bottom at y = -0.100!)
    const soleGeo = new THREE.BoxGeometry(0.124, 0.032, 0.258);
    addMesh(ankle, soleGeo, mats.darkMetal, [0, -0.084, 0.052]);

    // Heel stabilizer accent clip
    const heelGeo = new THREE.BoxGeometry(0.108, 0.042, 0.038);
    addMesh(ankle, heelGeo, mats.armorAccent, [0, -0.058, -0.064]);

    return { hip, knee, ankle };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  function setHelmet(helmet: HelmetId) {
    for (const key of Object.keys(helmetMap) as HelmetId[]) {
      helmetMap[key].visible = key === helmet;
    }
  }

  function setWeapon(weapon: WeaponId) {
    for (const key of Object.keys(weaponMap) as Array<Exclude<WeaponId, 'none'>>) {
      weaponMap[key].visible = key === weapon;
    }
  }

  function setBackpack(backpack: BackpackId) {
    thrusterRes.group.visible = backpack === 'thruster';
    fieldPack.visible = backpack === 'field';
  }

  function applyPose(pose: CharacterPose, dt: number, instant = false) {
    const lambda = 11;
    if (instant) {
      root.position.y = pose.rootY;
      root.rotation.y = pose.rootRotY;
      pelvis.position.y = pose.pelvisY;
    } else {
      root.position.y = dampValue(root.position.y, pose.rootY, lambda, dt);
      root.rotation.y = dampValue(root.rotation.y, pose.rootRotY, lambda, dt);
      pelvis.position.y = dampValue(pelvis.position.y, pose.pelvisY, lambda, dt);
    }

    dampEuler(pelvis.rotation, pose.pelvisRot, lambda, dt, instant);
    dampEuler(spine.rotation, pose.spineRot, lambda, dt, instant);
    dampEuler(chest.rotation, pose.chestRot, lambda, dt, instant);
    dampEuler(head.rotation, pose.headRot, lambda, dt, instant);

    dampEuler(leftArm.shoulder.rotation, pose.leftShoulderRot, lambda, dt, instant);
    dampEuler(leftArm.elbow.rotation, pose.leftElbowRot, lambda, dt, instant);
    dampEuler(rightArm.shoulder.rotation, pose.rightShoulderRot, lambda, dt, instant);
    dampEuler(rightArm.elbow.rotation, pose.rightElbowRot, lambda, dt, instant);

    dampEuler(leftLeg.hip.rotation, pose.leftHipRot, lambda, dt, instant);
    dampEuler(leftLeg.knee.rotation, pose.leftKneeRot, lambda, dt, instant);
    dampEuler(leftLeg.ankle.rotation, pose.leftAnkleRot, lambda, dt, instant);
    dampEuler(rightLeg.hip.rotation, pose.rightHipRot, lambda, dt, instant);
    dampEuler(rightLeg.knee.rotation, pose.rightKneeRot, lambda, dt, instant);
    dampEuler(rightLeg.ankle.rotation, pose.rightAnkleRot, lambda, dt, instant);

    // Subtle scarf sway & thruster intensity
    const targetScarfX = 0.16 + pose.scarfSway;
    scarfPivot.rotation.x = instant
      ? targetScarfX
      : dampValue(scarfPivot.rotation.x, targetScarfX, 9, dt);

    const flameScale = 0.45 + pose.thrusterIntensity * 0.72;
    for (const flame of thrusterRes.flames) {
      flame.scale.set(
        0.75 + pose.thrusterIntensity * 0.2,
        flameScale,
        0.75 + pose.thrusterIntensity * 0.2,
      );
      flame.visible = pose.thrusterIntensity > 0.15;
    }
    mats.thrusterFlame.emissiveIntensity = 0.7 + pose.thrusterIntensity * 0.9;
  }

  function getStats(): CharacterMeshStats {
    let triangles = 0;
    let vertices = 0;
    let meshes = 0;

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        // Check ancestor visibility too
        let curr: THREE.Object3D | null = obj;
        while (curr) {
          if (!curr.visible) return;
          curr = curr.parent;
        }
        meshes += 1;
        const geo = obj.geometry;
        const posAttr = geo.attributes.position;
        if (posAttr) {
          vertices += posAttr.count;
          if (geo.index) {
            triangles += Math.floor(geo.index.count / 3);
          } else {
            triangles += Math.floor(posAttr.count / 3);
          }
        }
      }
    });

    return { triangles, vertices, meshes };
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
  }

  return {
    root,
    setHelmet,
    setWeapon,
    setBackpack,
    applyPose,
    getStats,
    dispose,
  };
}
