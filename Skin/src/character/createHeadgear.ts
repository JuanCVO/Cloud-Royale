import * as THREE from 'three';
import type { CharacterMaterialSet } from './materials';

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Helmet 1: "Recon Visor" — Iconic sculpted Battle Royale tactical sci-fi helmet
 * with panoramic tinted visor, brow crest, jaw mandible armor, ear comms pods & antenna.
 */
export function buildReconHelmet(mats: CharacterMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Headgear_ReconHelmet';

  // Sleek aerodynamic upper helmet shell
  const domeGeo = new THREE.SphereGeometry(0.126, 28, 22);
  addPart(group, domeGeo, mats.armorPrimary, [0, 0.032, -0.012], [-0.08, 0, 0], [0.94, 1.0, 1.12]);

  // Dark inner ballistic skull & recessed eye-socket housing
  const linerGeo = new THREE.SphereGeometry(0.118, 22, 18);
  addPart(group, linerGeo, mats.darkMetal, [0, 0.012, -0.004], [0, 0, 0], [0.92, 0.96, 1.04]);

  // Recessed angular wrap-around tactical visor (contoured cleanly, not bulbous)
  const visorGeo = new THREE.CylinderGeometry(0.118, 0.106, 0.068, 24, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  addPart(group, visorGeo, mats.visor, [0, 0.025, 0.018], [0.1, 0, 0], [1.0, 1.0, 1.04]);

  // Subtle vertical visor nose-bridge frame for heroic sci-fi split read
  const bridgeGeo = new THREE.BoxGeometry(0.018, 0.042, 0.024);
  addPart(group, bridgeGeo, mats.armorSecondary, [0, 0.002, 0.13], [0.16, 0, 0]);

  // Aggressive overhanging brow visor hood
  const browShape = new THREE.Shape();
  browShape.moveTo(-0.102, 0);
  browShape.lineTo(-0.068, 0.044);
  browShape.lineTo(0.068, 0.044);
  browShape.lineTo(0.102, 0);
  browShape.lineTo(0.078, -0.022);
  browShape.lineTo(0, -0.032);
  browShape.lineTo(-0.078, -0.022);
  browShape.closePath();
  const browGeo = new THREE.ExtrudeGeometry(browShape, {
    depth: 0.165,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  browGeo.center();
  addPart(group, browGeo, mats.armorPrimary, [0, 0.098, 0.032], [0.24, 0, 0]);

  // Center tactical crest ridge with accent stripe
  const ridgeGeo = new THREE.BoxGeometry(0.048, 0.024, 0.22);
  addPart(group, ridgeGeo, mats.armorSecondary, [0, 0.145, -0.02], [-0.14, 0, 0]);
  const finGeo = new THREE.BoxGeometry(0.022, 0.018, 0.18);
  addPart(group, finGeo, mats.armorAccent, [0, 0.156, -0.01], [-0.14, 0, 0]);

  // Sculpted angular jaw / mandible respirator armor
  const jawShape = new THREE.Shape();
  jawShape.moveTo(-0.088, 0.034);
  jawShape.lineTo(0.088, 0.034);
  jawShape.lineTo(0.068, -0.044);
  jawShape.lineTo(0.026, -0.068);
  jawShape.lineTo(-0.026, -0.068);
  jawShape.lineTo(-0.068, -0.044);
  jawShape.closePath();
  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  jawGeo.center();
  addPart(group, jawGeo, mats.armorSecondary, [0, -0.052, 0.088], [-0.16, 0, 0]);

  // Front respirator grille & twin glowing side intake vents
  const ventGeo = new THREE.BoxGeometry(0.056, 0.03, 0.026);
  addPart(group, ventGeo, mats.metal, [0, -0.068, 0.126], [-0.15, 0, 0]);
  const microGlowGeo = new THREE.BoxGeometry(0.012, 0.008, 0.016);
  for (const side of [-1, 1] as const) {
    addPart(group, microGlowGeo, mats.emissive, [side * 0.052, -0.055, 0.122]);
  }

  // Sculpted wrap-around cheek plates + comms ear-pods
  const cheekGeo = new THREE.BoxGeometry(0.038, 0.082, 0.14);
  const earPodGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.032, 16);
  earPodGeo.rotateZ(Math.PI / 2);
  const earRingGeo = new THREE.TorusGeometry(0.032, 0.0055, 8, 18);
  earRingGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    addPart(
      group,
      cheekGeo,
      mats.armorPrimary,
      [side * 0.102, -0.028, 0.022],
      [0.14, side * 0.24, side * -0.14],
    );
    addPart(group, earPodGeo, mats.darkMetal, [side * 0.122, 0.015, -0.018]);
    addPart(group, earRingGeo, mats.armorAccent, [side * 0.139, 0.015, -0.018]);
  }

  // Right-side helmet rangefinder & left tactical mini-antenna
  const rangeGeo = new THREE.BoxGeometry(0.024, 0.032, 0.066);
  addPart(group, rangeGeo, mats.metal, [0.128, 0.055, 0.018]);
  const lensGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.012, 12);
  lensGeo.rotateX(Math.PI / 2);
  addPart(group, lensGeo, mats.emissive, [0.128, 0.055, 0.052]);

  const antGeo = new THREE.CylinderGeometry(0.003, 0.005, 0.15, 8);
  addPart(group, antGeo, mats.metal, [-0.128, 0.112, -0.032], [-0.18, 0, 0.08]);

  return group;
}

