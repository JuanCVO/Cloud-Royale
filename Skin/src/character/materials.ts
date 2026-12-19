import * as THREE from 'three';
import type { SkinPalette } from './characterConfig';

export interface CharacterMaterialSet {
  armorPrimary: THREE.MeshPhysicalMaterial;
  armorSecondary: THREE.MeshStandardMaterial;
  armorAccent: THREE.MeshPhysicalMaterial;
  undersuit: THREE.MeshStandardMaterial;
  fabricPants: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  visor: THREE.MeshPhysicalMaterial;
  emissive: THREE.MeshStandardMaterial;
  thrusterFlame: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  weaponBody: THREE.MeshStandardMaterial;
  weaponGrip: THREE.MeshStandardMaterial;
  bladeEdge: THREE.MeshPhysicalMaterial;
  decalPlate: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  applyPalette: (palette: SkinPalette) => void;
  setWireframe: (enabled: boolean) => void;
  dispose: () => void;
}

function createHexWeaveBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, size, size);

  const step = 16;
  ctx.strokeStyle = '#999999';
  ctx.lineWidth = 2;
  for (let y = -step; y < size + step; y += step) {
    for (let x = -step; x < size + step; x += step) {
      const offset = ((Math.floor(y / step) % 2) * step) / 2;
      ctx.beginPath();
      ctx.moveTo(x + offset + step * 0.5, y);
      ctx.lineTo(x + offset + step, y + step * 0.5);
      ctx.lineTo(x + offset + step * 0.5, y + step);
      ctx.lineTo(x + offset, y + step * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#7c7c7c';
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrushedMetalBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random streaks for brushed titanium feel
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 420; i++) {
    const y = rand() * size;
    const alpha = 0.08 + rand() * 0.14;
    const shade = rand() > 0.5 ? 215 : 48;
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},${alpha})`;
    ctx.lineWidth = 1 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRipstopBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#929292';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.strokeStyle = '#b4b4b4';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createVisorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#d4d4d4');
  grad.addColorStop(1, '#8c8c8c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine hexagonal optical grid inside visor
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 0; x < size; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, size);
    ctx.stroke();
  }

  // Subtle horizontal optical glint bar
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, size * 0.44, size, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createShoulderDecalTexture(
  palette: SkinPalette,
  maxAniso: number,
  existing?: THREE.CanvasTexture,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = existing
    ? (existing.image as HTMLCanvasElement)
    : document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.armorPrimary;
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic bevel border
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Diagonal tactical stripe
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(0, 172);
  ctx.lineTo(size, 118);
  ctx.lineTo(size, 152);
  ctx.lineTo(0, 206);
  ctx.closePath();
  ctx.fill();

  // Secondary dark band
  ctx.fillStyle = palette.armorSecondary;
  ctx.fillRect(0, 212, size, 44);

  // Crisp unit stencil "07"
  ctx.fillStyle = palette.armorSecondary;
  ctx.font = '700 84px "Oxanium", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('07', size * 0.5, 92);

  // Small chevron mark
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(size * 0.36, 36);
  ctx.lineTo(size * 0.5, 22);
  ctx.lineTo(size * 0.64, 36);
  ctx.stroke();

  if (existing) {
    existing.needsUpdate = true;
    return existing;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCharacterMaterials(
  initialPalette: SkinPalette,
  maxAniso: number,
): CharacterMaterialSet {
  const hexBump = createHexWeaveBumpTexture(maxAniso);
  const metalBump = createBrushedMetalBumpTexture(maxAniso);
  const ripstopBump = createRipstopBumpTexture(maxAniso);
  const visorTex = createVisorTexture(maxAniso);
  const decalTex = createShoulderDecalTexture(initialPalette, maxAniso);

  const armorPrimary = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.armorPrimary),
    roughness: 0.34,
    metalness: 0.24,
    clearcoat: 0.28,
    clearcoatRoughness: 0.32,
    bumpMap: metalBump,
    bumpScale: 0.004,
  });

  const armorSecondary = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.armorSecondary),
    roughness: 0.48,
    metalness: 0.36,
    bumpMap: metalBump,
    bumpScale: 0.006,
  });

  const armorAccent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.accent),
    roughness: 0.26,
    metalness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });

  const undersuit = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.undersuit),
    roughness: 0.82,
    metalness: 0.08,
    bumpMap: hexBump,
    bumpScale: 0.014,
  });

  const fabricPants = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.fabricPants),
    roughness: 0.88,
    metalness: 0.03,
    bumpMap: ripstopBump,
    bumpScale: 0.012,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.metal),
    roughness: 0.24,
    metalness: 0.88,
    bumpMap: metalBump,
    bumpScale: 0.008,
  });

  const darkMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#222731'),
    roughness: 0.34,
    metalness: 0.82,
    bumpMap: metalBump,
    bumpScale: 0.006,
  });

  const leather = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.leather),
    roughness: 0.68,
    metalness: 0.08,
    bumpMap: ripstopBump,
    bumpScale: 0.008,
  });

  const visor = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPalette.visorColor),
    map: visorTex,
    emissive: new THREE.Color(initialPalette.visorEmissive),
    emissiveIntensity: 0.48,
    roughness: 0.08,
    metalness: 0.76,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const emissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.glowColor),
    emissive: new THREE.Color(initialPalette.glowColor),
    emissiveIntensity: 1.7,
    roughness: 0.2,
    metalness: 0.1,
  });

  const thrusterFlame = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.glowColor),
    emissive: new THREE.Color(initialPalette.glowColor),
    emissiveIntensity: 1.2,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.85,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.skinTone),
    roughness: 0.66,
    metalness: 0.02,
  });

  const hair = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialPalette.hairColor),
    roughness: 0.78,
    metalness: 0.05,
  });

  const weaponBody = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2b313d'),
    roughness: 0.32,
    metalness: 0.78,
    bumpMap: metalBump,
    bumpScale: 0.005,
  });

  const weaponGrip = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191c22'),
    roughness: 0.86,
    metalness: 0.08,
    bumpMap: hexBump,
    bumpScale: 0.01,
  });

  const bladeEdge = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8e2ee'),
    roughness: 0.12,
    metalness: 0.96,
    clearcoat: 0.6,
  });

  const decalPlate = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: decalTex,
    roughness: 0.36,
    metalness: 0.22,
  });

  const allMaterials: THREE.Material[] = [
    armorPrimary,
    armorSecondary,
    armorAccent,
    undersuit,
    fabricPants,
    metal,
    darkMetal,
    leather,
    visor,
    emissive,
    thrusterFlame,
    skin,
    hair,
    weaponBody,
    weaponGrip,
    bladeEdge,
    decalPlate,
  ];

  const textures = [hexBump, metalBump, ripstopBump, visorTex, decalTex];

  function applyPalette(palette: SkinPalette) {
    armorPrimary.color.set(palette.armorPrimary);
    armorSecondary.color.set(palette.armorSecondary);
    armorAccent.color.set(palette.accent);
    undersuit.color.set(palette.undersuit);
    fabricPants.color.set(palette.fabricPants);
    metal.color.set(palette.metal);
    leather.color.set(palette.leather);
    visor.color.set(palette.visorColor);
    visor.emissive.set(palette.visorEmissive);
    emissive.color.set(palette.glowColor);
    emissive.emissive.set(palette.glowColor);
    thrusterFlame.color.set(palette.glowColor);
    thrusterFlame.emissive.set(palette.glowColor);
    skin.color.set(palette.skinTone);
    hair.color.set(palette.hairColor);
    createShoulderDecalTexture(palette, maxAniso, decalTex);
  }

  function setWireframe(enabled: boolean) {
    for (const mat of allMaterials) {
      if ('wireframe' in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    }
  }

  function dispose() {
    for (const mat of allMaterials) {
      mat.dispose();
    }
    for (const tex of textures) {
      tex.dispose();
    }
  }

  return {
    armorPrimary,
    armorSecondary,
    armorAccent,
    undersuit,
    fabricPants,
    metal,
    darkMetal,
    leather,
    visor,
    emissive,
    thrusterFlame,
    skin,
    hair,
    weaponBody,
    weaponGrip,
    bladeEdge,
    decalPlate,
    textures,
    applyPalette,
    setWireframe,
    dispose,
  };
}
