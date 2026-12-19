import type {
  CrystalNode,
  HealingStation,
  MapDefinition,
  ObstacleRect,
  PortalNode,
  RegionDefinition,
  RegionId,
  SpawnPoint,
  ChestNode,
} from './types';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 2400;
export const TILE_SIZE = 32;
export const MAP_COLS = 75;
export const MAP_ROWS = 75;
export const PLAYER_RADIUS = 16;

export const REGIONS: RegionDefinition[] = [
  {
    id: 'compute_city',
    name: 'COMPUTE CITY',
    subtitle: 'EC2 · Lambda · ECS · Auto Scaling',
    category: 'aws_compute',
    colorHex: '#FF9900',
    accentHex: '#FFB84D',
    floorHex: '#181410',
    signatureAbility: 'lambda_strike',
    bounds: { x: 0, y: 0, width: 800, height: 800 },
  },
  {
    id: 'bedrock_lab',
    name: 'BEDROCK LAB',
    subtitle: 'Bedrock · Ergo · Nova · SageMaker AI',
    category: 'ai_bedrock',
    colorHex: '#8B5CF6',
    accentHex: '#C4B5FD',
    floorHex: '#131022',
    signatureAbility: 'ergo_companion',
    bounds: { x: 800, y: 0, width: 800, height: 800 },
  },
  {
    id: 'storage_valley',
    name: 'STORAGE VALLEY',
    subtitle: 'S3 · EBS · EFS · Glacier',
    category: 'aws_storage',
    colorHex: '#22C55E',
    accentHex: '#86EFAC',
    floorHex: '#0D1B16',
    signatureAbility: 'glacier_freeze',
    bounds: { x: 1600, y: 0, width: 800, height: 800 },
  },
  {
    id: 'network_district',
    name: 'NETWORK DISTRICT',
    subtitle: 'VPC · Route 53 · CloudFront · DNS',
    category: 'networking',
    colorHex: '#00BFFF',
    accentHex: '#7DD3FC',
    floorHex: '#0B1626',
    signatureAbility: 'cloudfront_dash',
    bounds: { x: 0, y: 800, width: 800, height: 800 },
  },
  {
    id: 'cloud_nexus',
    name: 'CLOUD NEXUS',
    subtitle: 'Final Arena · Reactor Core',
    category: 'mixed',
    colorHex: '#00F5FF',
    accentHex: '#FF9900',
    floorHex: '#0A1929',
    signatureAbility: 'lambda_strike',
    bounds: { x: 800, y: 800, width: 800, height: 800 },
  },
  {
    id: 'database_city',
    name: 'DATABASE CITY',
    subtitle: 'Neon · PostgreSQL · Aurora · DynamoDB',
    category: 'databases',
    colorHex: '#14B8A6',
    accentHex: '#5EEAD4',
    floorHex: '#0B1D1E',
    signatureAbility: 'dynamo_boost',
    bounds: { x: 1600, y: 800, width: 800, height: 800 },
  },
  {
    id: 'security_fortress',
    name: 'SECURITY FORTRESS',
    subtitle: 'IAM · Shield · WAF · KMS · GuardDuty',
    category: 'security',
    colorHex: '#EF4444',
    accentHex: '#F59E0B',
    floorHex: '#1E1115',
    signatureAbility: 'shield_protection',
    bounds: { x: 0, y: 1600, width: 800, height: 800 },
  },
  {
    id: 'logic_arena',
    name: 'LOGIC ARENA',
    subtitle: 'Álgebra · Probabilidad · Lógica',
    category: 'math_logic',
    colorHex: '#EAB308',
    accentHex: '#FDE047',
    floorHex: '#1B190E',
    signatureAbility: 'logic_burst',
    bounds: { x: 800, y: 1600, width: 800, height: 800 },
  },
  {
    id: 'devops_factory',
    name: 'DEVOPS FACTORY',
    subtitle: 'Git · Docker · CDK · CI/CD · Kiro',
    category: 'devops_code',
    colorHex: '#F97316',
    accentHex: '#38BDF8',
    floorHex: '#17151C',
    signatureAbility: 'deployment_surge',
    bounds: { x: 1600, y: 1600, width: 800, height: 800 },
  },
];

