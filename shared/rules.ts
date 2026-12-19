import { SKIN_LIST } from '../Skin/src/character/characterConfig';
import type {
  AbilityDefinition,
  AbilityId,
  CoreAbilityId,
  CosmeticSkin,
  QuestionCategory,
  QuestionDifficulty,
  StormState,
} from './types';
import { WORLD_HEIGHT, WORLD_WIDTH } from './mapData';

export const PLAYER_BASE_SPEED = 220; // px/sec
export const PLAYER_MAX_HP = 100;
export const PLAYER_START_ENERGY = 20;
export const PLAYER_MAX_ENERGY = 100;
export const DUEL_RADIUS = 155;
export const DUEL_DAMAGE = 35;
export const DUEL_RECOVERY_MS = 4200;
export const CHEST_RADIUS = 48;
export const PLAYER_MAX_SHIELD = 50;

// Each chest is consumed once per match and only if it actually helps the player.
export function chestReward(player: { hp: number; shield: number; energy: number }, rare: boolean) {
  return {
    hp: Math.min(PLAYER_MAX_HP - player.hp, rare ? 50 : 25),
    shield: Math.min(PLAYER_MAX_SHIELD - player.shield, rare ? 50 : 25),
    energy: Math.min(PLAYER_MAX_ENERGY - player.energy, rare ? 30 : 15),
  };
}

export const CRYSTAL_RESPAWN_MS = 28000;
export const HEAL_STATION_COOLDOWN_MS = 25000;
export const PORTAL_COOLDOWN_MS = 6000;
export const MAX_SCORE_FROM_QUESTIONS_PER_MATCH = 420; // Anti-exploitation cap

export const MAX_PLAYERS = 30;
export const TOPIC_LABELS: Record<QuestionCategory, string> = {
  aws_compute: 'La nube y AWS',
  ai_bedrock: 'Inteligencia artificial',
  aws_storage: 'Archivos y almacenamiento',
  networking: 'Internet y redes',
  databases: 'Datos y tablas',
  security: 'Cuidado de tu cuenta',
  math_logic: 'Matemáticas y lógica',
  devops_code: 'Primeros pasos en programación',
};

export const COSMETIC_SKINS: CosmeticSkin[] = SKIN_LIST.map(skin => ({
  id: skin.id,
  name: skin.name,
  title: skin.subtitle,
  primaryColor: skin.swatchPrimary,
  accentColor: skin.swatchAccent,
  visorColor: skin.visorColor,
}));

export const ABILITIES: Record<AbilityId, AbilityDefinition> = {
  lambda_strike: {
    id: 'lambda_strike',
    name: 'Lambda Strike',
    keyBind: '1 / Click',
    energyCost: 10,
    damage: 15,
    cooldownMs: 450,
    projectileSpeed: 640,
    projectileRadius: 8,
    colorHex: '#FF9900',
    roleLabel: '15 HP · Proyectil',
    implementedInCore: false,
  },
  shield_protection: {
    id: 'shield_protection',
    name: 'Escudo',
    keyBind: 'Q',
    energyCost: 20,
    damage: 0,
    shieldAmount: 15,
    cooldownMs: 7000,
    colorHex: '#00BFFF',
    roleLabel: '+15 de escudo',
    implementedInCore: true,
  },
  logic_burst: {
    id: 'logic_burst',
    name: 'Logic Burst',
    keyBind: 'R / 3',
    energyCost: 30,
    damage: 35,
    cooldownMs: 8000,
    projectileSpeed: 540,
    projectileRadius: 14,
    colorHex: '#EAB308',
    roleLabel: '35 HP · Pesado',
    implementedInCore: false,
  },
  cloudfront_dash: {
    id: 'cloudfront_dash',
    name: 'Impulso',
    keyBind: 'Shift',
    energyCost: 15,
    damage: 0,
    dashDistance: 175,
    cooldownMs: 5000,
    colorHex: '#00F5FF',
    roleLabel: 'Dash evasivo',
    implementedInCore: true,
  },
  // Modular regional ability definitions prepared for expansion
  ergo_companion: {
    id: 'ergo_companion',
    name: 'Ergo Companion',
    keyBind: 'R',
    energyCost: 25,
    damage: 12,
    cooldownMs: 14000,
    colorHex: '#8B5CF6',
    roleLabel: 'Dron autónomo de soporte',
    implementedInCore: false,
  },
  glacier_freeze: {
    id: 'glacier_freeze',
    name: 'Glacier Freeze',
    keyBind: 'R',
    energyCost: 20,
    damage: 10,
    cooldownMs: 10000,
    colorHex: '#22C55E',
    roleLabel: 'Ralentiza rivales cercanos',
    implementedInCore: false,
  },
  dynamo_boost: {
    id: 'dynamo_boost',
    name: 'Dynamo Boost',
    keyBind: 'R',
    energyCost: 20,
    damage: 0,
    cooldownMs: 12000,
    colorHex: '#14B8A6',
    roleLabel: 'Reduce enfriamientos',
    implementedInCore: false,
  },
  deployment_surge: {
    id: 'deployment_surge',
    name: 'Deployment Surge',
    keyBind: 'R',
    energyCost: 25,
    damage: 0,
    cooldownMs: 14000,
    colorHex: '#F97316',
    roleLabel: 'Velocidad y regeneración',
    implementedInCore: false,
  },
};

