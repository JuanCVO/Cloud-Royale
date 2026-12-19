import { WORLD_HEIGHT, WORLD_WIDTH } from './mapData';

/**
 * 3D World Coordinate Mapping for THE CLOUD NEXUS — SECTOR ZERO
 *
 * Server authoritative simulation uses a 2400 x 2400 logical arena.
 * Dividing by WORLD_3D_DIVISOR (20) produces an exact 120 x 120 world-unit
 * compact 3D arena centered at (0, 0, 0):
 *   X in [-60, +60] (west -> east)
 *   Z in [-60, +60] (north -> south)
 *   Y is vertical elevation (up)
 */
export const WORLD_3D_DIVISOR = 20;
export const WORLD_3D_WIDTH = WORLD_WIDTH / WORLD_3D_DIVISOR; // 120 units
export const WORLD_3D_DEPTH = WORLD_HEIGHT / WORLD_3D_DIVISOR; // 120 units
export const WORLD_3D_HALF_W = WORLD_3D_WIDTH / 2; // 60 units
export const WORLD_3D_HALF_D = WORLD_3D_DEPTH / 2; // 60 units

export interface Vec3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Subtle, playable sculptural terrain elevation function (in 3D world units).
 * Keeps corridors flat & crisp for Brawl-Stars-style tactical clarity,
 * with a gently elevated circular dais in the central Cloud Nexus and
 * subtle rim slopes outside the playable 120x120 arena perimeter.
 */
export function groundHeightAt(x3d: number, z3d: number): number {
  const distFromCenter = Math.hypot(x3d, z3d);

  // Central Cloud Nexus gently stepped dais (radius 18 -> 12 rises +0.35 units)
  if (distFromCenter < 18) {
    const t = Math.max(0, Math.min(1, (18 - distFromCenter) / 6));
    const smooth = t * t * (3 - 2 * t);
    return smooth * 0.35;
  }

  // Outside playable 120x120 arena perimeter: natural sculpted rim terrain
  const edgeDist = Math.max(Math.abs(x3d) - WORLD_3D_HALF_W, Math.abs(z3d) - WORLD_3D_HALF_D);
  if (edgeDist > 0) {
    const wave = Math.sin(x3d * 0.14) * Math.cos(z3d * 0.14) * 1.4;
    return Math.min(14, edgeDist * 0.22 + Math.max(0, wave));
  }

  return 0;
}

export function toWorld3D(x2d: number, y2d: number, yOffset = 0): Vec3D {
  const x = (x2d - WORLD_WIDTH / 2) / WORLD_3D_DIVISOR;
  const z = (y2d - WORLD_HEIGHT / 2) / WORLD_3D_DIVISOR;
  const y = groundHeightAt(x, z) + yOffset;
  return { x, y, z };
}

export function toServer2D(x3d: number, z3d: number): { x: number; y: number } {
  return {
    x: x3d * WORLD_3D_DIVISOR + WORLD_WIDTH / 2,
    y: z3d * WORLD_3D_DIVISOR + WORLD_HEIGHT / 2,
  };
}

export function toWorld3DLength(px2d: number): number {
  return px2d / WORLD_3D_DIVISOR;
}

/**
 * Convert a server 2D aim angle (atan2(dy, dx)) into a Three.js Y-axis yaw
 * for a character whose local forward axis is +Z.
 */
export function aimAngleToYaw3D(aimAngle: number): number {
  return Math.atan2(Math.cos(aimAngle), Math.sin(aimAngle));
}