// Strategic obstacles and architectural cover across all 9 regions.
// Main highways along x=400, x=1200, x=2000 and y=400, y=1200, y=2000 remain wide and open (>= 140px).
const OBSTACLES: ObstacleRect[] = [
  // Outer perimeter containment walls
  { id: 'bound-n', x: 0, y: 0, width: WORLD_WIDTH, height: 32, kind: 'wall', regionId: 'bedrock_lab', accentHex: '#00BFFF' },
  { id: 'bound-s', x: 0, y: WORLD_HEIGHT - 32, width: WORLD_WIDTH, height: 32, kind: 'wall', regionId: 'logic_arena', accentHex: '#00BFFF' },
  { id: 'bound-w', x: 0, y: 32, width: 32, height: WORLD_HEIGHT - 64, kind: 'wall', regionId: 'network_district', accentHex: '#00BFFF' },
  { id: 'bound-e', x: WORLD_WIDTH - 32, y: 32, width: 32, height: WORLD_HEIGHT - 64, kind: 'wall', regionId: 'database_city', accentHex: '#00BFFF' },

  // 1. COMPUTE CITY (NW: 0..800, 0..800) - Server Towers & Power Generators
  { id: 'cc-1', x: 112, y: 112, width: 128, height: 64, kind: 'server_rack', regionId: 'compute_city', accentHex: '#FF9900' },
  { id: 'cc-2', x: 544, y: 128, width: 128, height: 64, kind: 'server_rack', regionId: 'compute_city', accentHex: '#FF9900' },
  { id: 'cc-3', x: 144, y: 544, width: 96, height: 112, kind: 'console_block', regionId: 'compute_city', accentHex: '#FF9900' },
  { id: 'cc-4', x: 528, y: 544, width: 112, height: 80, kind: 'server_rack', regionId: 'compute_city', accentHex: '#FF9900' },
  { id: 'cc-5', x: 304, y: 240, width: 64, height: 64, kind: 'pillar', regionId: 'compute_city', accentHex: '#FFB84D' },

  // 2. BEDROCK LAB (N: 800..1600, 0..800) - AI Chambers & Neural Cores
  { id: 'bl-1', x: 912, y: 128, width: 112, height: 96, kind: 'lab_pod', regionId: 'bedrock_lab', accentHex: '#8B5CF6' },
  { id: 'bl-2', x: 1376, y: 128, width: 112, height: 96, kind: 'lab_pod', regionId: 'bedrock_lab', accentHex: '#8B5CF6' },
  { id: 'bl-3', x: 960, y: 528, width: 96, height: 64, kind: 'console_block', regionId: 'bedrock_lab', accentHex: '#C4B5FD' },
  { id: 'bl-4', x: 1344, y: 528, width: 96, height: 64, kind: 'console_block', regionId: 'bedrock_lab', accentHex: '#C4B5FD' },
  { id: 'bl-5', x: 1168, y: 224, width: 64, height: 64, kind: 'lab_pod', regionId: 'bedrock_lab', accentHex: '#8B5CF6' },

  // 3. STORAGE VALLEY (NE: 1600..2400, 0..800) - Data Vaults & Glacier Chambers
  { id: 'sv-1', x: 1728, y: 128, width: 144, height: 64, kind: 'vault', regionId: 'storage_valley', accentHex: '#22C55E' },
  { id: 'sv-2', x: 2144, y: 144, width: 112, height: 96, kind: 'vault', regionId: 'storage_valley', accentHex: '#22C55E' },
  { id: 'sv-3', x: 1744, y: 544, width: 96, height: 96, kind: 'vault', regionId: 'storage_valley', accentHex: '#86EFAC' },
  { id: 'sv-4', x: 2128, y: 528, width: 128, height: 80, kind: 'vault', regionId: 'storage_valley', accentHex: '#22C55E' },
  { id: 'sv-5', x: 1968, y: 256, width: 64, height: 64, kind: 'pillar', regionId: 'storage_valley', accentHex: '#22C55E' },

  // 4. NETWORK DISTRICT (W: 0..800, 800..1600) - Telecom Towers & Fiber Conduits
  { id: 'nd-1', x: 128, y: 928, width: 96, height: 96, kind: 'tower', regionId: 'network_district', accentHex: '#00BFFF' },
  { id: 'nd-2', x: 528, y: 944, width: 96, height: 64, kind: 'console_block', regionId: 'network_district', accentHex: '#00BFFF' },
  { id: 'nd-3', x: 128, y: 1360, width: 96, height: 96, kind: 'tower', regionId: 'network_district', accentHex: '#00BFFF' },
  { id: 'nd-4', x: 528, y: 1376, width: 96, height: 64, kind: 'console_block', regionId: 'network_district', accentHex: '#7DD3FC' },

  // 5. CLOUD NEXUS (Center: 800..1600, 800..1600) - Balanced Cover Pillars around Central Reactor
  // Central reactor core pedestal (radius ~46px -> 80x80 core at 1160..1240)
  { id: 'cn-core', x: 1164, y: 1164, width: 72, height: 72, kind: 'pillar', regionId: 'cloud_nexus', accentHex: '#00F5FF' },
  // 4 diagonal cover shields around the final arena
  { id: 'cn-nw', x: 944, y: 944, width: 80, height: 48, kind: 'fortress_wall', regionId: 'cloud_nexus', accentHex: '#00F5FF' },
  { id: 'cn-ne', x: 1376, y: 944, width: 80, height: 48, kind: 'fortress_wall', regionId: 'cloud_nexus', accentHex: '#00F5FF' },
  { id: 'cn-sw', x: 944, y: 1408, width: 80, height: 48, kind: 'fortress_wall', regionId: 'cloud_nexus', accentHex: '#00F5FF' },
  { id: 'cn-se', x: 1376, y: 1408, width: 80, height: 48, kind: 'fortress_wall', regionId: 'cloud_nexus', accentHex: '#00F5FF' },

  // 6. DATABASE CITY (E: 1600..2400, 800..1600) - Cylindrical Clusters & SQL Nodes
  { id: 'db-1', x: 1760, y: 928, width: 96, height: 80, kind: 'vault', regionId: 'database_city', accentHex: '#14B8A6' },
  { id: 'db-2', x: 2144, y: 928, width: 96, height: 96, kind: 'tower', regionId: 'database_city', accentHex: '#14B8A6' },
  { id: 'db-3', x: 1760, y: 1360, width: 96, height: 80, kind: 'vault', regionId: 'database_city', accentHex: '#5EEAD4' },
  { id: 'db-4', x: 2144, y: 1360, width: 96, height: 96, kind: 'tower', regionId: 'database_city', accentHex: '#14B8A6' },

  // 7. SECURITY FORTRESS (SW: 0..800, 1600..2400) - Bastion Walls & Watchtowers
  { id: 'sf-1', x: 128, y: 1728, width: 128, height: 64, kind: 'fortress_wall', regionId: 'security_fortress', accentHex: '#EF4444' },
  { id: 'sf-2', x: 528, y: 1728, width: 112, height: 64, kind: 'fortress_wall', regionId: 'security_fortress', accentHex: '#F59E0B' },
  { id: 'sf-3', x: 128, y: 2144, width: 112, height: 96, kind: 'tower', regionId: 'security_fortress', accentHex: '#EF4444' },
  { id: 'sf-4', x: 528, y: 2144, width: 128, height: 80, kind: 'fortress_wall', regionId: 'security_fortress', accentHex: '#EF4444' },
  { id: 'sf-5', x: 304, y: 2048, width: 64, height: 64, kind: 'pillar', regionId: 'security_fortress', accentHex: '#F59E0B' },

  // 8. LOGIC ARENA (S: 800..1600, 1600..2400) - Geometric Cubes & Short Maze Walls
  { id: 'la-1', x: 928, y: 1744, width: 96, height: 64, kind: 'console_block', regionId: 'logic_arena', accentHex: '#EAB308' },
  { id: 'la-2', x: 1376, y: 1744, width: 96, height: 64, kind: 'console_block', regionId: 'logic_arena', accentHex: '#EAB308' },
  { id: 'la-3', x: 928, y: 2144, width: 112, height: 80, kind: 'pillar', regionId: 'logic_arena', accentHex: '#FDE047' },
  { id: 'la-4', x: 1360, y: 2144, width: 112, height: 80, kind: 'pillar', regionId: 'logic_arena', accentHex: '#FDE047' },
  { id: 'la-5', x: 1168, y: 2096, width: 64, height: 64, kind: 'console_block', regionId: 'logic_arena', accentHex: '#EAB308' },

  // 9. DEVOPS FACTORY (SE: 1600..2400, 1600..2400) - Assembly Containers & Deploy Pads
  { id: 'df-1', x: 1744, y: 1728, width: 128, height: 64, kind: 'server_rack', regionId: 'devops_factory', accentHex: '#F97316' },
  { id: 'df-2', x: 2144, y: 1744, width: 112, height: 80, kind: 'server_rack', regionId: 'devops_factory', accentHex: '#38BDF8' },
  { id: 'df-3', x: 1744, y: 2144, width: 112, height: 80, kind: 'console_block', regionId: 'devops_factory', accentHex: '#F97316' },
  { id: 'df-4', x: 2128, y: 2144, width: 128, height: 80, kind: 'server_rack', regionId: 'devops_factory', accentHex: '#38BDF8' },
  { id: 'df-5', x: 1968, y: 2048, width: 64, height: 64, kind: 'pillar', regionId: 'devops_factory', accentHex: '#F97316' },
];