export const CORE_ABILITY_LIST: CoreAbilityId[] = [
  'shield_protection',
  'cloudfront_dash',
];

export interface StormPhaseConfig {
  name: string;
  startSec: number;
  endSec: number;
  startRadius: number;
  targetRadius: number;
  damagePerSecond: number;
}

export const STORM_PHASES: StormPhaseConfig[] = [
  { name: 'Exploración', startSec: 0, endSec: 60, startRadius: 1750, targetRadius: 1750, damagePerSecond: 0 },
  { name: 'Primera Reducción', startSec: 60, endSec: 120, startRadius: 1750, targetRadius: 1100, damagePerSecond: 2 },
  { name: 'Supervivencia', startSec: 120, endSec: 180, startRadius: 1100, targetRadius: 700, damagePerSecond: 5 },
  { name: 'Zona Crítica', startSec: 180, endSec: 240, startRadius: 700, targetRadius: 400, damagePerSecond: 8 },
  { name: 'Arena Final', startSec: 240, endSec: 300, startRadius: 400, targetRadius: 160, damagePerSecond: 12 },
];

export function computeStormState(elapsedSec: number): StormState {
  const centerX = WORLD_WIDTH / 2;
  const centerY = WORLD_HEIGHT / 2;

  if (elapsedSec >= 300) {
    const overtime = elapsedSec - 300;
    const radius = Math.max(40, 160 - overtime * 4);
    return {
      phaseIndex: 5,
      phaseName: 'Muerte Súbita',
      centerX,
      centerY,
      currentRadius: Math.round(radius),
      targetRadius: 40,
      nextRadius: 40,
      damagePerSecond: 18,
      timeToNextPhaseSec: 0,
      warningActive: true,
      suddenDeath: true,
    };
  }

  let idx = 0;
  for (let i = 0; i < STORM_PHASES.length; i++) {
    if (elapsedSec >= STORM_PHASES[i].startSec && elapsedSec < STORM_PHASES[i].endSec) {
      idx = i;
      break;
    }
  }

  const phase = STORM_PHASES[idx];
  const progress = Math.max(
    0,
    Math.min(1, (elapsedSec - phase.startSec) / (phase.endSec - phase.startSec))
  );
  const currentRadius = phase.startRadius + (phase.targetRadius - phase.startRadius) * progress;
  const nextPhase = STORM_PHASES[Math.min(idx + 1, STORM_PHASES.length - 1)];
  const timeToNextPhaseSec = Math.max(0, Math.ceil(phase.endSec - elapsedSec));

  return {
    phaseIndex: idx,
    phaseName: phase.name,
    centerX,
    centerY,
    currentRadius: Math.round(currentRadius),
    targetRadius: phase.targetRadius,
    nextRadius: nextPhase.targetRadius,
    damagePerSecond: phase.damagePerSecond,
    timeToNextPhaseSec,
    warningActive: timeToNextPhaseSec <= 10,
    suddenDeath: false,
  };
}

export function isOutsideStorm(x: number, y: number, storm: StormState): boolean {
  const dx = x - storm.centerX;
  const dy = y - storm.centerY;
  return dx * dx + dy * dy > storm.currentRadius * storm.currentRadius;
}

export function applyDamageWithShield(
  hp: number,
  shield: number,
  rawDamage: number
): { hp: number; shield: number; absorbed: number; hpDamage: number } {
  const dmg = Math.max(0, rawDamage);
  const absorbed = Math.min(shield, dmg);
  const remaining = dmg - absorbed;
  const newShield = Math.max(0, shield - absorbed);
  const newHp = Math.max(0, hp - remaining);
  return {
    hp: newHp,
    shield: newShield,
    absorbed,
    hpDamage: remaining,
  };
}

export function getQuestionPoints(difficulty: QuestionDifficulty): number {
  switch (difficulty) {
    case 'easy':
      return 10;
    case 'medium':
      return 20;
    case 'hard':
      return 35;
    case 'expert':
      return 50;
  }
}

export function getPlacementPoints(position: number): number {
  if (position === 1) return 500;
  if (position === 2) return 300;
  if (position === 3) return 150;
  return 0;
}

export function calculateMatchScore(params: {
  finalPosition: number;
  kills: number;
  questionScoreAccumulated: number;
}): number {
  const placement = getPlacementPoints(params.finalPosition);
  const killPoints = Math.max(0, params.kills) * 50;
  const cappedQuestionPoints = Math.min(
    MAX_SCORE_FROM_QUESTIONS_PER_MATCH,
    Math.max(0, params.questionScoreAccumulated)
  );
  return placement + killPoints + cappedQuestionPoints;
}

export function computeArchitectTier(totalScore: number): string {
  if (totalScore >= 8000) return 'Principal Architect';
  if (totalScore >= 4000) return 'Solutions Architect';
  if (totalScore >= 1800) return 'Cloud Engineer';
  if (totalScore >= 600) return 'Associate Builder';
  return 'Cloud Initiate';
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-\sáéíóúÁÉÍÓÚñÑ]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 18)
    .trim();
  return cleaned;
}

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export function generateRoomCode(): string {
  const chars = ROOM_CODE_ALPHABET;
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function normalizeMoveVector(dx: number, dy: number): { nx: number; ny: number } {
  const len = Math.hypot(dx, dy);
  if (len < 0.0001) return { nx: 0, ny: 0 };
  if (len <= 1) return { nx: dx, ny: dy };
  return { nx: dx / len, ny: dy / len };
}
