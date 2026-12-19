export type RegionId =
  | 'compute_city'
  | 'bedrock_lab'
  | 'storage_valley'
  | 'network_district'
  | 'cloud_nexus'
  | 'database_city'
  | 'security_fortress'
  | 'logic_arena'
  | 'devops_factory';

export type QuestionCategory =
  | 'aws_compute'
  | 'ai_bedrock'
  | 'aws_storage'
  | 'networking'
  | 'databases'
  | 'security'
  | 'math_logic'
  | 'devops_code';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type QuestionType = 'multiple_choice' | 'numeric' | 'true_false';

export type AbilityId =
  | 'lambda_strike'
  | 'shield_protection'
  | 'logic_burst'
  | 'cloudfront_dash'
  | 'ergo_companion'
  | 'glacier_freeze'
  | 'dynamo_boost'
  | 'deployment_surge';

export type CoreAbilityId = 'shield_protection' | 'cloudfront_dash';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';

export type ResolvedGraphicsTier = 'low' | 'medium' | 'high' | 'ultra';

export type GraphicsEnginePreference = 'auto' | 'webgpu' | 'webgl2';

export type ActiveGraphicsApi = 'WebGPU' | 'WebGL 2';

export type FpsLimitOption = 30 | 60 | 120 | 144 | 180 | 0; // 0 = unlimited

export interface GraphicsPreferences {
  engine: GraphicsEnginePreference;
  quality: GraphicsQuality;
  resolutionScale: number; // 0.55 - 1.0
  shadows: boolean;
  particles: boolean;
  antialias: boolean;
  postProcessing: boolean;
  fpsLimit: FpsLimitOption;
  showFpsCounter: boolean;
  showPerfStats: boolean;
}

export interface PerformanceTelemetry {
  activeApi: ActiveGraphicsApi;
  webGpuSupported: boolean;
  webGl2Supported: boolean;
  isSoftwareRenderer: boolean;
  gpuRendererLabel: string | null;
  fps: number;
  avgFps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  visiblePlayers: number;
  latencyMs: number;
  resolutionScale: number;
  activeQuality: ResolvedGraphicsTier;
}

export type MatchMode = 'competitive' | 'training';

export type RoomStatus = 'waiting' | 'countdown' | 'playing' | 'finished';


export interface CosmeticSkin {
  id: string;
  name: string;
  title: string;
  primaryColor: string;
  accentColor: string;
  visorColor: string;
}

export interface RegionDefinition {
  id: RegionId;
  name: string;
  subtitle: string;
  category: QuestionCategory | 'mixed';
  colorHex: string;
  accentHex: string;
  floorHex: string;
  signatureAbility: AbilityId;
  bounds: { x: number; y: number; width: number; height: number };
}

export interface ObstacleRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'wall' | 'server_rack' | 'lab_pod' | 'vault' | 'tower' | 'pillar' | 'fortress_wall' | 'console_block';
  regionId: RegionId;
  accentHex: string;
  destructible?: boolean;
}

export interface ChestNode {
  id: string;
  x: number;
  y: number;
  regionId: RegionId;
  rare: boolean;
}

export interface HealingStation {
  id: string;
  x: number;
  y: number;
  regionId: RegionId;
  healAmount: number;
}

export interface PortalNode {
  id: string;
  pairId: string;
  targetId: string;
  x: number;
  y: number;
  colorHex: string;
  label: string;
}

export interface CrystalNode {
  id: string;
  x: number;
  y: number;
  energyValue: number;
  regionId: RegionId;
}

export interface SpawnPoint {
  id: number;
  x: number;
  y: number;
  regionId: RegionId;
}

export interface MapDefinition {
  version: string;
  name: string;
  worldWidth: number;
  worldHeight: number;
  tileSize: number;
  cols: number;
  rows: number;
  regions: RegionDefinition[];
  obstacles: ObstacleRect[];
  chests: ChestNode[];
  healingStations: HealingStation[];
  portals: PortalNode[];
  crystals: CrystalNode[];
  spawnPoints: SpawnPoint[];
}

export interface AbilityDefinition {
  id: AbilityId;
  name: string;
  keyBind: string;
  energyCost: number;
  damage: number;
  shieldAmount?: number;
  shieldDurationMs?: number;
  dashDistance?: number;
  cooldownMs: number;
  projectileSpeed?: number;
  projectileRadius?: number;
  colorHex: string;
  roleLabel: string;
  implementedInCore: boolean;
}

export interface QuestionRecord {
  id: string;
  category: QuestionCategory;
  subcategory: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  explanation: string;
  sourceUrl: string;
  timeLimit: number;
  energyReward: number;
  validated: boolean;
  active: boolean;
  topicName?: string;
  generatedBy?: 'amazon-bedrock';
}