// 24 regional chests (3 per outer region) + 4 advanced chests in Cloud Nexus = 28 chests
const CHESTS: ChestNode[] = [
  // Compute City (3)
  { id: 'chest-cc-1', x: 260, y: 160, regionId: 'compute_city', rare: false },
  { id: 'chest-cc-2', x: 640, y: 310, regionId: 'compute_city', rare: false },
  { id: 'chest-cc-3', x: 320, y: 650, regionId: 'compute_city', rare: false },

  // Bedrock Lab (3)
  { id: 'chest-bl-1', x: 960, y: 310, regionId: 'bedrock_lab', rare: false },
  { id: 'chest-bl-2', x: 1440, y: 310, regionId: 'bedrock_lab', rare: false },
  { id: 'chest-bl-3', x: 1200, y: 640, regionId: 'bedrock_lab', rare: false },

  // Storage Valley (3)
  { id: 'chest-sv-1', x: 1800, y: 290, regionId: 'storage_valley', rare: false },
  { id: 'chest-sv-2', x: 2220, y: 360, regionId: 'storage_valley', rare: false },
  { id: 'chest-sv-3', x: 1960, y: 650, regionId: 'storage_valley', rare: false },

  // Network District (3)
  { id: 'chest-nd-1', x: 290, y: 960, regionId: 'network_district', rare: false },
  { id: 'chest-nd-2', x: 640, y: 1200, regionId: 'network_district', rare: false },
  { id: 'chest-nd-3', x: 290, y: 1440, regionId: 'network_district', rare: false },

  // Database City (3)
  { id: 'chest-db-1', x: 2040, y: 960, regionId: 'database_city', rare: false },
  { id: 'chest-db-2', x: 1760, y: 1200, regionId: 'database_city', rare: false },
  { id: 'chest-db-3', x: 2040, y: 1440, regionId: 'database_city', rare: false },

  // Security Fortress (3)
  { id: 'chest-sf-1', x: 340, y: 1780, regionId: 'security_fortress', rare: false },
  { id: 'chest-sf-2', x: 180, y: 2000, regionId: 'security_fortress', rare: false },
  { id: 'chest-sf-3', x: 650, y: 2000, regionId: 'security_fortress', rare: false },

  // Logic Arena (3)
  { id: 'chest-la-1', x: 1200, y: 1760, regionId: 'logic_arena', rare: false },
  { id: 'chest-la-2', x: 960, y: 2000, regionId: 'logic_arena', rare: false },
  { id: 'chest-la-3', x: 1440, y: 2000, regionId: 'logic_arena', rare: false },

  // DevOps Factory (3)
  { id: 'chest-df-1', x: 1960, y: 1780, regionId: 'devops_factory', rare: false },
  { id: 'chest-df-2', x: 1760, y: 2000, regionId: 'devops_factory', rare: false },
  { id: 'chest-df-3', x: 2220, y: 2000, regionId: 'devops_factory', rare: false },

  // Cloud Nexus (4 Rare Chests around the Central Reactor)
  { id: 'chest-cn-n', x: 1200, y: 980, regionId: 'cloud_nexus', rare: true },
  { id: 'chest-cn-s', x: 1200, y: 1420, regionId: 'cloud_nexus', rare: true },
  { id: 'chest-cn-w', x: 980, y: 1200, regionId: 'cloud_nexus', rare: true },
  { id: 'chest-cn-e', x: 1420, y: 1200, regionId: 'cloud_nexus', rare: true },
];

