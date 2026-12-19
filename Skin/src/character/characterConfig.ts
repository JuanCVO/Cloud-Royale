export type SkinId = 'arctic' | 'shadow' | 'desert' | 'cobalt';
export type HelmetId = 'recon' | 'hood' | 'goggles';
export type WeaponId = 'rifle' | 'smg' | 'blade' | 'none';
export type BackpackId = 'thruster' | 'field' | 'none';
export type AnimationId = 'idle' | 'run' | 'aim' | 'drop' | 'victory';
export type CameraPresetId = 'full' | 'bust' | 'profile' | 'back';

export interface SkinPalette {
  id: SkinId;
  name: string;
  subtitle: string;
  swatchPrimary: string;
  swatchAccent: string;
  armorPrimary: string;
  armorSecondary: string;
  undersuit: string;
  fabricPants: string;
  accent: string;
  metal: string;
  leather: string;
  visorColor: string;
  visorEmissive: string;
  glowColor: string;
  skinTone: string;
  hairColor: string;
}

export interface CharacterPreset {
  skin: SkinId;
  helmet: HelmetId;
  weapon: WeaponId;
  backpack: BackpackId;
  animation: AnimationId;
  camera: CameraPresetId;
}

export interface CameraPresetSpec {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const STORAGE_KEY = 'kestrel07_br_character_preset_v1';

export const DEFAULT_PRESET: CharacterPreset = {
  skin: 'arctic',
  helmet: 'recon',
  weapon: 'rifle',
  backpack: 'thruster',
  animation: 'idle',
  camera: 'full',
};

export const SKINS: Record<SkinId, SkinPalette> = {
  arctic: {
    id: 'arctic',
    name: 'Vanguardia Ártica',
    subtitle: 'Cerámica blanca y ámbar táctico',
    swatchPrimary: '#dce2ec',
    swatchAccent: '#ea6a24',
    armorPrimary: '#cfd7e4',
    armorSecondary: '#242b37',
    undersuit: '#171c24',
    fabricPants: '#313a48',
    accent: '#ea6a24',
    metal: '#647082',
    leather: '#22262e',
    visorColor: '#f08c24',
    visorEmissive: '#b84f0a',
    glowColor: '#ff8a2b',
    skinTone: '#d6a17c',
    hairColor: '#1f232b',
  },
  shadow: {
    id: 'shadow',
    name: 'Sombra Nocturna',
    subtitle: 'Grafito obsidiana y óptica cian',
    swatchPrimary: '#242936',
    swatchAccent: '#18b8d6',
    armorPrimary: '#232833',
    armorSecondary: '#151820',
    undersuit: '#11141b',
    fabricPants: '#202630',
    accent: '#18b8d6',
    metal: '#5b6678',
    leather: '#17191f',
    visorColor: '#22d3ee',
    visorEmissive: '#0891b2',
    glowColor: '#22d3ee',
    skinTone: '#cfa082',
    hairColor: '#15171c',
  },
  desert: {
    id: 'desert',
    name: 'Desierto Kestrel',
    subtitle: 'Arena táctica y acero pavonado',
    swatchPrimary: '#c6ad88',
    swatchAccent: '#d99b26',
    armorPrimary: '#c2a882',
    armorSecondary: '#474f3c',
    undersuit: '#2a2e25',
    fabricPants: '#4b5040',
    accent: '#d99b26',
    metal: '#51565e',
    leather: '#3b2d22',
    visorColor: '#eab308',
    visorEmissive: '#b45309',
    glowColor: '#f5b025',
    skinTone: '#c68d65',
    hairColor: '#29221c',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalto Urbano',
    subtitle: 'Acero azul marino y señal carmesí',
    swatchPrimary: '#2c4268',
    swatchAccent: '#e54836',
    armorPrimary: '#2e4469',
    armorSecondary: '#1d2638',
    undersuit: '#171c26',
    fabricPants: '#303949',
    accent: '#e54836',
    metal: '#7c8899',
    leather: '#222429',
    visorColor: '#f97316',
    visorEmissive: '#c2410c',
    glowColor: '#f0523c',
    skinTone: '#d9a888',
    hairColor: '#1c2028',
  },
};

export const SKIN_LIST: SkinPalette[] = [
  SKINS.arctic,
  SKINS.shadow,
  SKINS.desert,
  SKINS.cobalt,
];

export const HELMET_OPTIONS: Array<{ id: HelmetId; label: string }> = [
  { id: 'recon', label: 'Casco Visor' },
  { id: 'hood', label: 'Capucha Táctica' },
  { id: 'goggles', label: 'Gafas y Radio' },
];

export const WEAPON_OPTIONS: Array<{ id: WeaponId; label: string }> = [
  { id: 'rifle', label: 'Rifle Valkyrie' },
  { id: 'smg', label: 'Subfusil Viper' },
  { id: 'blade', label: 'Hoja Táctica' },
  { id: 'none', label: 'Sin Arma' },
];

export const BACKPACK_OPTIONS: Array<{ id: BackpackId; label: string }> = [
  { id: 'thruster', label: 'Propulsor Aéreo' },
  { id: 'field', label: 'Mochila Asalto' },
  { id: 'none', label: 'Ligero' },
];

export const ANIMATION_OPTIONS: Array<{ id: AnimationId; label: string }> = [
  { id: 'idle', label: 'Reposo' },
  { id: 'run', label: 'Correr' },
  { id: 'aim', label: 'Apuntar' },
  { id: 'drop', label: 'Caída' },
  { id: 'victory', label: 'Victoria' },
];

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetSpec> = {
  full: {
    id: 'full',
    label: 'Cuerpo entero',
    position: [0.58, 1.42, 4.25],
    target: [0, 0.76, 0],
  },
  bust: {
    id: 'bust',
    label: 'Casco y busto',
    position: [0.32, 1.66, 1.32],
    target: [0, 1.48, 0.02],
  },
  profile: {
    id: 'profile',
    label: 'Perfil 3/4',
    position: [2.65, 1.42, 2.65],
    target: [0, 0.82, 0],
  },
  back: {
    id: 'back',
    label: 'Mochila',
    position: [-1.15, 1.48, -2.7],
    target: [0, 1.06, -0.05],
  },
};

export const CAMERA_PRESET_LIST: CameraPresetSpec[] = [
  CAMERA_PRESETS.full,
  CAMERA_PRESETS.bust,
  CAMERA_PRESETS.profile,
  CAMERA_PRESETS.back,
];

const VALID_SKINS = new Set<string>(Object.keys(SKINS));
const VALID_HELMETS = new Set<string>(HELMET_OPTIONS.map((o) => o.id));
const VALID_WEAPONS = new Set<string>(WEAPON_OPTIONS.map((o) => o.id));
const VALID_BACKPACKS = new Set<string>(BACKPACK_OPTIONS.map((o) => o.id));
const VALID_ANIMATIONS = new Set<string>(ANIMATION_OPTIONS.map((o) => o.id));
const VALID_CAMERAS = new Set<string>(Object.keys(CAMERA_PRESETS));

export function parsePreset(raw: unknown): CharacterPreset {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PRESET };
  }
  const obj = raw as Record<string, unknown>;
  return {
    skin:
      typeof obj.skin === 'string' && VALID_SKINS.has(obj.skin)
        ? (obj.skin as SkinId)
        : DEFAULT_PRESET.skin,
    helmet:
      typeof obj.helmet === 'string' && VALID_HELMETS.has(obj.helmet)
        ? (obj.helmet as HelmetId)
        : DEFAULT_PRESET.helmet,
    weapon:
      typeof obj.weapon === 'string' && VALID_WEAPONS.has(obj.weapon)
        ? (obj.weapon as WeaponId)
        : DEFAULT_PRESET.weapon,
    backpack:
      typeof obj.backpack === 'string' && VALID_BACKPACKS.has(obj.backpack)
        ? (obj.backpack as BackpackId)
        : DEFAULT_PRESET.backpack,
    animation:
      typeof obj.animation === 'string' && VALID_ANIMATIONS.has(obj.animation)
        ? (obj.animation as AnimationId)
        : DEFAULT_PRESET.animation,
    camera:
      typeof obj.camera === 'string' && VALID_CAMERAS.has(obj.camera)
        ? (obj.camera as CameraPresetId)
        : DEFAULT_PRESET.camera,
  };
}