/**
 * Helmet 2: "Tactical Hood & Half-Mask" — Stealth sniper / rogue Battle Royale silhouette
 * with draped armored hood, carbon respirator mask, and glowing narrow combat visor.
 */
export function buildTacticalHood(mats: CharacterMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Headgear_TacticalHood';

  // Inner ballistic balaclava head
  const headGeo = new THREE.SphereGeometry(0.11, 22, 18);
  addPart(group, headGeo, mats.undersuit, [0, 0.018, 0], [0, 0, 0], [0.92, 1.02, 0.98]);

  // Open-front tactical hood shell covering back, crown, and sides (open toward +Z)
  const hoodBackGeo = new THREE.SphereGeometry(
    0.148,
    24,
    20,
    Math.PI * 0.82,
    Math.PI * 1.36,
    0,
    Math.PI * 0.72,
  );
  addPart(
    group,
    hoodBackGeo,
    mats.fabricPants,
    [0, 0.032, -0.012],
    [0.08, 0, 0],
    [1.02, 1.06, 1.15],
  );

  // Hood top overhanging peak visor lip
  const hoodPeakGeo = new THREE.BoxGeometry(0.19, 0.032, 0.11);
  addPart(group, hoodPeakGeo, mats.fabricPants, [0, 0.138, 0.068], [0.24, 0, 0]);

  // Sculpted front hood rim arch framing the face opening
  const archGeo = new THREE.TorusGeometry(0.132, 0.024, 12, 24, Math.PI * 1.25);
  addPart(group, archGeo, mats.armorSecondary, [0, 0.025, 0.068], [0.14, 0, -Math.PI * 0.125]);

  // Accent hood spine trim
  const hoodTrimGeo = new THREE.BoxGeometry(0.032, 0.016, 0.22);
  addPart(group, hoodTrimGeo, mats.armorAccent, [0, 0.172, -0.015], [-0.12, 0, 0]);

  // Glowing narrow stealth ocular visor cleanly visible inside hood opening
  const visorFrameGeo = new THREE.BoxGeometry(0.166, 0.048, 0.044);
  addPart(group, visorFrameGeo, mats.darkMetal, [0, 0.034, 0.092]);

  const eyeVisorGeo = new THREE.BoxGeometry(0.15, 0.032, 0.024);
  addPart(group, eyeVisorGeo, mats.visor, [0, 0.034, 0.108]);

  const eyeGlowGeo = new THREE.BoxGeometry(0.132, 0.012, 0.012);
  addPart(group, eyeGlowGeo, mats.emissive, [0, 0.034, 0.118]);

  // Carbon respirator half-mask in front of lower face
  const maskGeo = new THREE.CylinderGeometry(0.072, 0.052, 0.088, 6);
  addPart(group, maskGeo, mats.armorPrimary, [0, -0.044, 0.084], [0.2, Math.PI / 6, 0]);

  // Twin side filter canisters on respirator
  const filterGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.024, 14);
  filterGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    addPart(group, filterGeo, mats.metal, [side * 0.072, -0.052, 0.094], [0, side * -0.45, 0]);
  }

  // Draped shoulder cowl collar
  const cowlGeo = new THREE.CylinderGeometry(0.135, 0.178, 0.088, 16);
  addPart(group, cowlGeo, mats.fabricPants, [0, -0.105, -0.015]);

  return group;
}

