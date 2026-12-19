import * as THREE from 'three';
import type { CharacterMaterialSet } from './materials';

function createBeveledExtrude(
  points: Array<[number, number]>,
  depth: number,
  bevel = 0.008,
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
    steps: 1,
  });
  geo.center();
  return geo;
}

function addShadowMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  name?: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds the "Valkyrie MK-IV" tactical assault rifle oriented pointing forward (+Z)
 * with grip centered around origin for clean right-hand attachment.
 */
export function buildAssaultRifle(mats: CharacterMaterialSet): THREE.Group {
  const gun = new THREE.Group();
  gun.name = 'Weapon_ValkyrieRifle';

  // Main upper receiver (sculpted beveled profile)
  const receiverGeo = createBeveledExtrude(
    [
      [-0.032, -0.038],
      [0.032, -0.038],
      [0.035, 0.012],
      [0.026, 0.042],
      [-0.026, 0.042],
      [-0.035, 0.012],
    ],
    0.34,
    0.005,
  );
  addShadowMesh(gun, receiverGeo, mats.weaponBody, [0, 0.055, 0.1]);

  // Painted armor shroud along side of receiver
  const shroudGeo = new THREE.BoxGeometry(0.072, 0.036, 0.2);
  addShadowMesh(gun, shroudGeo, mats.armorPrimary, [0, 0.068, 0.14]);

  // Accent stripe trim
  const stripeGeo = new THREE.BoxGeometry(0.075, 0.01, 0.16);
  addShadowMesh(gun, stripeGeo, mats.armorAccent, [0, 0.048, 0.14]);

  // Perforated handguard
  const handguardGeo = new THREE.BoxGeometry(0.052, 0.056, 0.25);
  addShadowMesh(gun, handguardGeo, mats.darkMetal, [0, 0.058, 0.36]);

  // Top picatinny rail
  const railGeo = new THREE.BoxGeometry(0.024, 0.012, 0.48);
  addShadowMesh(gun, railGeo, mats.metal, [0, 0.1, 0.21]);

  // Barrel & muzzle compensator
  const barrelGeo = new THREE.CylinderGeometry(0.012, 0.013, 0.22, 14);
  barrelGeo.rotateX(Math.PI / 2);
  addShadowMesh(gun, barrelGeo, mats.metal, [0, 0.064, 0.56]);

  const muzzleGeo = new THREE.CylinderGeometry(0.019, 0.017, 0.065, 8);
  muzzleGeo.rotateX(Math.PI / 2);
  addShadowMesh(gun, muzzleGeo, mats.darkMetal, [0, 0.064, 0.68]);

  // Collapsible tactical stock
  const stockBarGeo = new THREE.BoxGeometry(0.028, 0.03, 0.22);
  addShadowMesh(gun, stockBarGeo, mats.darkMetal, [0, 0.06, -0.15]);

  const buttGeo = createBeveledExtrude(
    [
      [-0.022, -0.065],
      [0.022, -0.065],
      [0.022, 0.055],
      [-0.022, 0.055],
    ],
    0.045,
    0.005,
  );
  addShadowMesh(gun, buttGeo, mats.weaponGrip, [0, 0.03, -0.26]);

  // Pistol grip (origin anchor)
  const gripGeo = new THREE.BoxGeometry(0.032, 0.115, 0.044);
  addShadowMesh(gun, gripGeo, mats.weaponGrip, [0, -0.015, -0.005], [-0.26, 0, 0]);

  // Angled foregrip
  const foregripGeo = new THREE.BoxGeometry(0.03, 0.075, 0.036);
  addShadowMesh(gun, foregripGeo, mats.weaponGrip, [0, 0.005, 0.34], [0.22, 0, 0]);

  // Curved tactical magazine
  const magGeo = new THREE.BoxGeometry(0.028, 0.155, 0.056);
  addShadowMesh(gun, magGeo, mats.darkMetal, [0, -0.04, 0.16], [0.22, 0, 0]);

  const magFloorGeo = new THREE.BoxGeometry(0.034, 0.018, 0.064);
  addShadowMesh(gun, magFloorGeo, mats.armorAccent, [0, -0.112, 0.178], [0.22, 0, 0]);

  // Reflex holographic sight
  const opticBaseGeo = new THREE.BoxGeometry(0.036, 0.022, 0.088);
  addShadowMesh(gun, opticBaseGeo, mats.darkMetal, [0, 0.118, 0.11]);

  const opticHoodGeo = new THREE.BoxGeometry(0.04, 0.038, 0.068);
  addShadowMesh(gun, opticHoodGeo, mats.weaponBody, [0, 0.145, 0.11]);

  const opticLensGeo = new THREE.PlaneGeometry(0.026, 0.022);
  addShadowMesh(gun, opticLensGeo, mats.emissive, [0, 0.145, 0.075], [0, Math.PI, 0]);

  // Side ammo-counter LED indicator
  const ledGeo = new THREE.BoxGeometry(0.006, 0.014, 0.032);
  addShadowMesh(gun, ledGeo, mats.emissive, [-0.038, 0.075, 0.06]);

  return gun;
}