// The first eight clearings cover one outer region each. All 30 are separated by at least 267 px.
const SPAWN_POINTS: SpawnPoint[] = [
  { id: 0, x: 400, y: 400, regionId: 'compute_city' },
  { id: 1, x: 1200, y: 400, regionId: 'bedrock_lab' },
  { id: 2, x: 2000, y: 400, regionId: 'storage_valley' },
  { id: 3, x: 400, y: 1200, regionId: 'network_district' },
  { id: 4, x: 2000, y: 1200, regionId: 'database_city' },
  { id: 5, x: 400, y: 1920, regionId: 'security_fortress' },
  { id: 6, x: 1200, y: 1920, regionId: 'logic_arena' },
  { id: 7, x: 2000, y: 1920, regionId: 'devops_factory' },
  { id: 8, x: 800, y: 2200, regionId: 'logic_arena' },
  { id: 9, x: 140, y: 800, regionId: 'network_district' },
  { id: 10, x: 800, y: 140, regionId: 'bedrock_lab' },
  { id: 11, x: 1600, y: 140, regionId: 'storage_valley' },
  { id: 12, x: 1600, y: 2180, regionId: 'devops_factory' },
  { id: 13, x: 1760, y: 800, regionId: 'database_city' },
  { id: 14, x: 2220, y: 800, regionId: 'database_city' },
  { id: 15, x: 140, y: 1560, regionId: 'network_district' },
  { id: 16, x: 1600, y: 1380, regionId: 'database_city' },
  { id: 17, x: 780, y: 1000, regionId: 'network_district' },
  { id: 18, x: 1340, y: 780, regionId: 'bedrock_lab' },
  { id: 19, x: 800, y: 1780, regionId: 'logic_arena' },
  { id: 20, x: 2220, y: 1600, regionId: 'devops_factory' },
  { id: 21, x: 1580, y: 1780, regionId: 'logic_arena' },
  { id: 22, x: 760, y: 520, regionId: 'compute_city' },
  { id: 23, x: 500, y: 780, regionId: 'compute_city' },
  { id: 24, x: 1560, y: 500, regionId: 'bedrock_lab' },
  { id: 25, x: 1880, y: 1600, regionId: 'devops_factory' },
  { id: 26, x: 500, y: 1600, regionId: 'security_fortress' },
  { id: 27, x: 300, y: 2260, regionId: 'security_fortress' },
  { id: 28, x: 140, y: 240, regionId: 'compute_city' },
  { id: 29, x: 140, y: 1860, regionId: 'security_fortress' },
];