export interface ClientQuestionPayload {
  attemptId: string;
  questionId: string;
  category: QuestionCategory;
  subcategory: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  questionText: string;
  options: string[] | null;
  timeLimit: number;
  energyReward: number;
  expiresAt: number;
  topicName?: string;
  createdWithBedrock?: boolean;
}

export type ChestReward = { hp: number; shield: number; energy: number };

export interface ChestQuestion extends ClientQuestionPayload {
  kind: 'chest';
  rare: boolean;
  reward: ChestReward;
}

export type ActiveQuestion = DuelQuestion | ChestQuestion;

export interface DuelQuestion extends ClientQuestionPayload {
  kind: 'duel';
  rival: string;
  rivalHp: number;
  rivalShield: number;
  damage: number;
  answered: boolean;
}

export type QuestionAnswerResult = DuelResult | ChestResult;

export interface ChestResult {
  attemptId: string;
  outcome: 'opened' | 'incorrect' | 'expired' | 'skipped';
  correctAnswer: string;
  explanation: string;
  reward: ChestReward | null;
}

export interface DuelResult {
  attemptId: string;
  outcome: 'won' | 'lost' | 'draw' | 'cancelled';
  correctAnswer: string;
  explanation: string;
  damage: number;
  absorbed: number;
  eliminated: boolean;
}

export interface PlayerSnapshot {
  id: string;
  username: string;
  skinId: string;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  maxEnergy: number;
  alive: boolean;
  kills: number;
  score: number;
  correctAnswers: number;
  incorrectAnswers: number;
  dueling: boolean;
  duelReadyAt: number;
  cooldowns: Record<CoreAbilityId, number>;
  lastHitAt: number;
}

export interface CrystalRuntimeState {
  id: string;
  availableAt: number;
}

export interface HealStationRuntimeState {
  id: string;
  availableAt: number;
}

export interface StormState {
  phaseIndex: number;
  phaseName: string;
  centerX: number;
  centerY: number;
  currentRadius: number;
  targetRadius: number;
  nextRadius: number;
  damagePerSecond: number;
  timeToNextPhaseSec: number;
  warningActive: boolean;
  suddenDeath: boolean;
}

export interface KillFeedItem {
  id: string;
  killerName: string;
  victimName: string;
  cause: string;
  timestamp: number;
}

export interface CombatEffectEvent {
  id: string;
  type: 'hit' | 'kill' | 'shield' | 'dash' | 'heal' | 'portal' | 'crystal';
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  value?: number;
  colorHex: string;
}

export interface MatchTickPayload {
  serverTime: number;
  elapsedSec: number;
  mode: MatchMode;
  roomCode: string;
  aliveCount: number;
  totalPlayers: number;
  players: PlayerSnapshot[];
  openedChests: string[];
  reservedChests: string[];
  crystals: CrystalRuntimeState[];
  healStations: HealStationRuntimeState[];
  storm: StormState;
  effects: CombatEffectEvent[];
}

export interface LobbyPlayer {
  id: string;
  username: string;
  skinId: string;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
}

export type RoomTopicStatus = 'preparing' | 'ready' | 'bank';

export interface RoomTopicState {
  status: RoomTopicStatus;
  name: string | null; // null in preparing and when the model rejected the topic
  questionCount: number | null; // only in ready
  notice: string | null; // friendly message in bank
}

export interface RoomStatePayload {
  roomCode: string;
  mode: MatchMode;
  status: RoomStatus;
  hostId: string;
  maxPlayers: number;
  countdownSec: number | null;
  players: LobbyPlayer[];
  topic?: RoomTopicState;
}

export interface MatchPlayerResult {
  playerId: string;
  username: string;
  skinId: string;
  isBot: boolean;
  finalPosition: number;
  kills: number;
  score: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
  survivalTimeSec: number;
  categoryBreakdown: Record<string, { correct: number; total: number }>;
}

export interface MatchFinishedPayload {
  matchId: string;
  roomCode: string;
  mode: MatchMode;
  durationSec: number;
  winnerId: string | null;
  winnerName: string;
  persistedToNeon: boolean;
  countsForRanking?: boolean; // absent = true
  standings: MatchPlayerResult[];
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  username: string;
  avatar: string;
  tier: string;
  victories: number;
  kills: number;
  accuracy: number;
  score: number;
  matchesPlayed: number;
  awsCorrect?: number;
}

export type LeaderboardTab = 'global' | 'weekly' | 'victories' | 'accuracy' | 'aws' | 'score';

export interface PostMatchIntelligenceReport {
  generatedBy: 'amazon-bedrock' | 'deterministic-fallback';
  modelId: string | null;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendedPath: string[];
  certificationTip: string;
}