/**
 * Builds the "Viper-9" compact tactical SMG with integrated suppressor.
 */
export function buildCompactSmg(mats: CharacterMaterialSet): THREE.Group {
  const smg = new THREE.Group();
  smg.name = 'Weapon_ViperSMG';

  const bodyGeo = createBeveledExtrude(
    [
      [-0.028, -0.032],
      [0.028, -0.032],
      [0.032, 0.028],
      [0.022, 0.042],
      [-0.022, 0.042],
      [-0.032, 0.028],
    ],
    0.26,
    0.005,
  );
  addShadowMesh(smg, bodyGeo, mats.weaponBody, [0, 0.055, 0.11]);

  const accentPlateGeo = new THREE.BoxGeometry(0.064, 0.026, 0.15);
  addShadowMesh(smg, accentPlateGeo, mats.armorPrimary, [0, 0.062, 0.13]);

  const accentStripGeo = new THREE.BoxGeometry(0.067, 0.009, 0.12);
  addShadowMesh(smg, accentStripGeo, mats.armorAccent, [0, 0.045, 0.13]);

  // Integrated cylindrical suppressor
  const suppGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.19, 16);
  suppGeo.rotateX(Math.PI / 2);
  addShadowMesh(smg, suppGeo, mats.darkMetal, [0, 0.06, 0.34]);

  // Grip
  const gripGeo = new THREE.BoxGeometry(0.03, 0.11, 0.04);
  addShadowMesh(smg, gripGeo, mats.weaponGrip, [0, -0.015, 0], [-0.22, 0, 0]);

  // Extended SMG stick magazine
  const magGeo = new THREE.BoxGeometry(0.022, 0.175, 0.036);
  addShadowMesh(smg, magGeo, mats.metal, [0, -0.05, 0.14], [0.14, 0, 0]);

  // Compact wire folding stock
  const stockGeo = new THREE.BoxGeometry(0.022, 0.014, 0.14);
  addShadowMesh(smg, stockGeo, mats.metal, [0, 0.066, -0.09]);
  const padGeo = new THREE.BoxGeometry(0.026, 0.08, 0.022);
  addShadowMesh(smg, padGeo, mats.weaponGrip, [0, 0.04, -0.16]);

  // Micro red-dot sight
  const dotGeo = new THREE.BoxGeometry(0.028, 0.028, 0.046);
  addShadowMesh(smg, dotGeo, mats.darkMetal, [0, 0.112, 0.1]);
  const glowGeo = new THREE.BoxGeometry(0.016, 0.012, 0.004);
  addShadowMesh(smg, glowGeo, mats.emissive, [0, 0.114, 0.076]);

  return smg;
}

/**
 * Builds the "Kestrel Thermal Blade" melee knife.
 */