// 8 healing stations (one per outer region)
const HEALING_STATIONS: HealingStation[] = [
  { id: 'heal-cc', x: 470, y: 470, regionId: 'compute_city', healAmount: 35 },
  { id: 'heal-bl', x: 1200, y: 120, regionId: 'bedrock_lab', healAmount: 35 },
  { id: 'heal-sv', x: 1930, y: 470, regionId: 'storage_valley', healAmount: 35 },
  { id: 'heal-nd', x: 120, y: 1200, regionId: 'network_district', healAmount: 35 },
  { id: 'heal-db', x: 2280, y: 1200, regionId: 'database_city', healAmount: 35 },
  { id: 'heal-sf', x: 470, y: 1850, regionId: 'security_fortress', healAmount: 35 },
  { id: 'heal-la', x: 1200, y: 2280, regionId: 'logic_arena', healAmount: 35 },
  { id: 'heal-df', x: 1930, y: 1850, regionId: 'devops_factory', healAmount: 35 },
];

// 4 paired transport portals
const PORTALS: PortalNode[] = [
  { id: 'portal-a1', pairId: 'alpha', targetId: 'portal-a2', x: 690, y: 690, colorHex: '#00F5FF', label: 'Portal Alpha-NW' },
  { id: 'portal-a2', pairId: 'alpha', targetId: 'portal-a1', x: 1710, y: 1710, colorHex: '#00F5FF', label: 'Portal Alpha-SE' },
  { id: 'portal-b1', pairId: 'beta', targetId: 'portal-b2', x: 1710, y: 690, colorHex: '#8B5CF6', label: 'Portal Beta-NE' },
  { id: 'portal-b2', pairId: 'beta', targetId: 'portal-b1', x: 690, y: 1710, colorHex: '#8B5CF6', label: 'Portal Beta-SW' },
];