/**
 * Helmet 3: "Goggles & Tactical Headset" — Open stylized Battle Royale vanguard hero head
 * with sculpted swept hair, forehead tactical goggles, neck gaiter, and comms headset.
 */
export function buildOpenHeadGoggles(mats: CharacterMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Headgear_GogglesHeadset';

  // Stylized sculpted cranium & jaw
  const craniumGeo = new THREE.SphereGeometry(0.108, 24, 20);
  addPart(group, craniumGeo, mats.skin, [0, 0.028, 0], [0, 0, 0], [0.92, 1.0, 0.98]);

  const jawGeo = new THREE.CylinderGeometry(0.082, 0.054, 0.095, 16);
  addPart(group, jawGeo, mats.skin, [0, -0.044, 0.015], [0.1, 0, 0], [0.92, 1, 0.96]);

  // Stylized nose bridge & brow ridge
  const noseGeo = new THREE.ConeGeometry(0.016, 0.042, 6);
  addPart(group, noseGeo, mats.skin, [0, 0.008, 0.106], [0.25, 0, 0]);

  const browGeo = new THREE.BoxGeometry(0.125, 0.018, 0.032);
  addPart(group, browGeo, mats.hair, [0, 0.046, 0.095]);

  // Focused dark eyes with subtle tactical glint
  const eyeGeo = new THREE.SphereGeometry(0.012, 10, 10);
  for (const side of [-1, 1] as const) {
    addPart(group, eyeGeo, mats.darkMetal, [side * 0.036, 0.028, 0.094], [0, 0, 0], [1.2, 0.72, 0.6]);
  }

  // Lower half-face tactical bandana / neck gaiter
  const gaiterGeo = new THREE.CylinderGeometry(0.088, 0.092, 0.09, 18);
  addPart(group, gaiterGeo, mats.armorSecondary, [0, -0.068, 0.016], [0.06, 0, 0]);
  const gaiterStripeGeo = new THREE.CylinderGeometry(0.091, 0.091, 0.014, 18);
  addPart(group, gaiterStripeGeo, mats.armorAccent, [0, -0.056, 0.018], [0.06, 0, 0]);

  // Sculpted swept-back undercut tactical hair (multi-part stylized volume)
  const hairBaseGeo = new THREE.SphereGeometry(0.114, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  addPart(group, hairBaseGeo, mats.hair, [0, 0.042, -0.012], [-0.18, 0, 0], [0.96, 1.0, 1.06]);

  const hairCrestGeo = new THREE.BoxGeometry(0.095, 0.046, 0.155);
  addPart(group, hairCrestGeo, mats.hair, [-0.008, 0.122, 0.008], [-0.22, 0.12, 0.06]);

  const hairLockGeo = new THREE.BoxGeometry(0.056, 0.036, 0.11);
  addPart(group, hairLockGeo, mats.hair, [0.035, 0.112, 0.045], [-0.15, -0.2, -0.14]);

  // Tactical goggles resting across forehead
  const strapGeo = new THREE.TorusGeometry(0.112, 0.012, 8, 28);
  strapGeo.rotateX(Math.PI / 2);
  addPart(group, strapGeo, mats.leather, [0, 0.072, -0.004], [-0.16, 0, 0]);

  const goggleFrameGeo = new THREE.BoxGeometry(0.164, 0.048, 0.048);
  addPart(group, goggleFrameGeo, mats.armorPrimary, [0, 0.088, 0.095], [-0.24, 0, 0]);

  const goggleLensGeo = new THREE.BoxGeometry(0.146, 0.034, 0.018);
  addPart(group, goggleLensGeo, mats.visor, [0, 0.09, 0.116], [-0.24, 0, 0]);

  // Tactical comms headset + boom microphone
  const headbandGeo = new THREE.TorusGeometry(0.118, 0.009, 8, 24, Math.PI);
  addPart(group, headbandGeo, mats.darkMetal, [0, 0.036, -0.005]);

  const earCupGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.028, 16);
  earCupGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    addPart(group, earCupGeo, mats.armorSecondary, [side * 0.112, 0.016, -0.004]);
  }

  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.112, 0.004, 0.006),
    new THREE.Vector3(-0.102, -0.026, 0.085),
    new THREE.Vector3(-0.042, -0.038, 0.112),
  ]);
  const micGeo = new THREE.TubeGeometry(micCurve, 12, 0.0045, 6, false);
  addPart(group, micGeo, mats.metal);

  return group;
}