export function buildTacticalBlade(mats: CharacterMaterialSet): THREE.Group {
  const bladeGroup = new THREE.Group();
  bladeGroup.name = 'Weapon_ThermalBlade';

  // Wrapped handle
  const handleGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.13, 12);
  addShadowMesh(bladeGroup, handleGeo, mats.weaponGrip, [0, 0, 0]);

  // Pommel ring
  const pommelGeo = new THREE.TorusGeometry(0.018, 0.005, 8, 18);
  addShadowMesh(bladeGroup, pommelGeo, mats.metal, [0, -0.075, 0]);

  // Cross-guard
  const guardGeo = new THREE.BoxGeometry(0.026, 0.016, 0.076);
  addShadowMesh(bladeGroup, guardGeo, mats.armorSecondary, [0, 0.068, 0.006]);

  // Sculpted tanto combat blade
  const bladeGeo = createBeveledExtrude(
    [
      [-0.018, 0],
      [0.022, 0],
      [0.024, 0.21],
      [0.004, 0.28],
      [-0.018, 0.23],
    ],
    0.007,
    0.002,
  );
  bladeGeo.rotateY(Math.PI / 2);
  addShadowMesh(bladeGroup, bladeGeo, mats.bladeEdge, [0, 0.205, 0.008]);

  // Spine thermal core strip
  const coreGeo = new THREE.BoxGeometry(0.011, 0.18, 0.008);
  addShadowMesh(bladeGroup, coreGeo, mats.emissive, [0, 0.18, 0.026]);

  // Align blade forward along +Z inside weaponSocket
  bladeGroup.rotation.x = Math.PI * 0.5;
  return bladeGroup;
}

export interface ThrusterPackResult {
  group: THREE.Group;
  flames: THREE.Mesh[];
}

/**
 * Builds the "Aero-Thruster" Battle Royale drop-jet backpack with twin angled nozzles,
 * folded stabilizer winglets, comms antenna, and dynamic emissive thruster cones.
 */
export function buildThrusterBackpack(
  mats: CharacterMaterialSet,
): ThrusterPackResult {
  const pack = new THREE.Group();
  pack.name = 'Backpack_AeroThruster';

  // Sculpted central housing
  const coreGeo = createBeveledExtrude(
    [
      [-0.125, -0.17],
      [0.125, -0.17],
      [0.155, 0.06],
      [0.11, 0.18],
      [-0.11, 0.18],
      [-0.155, 0.06],
    ],
    0.11,
    0.014,
  );
  addShadowMesh(pack, coreGeo, mats.armorPrimary, [0, 0, -0.06]);

  // Dark mechanical chassis spine
  const spineGeo = new THREE.BoxGeometry(0.11, 0.34, 0.13);
  addShadowMesh(pack, spineGeo, mats.armorSecondary, [0, 0, -0.07]);

  // Central glowing reactor cell
  const cellGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.025, 16);
  cellGeo.rotateX(Math.PI / 2);
  addShadowMesh(pack, cellGeo, mats.emissive, [0, 0.02, -0.132]);

  const cellRimGeo = new THREE.TorusGeometry(0.044, 0.008, 10, 20);
  addShadowMesh(pack, cellRimGeo, mats.metal, [0, 0.02, -0.132]);

  // Accent chevron plate on top
  const capGeo = new THREE.BoxGeometry(0.17, 0.04, 0.09);
  addShadowMesh(pack, capGeo, mats.armorAccent, [0, 0.165, -0.065]);

  // Twin side booster pods + nozzles + dynamic flames
  const podGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.24, 14);
  const nozzleGeo = new THREE.CylinderGeometry(0.034, 0.048, 0.07, 14);
  const flameGeo = new THREE.ConeGeometry(0.034, 0.16, 12);
  flameGeo.rotateX(Math.PI);

  const wingGeo = createBeveledExtrude(
    [
      [0, -0.04],
      [0.16, -0.11],
      [0.18, -0.02],
      [0.02, 0.06],
    ],
    0.014,
    0.003,
  );

  const flames: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const podGroup = new THREE.Group();
    podGroup.position.set(side * 0.14, -0.02, -0.085);
    podGroup.rotation.set(0.18, 0, side * 0.14);

    addShadowMesh(podGroup, podGeo, mats.darkMetal, [0, 0, 0]);
    addShadowMesh(podGroup, nozzleGeo, mats.metal, [0, -0.14, 0]);

    const flame = new THREE.Mesh(flameGeo, mats.thrusterFlame);
    flame.position.set(0, -0.23, 0);
    podGroup.add(flame);
    flames.push(flame);

    pack.add(podGroup);

    // Folded aero-glider stabilizer winglets
    const wing = addShadowMesh(
      pack,
      wingGeo,
      mats.armorSecondary,
      [side * 0.21, 0.12, -0.09],
      [0.12, side * -0.32, side * 0.38],
    );
    if (side === -1) {
      wing.scale.x = -1;
    }
  }

  // Flexible tactical comms whip antenna
  const antennaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.11, 0.16, -0.08),
    new THREE.Vector3(-0.14, 0.34, -0.11),
    new THREE.Vector3(-0.16, 0.52, -0.16),
  ]);
  const antennaGeo = new THREE.TubeGeometry(antennaCurve, 14, 0.0055, 8, false);
  addShadowMesh(pack, antennaGeo, mats.metal);

  const tipGeo = new THREE.SphereGeometry(0.011, 10, 10);
  addShadowMesh(pack, tipGeo, mats.emissive, [-0.16, 0.52, -0.16]);

  return { group: pack, flames };
}