// Energy crystals scattered across corridors and Cloud Nexus
const CRYSTALS: CrystalNode[] = [
  { id: 'cry-1', x: 420, y: 270, energyValue: 12, regionId: 'compute_city' },
  { id: 'cry-2', x: 760, y: 400, energyValue: 12, regionId: 'compute_city' },
  { id: 'cry-3', x: 1080, y: 400, energyValue: 12, regionId: 'bedrock_lab' },
  { id: 'cry-4', x: 1640, y: 400, energyValue: 12, regionId: 'storage_valley' },
  { id: 'cry-5', x: 2040, y: 540, energyValue: 12, regionId: 'storage_valley' },
  { id: 'cry-6', x: 400, y: 780, energyValue: 12, regionId: 'network_district' },
  { id: 'cry-7', x: 400, y: 1580, energyValue: 12, regionId: 'network_district' },
  { id: 'cry-8', x: 2000, y: 780, energyValue: 12, regionId: 'database_city' },
  { id: 'cry-9', x: 2000, y: 1580, energyValue: 12, regionId: 'database_city' },
  { id: 'cry-10', x: 760, y: 1920, energyValue: 12, regionId: 'security_fortress' },
  { id: 'cry-11', x: 1640, y: 1920, energyValue: 12, regionId: 'devops_factory' },
  { id: 'cry-12', x: 1200, y: 1620, energyValue: 15, regionId: 'logic_arena' },
  // High-value Nexus crystals
  { id: 'cry-nx-1', x: 1090, y: 1090, energyValue: 22, regionId: 'cloud_nexus' },
  { id: 'cry-nx-2', x: 1310, y: 1090, energyValue: 22, regionId: 'cloud_nexus' },
  { id: 'cry-nx-3', x: 1090, y: 1310, energyValue: 22, regionId: 'cloud_nexus' },
  { id: 'cry-nx-4', x: 1310, y: 1310, energyValue: 22, regionId: 'cloud_nexus' },
];

export const MAP_DATA: MapDefinition = {
  version: 'sector-zero-2.1',
  name: 'THE CLOUD NEXUS — SECTOR ZERO',
  worldWidth: WORLD_WIDTH,
  worldHeight: WORLD_HEIGHT,
  tileSize: TILE_SIZE,
  cols: MAP_COLS,
  rows: MAP_ROWS,
  regions: REGIONS,
  obstacles: OBSTACLES,
  chests: CHESTS,
  healingStations: HEALING_STATIONS,
  portals: PORTALS,
  crystals: CRYSTALS,
  spawnPoints: SPAWN_POINTS,
};

export function getRegionAt(x: number, y: number): RegionDefinition {
  for (const r of REGIONS) {
    if (
      x >= r.bounds.x &&
      x < r.bounds.x + r.bounds.width &&
      y >= r.bounds.y &&
      y < r.bounds.y + r.bounds.height
    ) {
      return r;
    }
  }
  return REGIONS[4]; // cloud_nexus fallback
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rect: { x: number; y: number; width: number; height: number }
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

export function isPointBlockedByObstacles(
  x: number,
  y: number,
  radius: number = PLAYER_RADIUS
): boolean {
  if (x - radius < 32 || x + radius > WORLD_WIDTH - 32 || y - radius < 32 || y + radius > WORLD_HEIGHT - 32) {
    return true;
  }
  for (const obs of OBSTACLES) {
    if (circleIntersectsRect(x, y, radius, obs)) {
      return true;
    }
  }
  return false;
}

export function resolveCircleMapCollision(
  x: number,
  y: number,
  radius: number = PLAYER_RADIUS
): { x: number; y: number; collided: boolean } {
  let rx = Math.max(32 + radius, Math.min(WORLD_WIDTH - 32 - radius, x));
  let ry = Math.max(32 + radius, Math.min(WORLD_HEIGHT - 32 - radius, y));
  let collided = rx !== x || ry !== y;

  for (const obs of OBSTACLES) {
    const closestX = Math.max(obs.x, Math.min(rx, obs.x + obs.width));
    const closestY = Math.max(obs.y, Math.min(ry, obs.y + obs.height));
    const dx = rx - closestX;
    const dy = ry - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        rx += (dx / dist) * push;
        ry += (dy / dist) * push;
      } else {
        // Center is inside rect; push out along shortest axis
        const leftPen = rx - obs.x;
        const rightPen = obs.x + obs.width - rx;
        const topPen = ry - obs.y;
        const bottomPen = obs.y + obs.height - ry;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) rx = obs.x - radius;
        else if (minPen === rightPen) rx = obs.x + obs.width + radius;
        else if (minPen === topPen) ry = obs.y - radius;
        else ry = obs.y + obs.height + radius;
      }
    }
  }

  rx = Math.max(32 + radius, Math.min(WORLD_WIDTH - 32 - radius, rx));
  ry = Math.max(32 + radius, Math.min(WORLD_HEIGHT - 32 - radius, ry));
  return { x: rx, y: ry, collided };
}
