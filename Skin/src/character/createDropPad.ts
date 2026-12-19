import * as THREE from 'three';

export interface DropPadHandle {
  group: THREE.Group;
  setAccentColor: (hex: string) => void;
  setContactShadowScale: (scale: number, opacity: number) => void;
  dispose: () => void;
}

function createPadDeckTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Radial brushed steel deck
  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.5);
  bg.addColorStop(0, '#2c3340');
  bg.addColorStop(0.65, '#1f2530');
  bg.addColorStop(1, '#151922');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle floor grid seams
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let i = 0; i < size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric drop-zone rings
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 185, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 146, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Compass degree tick marks
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.26)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? 194 : 202;
    const outer = 216;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Center crosshairs
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 48, cy);
  ctx.lineTo(cx + 48, cy);
  ctx.moveTo(cx, cy - 48);
  ctx.lineTo(cx, cy + 48);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    8,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

export function createDropPad(
  accentHex: string,
  maxAniso: number,
): DropPadHandle {
  const group = new THREE.Group();
  group.name = 'TacticalDropPad';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const deckTex = createPadDeckTexture(maxAniso);
  const shadowTex = createContactShadowTexture();
  textures.push(deckTex, shadowTex);

  // Ground studio floor plane seamlessly fading into fog
  const groundGeo = new THREE.CircleGeometry(28, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x11151e,
    roughness: 0.92,
    metalness: 0.08,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.14;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  geometries.push(groundGeo);
  materials.push(groundMat);

  // Lower beveled octagonal pedestal plinth (y from -0.14 to -0.02)
  const plinthGeo = new THREE.CylinderGeometry(1.38, 1.56, 0.12, 8);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x1b202b,
    roughness: 0.62,
    metalness: 0.45,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -0.08;
  plinth.rotation.y = Math.PI / 8;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);
  geometries.push(plinthGeo);
  materials.push(plinthMat);

  // Main upper brushed steel deck (top flush at y = 0.0)
  const deckGeo = new THREE.CylinderGeometry(1.22, 1.28, 0.05, 32);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: deckTex,
    roughness: 0.46,
    metalness: 0.52,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.025;
  deck.receiveShadow = true;
  group.add(deck);
  geometries.push(deckGeo);
  materials.push(deckMat);

  // Metallic outer collar ring
  const ringGeo = new THREE.TorusGeometry(1.24, 0.026, 12, 48);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x4b5566,
    roughness: 0.28,
    metalness: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = -0.015;
  group.add(ring);
  geometries.push(ringGeo);
  materials.push(ringMat);

  // Recessed emissive accent arc strips around pedestal rim
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.15,
  });
  materials.push(accentMat);

  const stripGeo = new THREE.BoxGeometry(0.42, 0.018, 0.036);
  const pylonGeo = new THREE.BoxGeometry(0.14, 0.11, 0.24);
  geometries.push(stripGeo, pylonGeo);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const holder = new THREE.Group();
    holder.rotation.y = angle;

    const pylon = new THREE.Mesh(pylonGeo, plinthMat);
    pylon.position.set(0, -0.04, 1.32);
    pylon.rotation.x = 0.22;
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    holder.add(pylon);

    const strip = new THREE.Mesh(stripGeo, accentMat);
    strip.position.set(0, -0.01, 1.24);
    holder.add(strip);

    group.add(holder);
  }

  // Soft radial contact shadow disc grounded cleanly above deck
  const contactGeo = new THREE.CircleGeometry(0.68, 32);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.y = 0.006;
  group.add(contactShadow);
  geometries.push(contactGeo);
  materials.push(contactMat);

  // Subtle recessed outer studio floor ring for clean depth framing
  const outerRingGeo = new THREE.RingGeometry(2.15, 2.22, 64);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x2c3648,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.position.y = -0.132;
  group.add(outerRing);
  geometries.push(outerRingGeo);
  materials.push(outerRingMat);

  return {
    group,
    setAccentColor(hex: string) {
      accentMat.color.set(hex);
      accentMat.emissive.set(hex);
    },
    setContactShadowScale(scale: number, opacity: number) {
      contactShadow.scale.setScalar(scale);
      contactMat.opacity = opacity;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