/**
 * Builds the "Field Recon" tactical survival backpack.
 */
export function buildFieldBackpack(mats: CharacterMaterialSet): THREE.Group {
  const pack = new THREE.Group();
  pack.name = 'Backpack_FieldRecon';

  // Main rugged pack body
  const mainGeo = createBeveledExtrude(
    [
      [-0.145, -0.18],
      [0.145, -0.18],
      [0.155, 0.14],
      [0.12, 0.18],
      [-0.12, 0.18],
      [-0.155, 0.14],
    ],
    0.13,
    0.018,
  );
  addShadowMesh(pack, mainGeo, mats.fabricPants, [0, 0, -0.075]);

  // Top flap cover
  const flapGeo = new THREE.BoxGeometry(0.29, 0.09, 0.155);
  addShadowMesh(pack, flapGeo, mats.armorSecondary, [0, 0.145, -0.078]);

  // Twin vertical compression straps + metallic buckles
  const strapGeo = new THREE.BoxGeometry(0.032, 0.33, 0.016);
  const buckleGeo = new THREE.BoxGeometry(0.044, 0.034, 0.024);
  for (const sx of [-0.075, 0.075]) {
    addShadowMesh(pack, strapGeo, mats.leather, [sx, 0, -0.152]);
    addShadowMesh(pack, buckleGeo, mats.metal, [sx, 0.04, -0.158]);
  }

  // Lower rolled tarp / bedroll
  const rollGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.33, 16);
  rollGeo.rotateZ(Math.PI / 2);
  addShadowMesh(pack, rollGeo, mats.armorPrimary, [0, -0.21, -0.085]);

  // Side armored med-canister
  const canGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.15, 14);
  addShadowMesh(pack, canGeo, mats.armorAccent, [0.18, -0.03, -0.07]);

  // Side pouch
  const pouchGeo = new THREE.BoxGeometry(0.065, 0.13, 0.09);
  addShadowMesh(pack, pouchGeo, mats.leather, [-0.18, -0.04, -0.07]);

  // Radio handset & short whip
  const radioGeo = new THREE.BoxGeometry(0.055, 0.095, 0.04);
  addShadowMesh(pack, radioGeo, mats.darkMetal, [0.11, 0.21, -0.06]);
  const antGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.28, 8);
  addShadowMesh(pack, antGeo, mats.metal, [0.125, 0.37, -0.06]);

  return pack;
}
