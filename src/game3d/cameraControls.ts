import { isPointBlockedByObstacles, MAP_DATA, PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/mapData';
import type { PlayerSnapshot } from '../../shared/types';
import { normalizeMoveVector } from '../../shared/rules';
import { groundHeightAt } from '../../shared/world3d';
import type { PerspectiveCamera } from 'three';

export type ViewMode = 'first' | 'tactical';
export const EYE_HEIGHT = 2.23; // Kestrel's visor, with the arena scale applied.
export const DEFAULT_PITCH = -0.105;
export const DEFAULT_FOV = 72;

// The renderer can finish loading several seconds after the match starts.
// Keep the server's last heading when rejoining away from a spawn.
export function initialHeading({ x, y, aimAngle }: Pick<PlayerSnapshot, 'x' | 'y' | 'aimAngle'>) {
  return MAP_DATA.spawnPoints.some(point => point.x === x && point.y === y)
    ? openingHeading(x, y)
    : aimAngle;
}

// Start toward the reactor where possible. Near cover, take the smallest turn
// that opens up a run along a street instead of centering the visor on a wall.
export function openingHeading(x: number, y: number) {
  const center = Math.atan2(WORLD_HEIGHT / 2 - y, WORLD_WIDTH / 2 - x);
  for (let turn = 0; turn <= 18; turn++) {
    for (const sign of [1, -1]) {
      const angle = center + sign * turn * Math.PI / 18;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      let clear = true;
      for (let t = 8; t <= 400; t += 8) {
        if (isPointBlockedByObstacles(x + t * dx, y + t * dy, PLAYER_RADIUS + 6)) {
          clear = false;
          break;
        }
      }
      if (clear) return Math.atan2(dy, dx);
    }
  }
  return center;
}

export function rotateLook(heading: number, pitch: number, x: number, y: number, scale: number) {
  const angle = heading + x * scale;
  return {
    heading: Math.atan2(Math.sin(angle), Math.cos(angle)),
    pitch: Math.min(1.24, Math.max(-1.34, pitch - y * scale)),
  };
}

// Server axes are east (+x) and south (+y). Stick up is always forward.
export function movement(dx: number, dy: number, heading: number, firstPerson: boolean) {
  if (!firstPerson) return normalizeMoveVector(dx, dy);
  const cos = Math.cos(heading), sin = Math.sin(heading);
  return normalizeMoveVector(-dy * cos - dx * sin, -dy * sin + dx * cos);
}

export function horizontalFov(camera: PerspectiveCamera) {
  return 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
}

export function setProjection(camera: PerspectiveCamera, first: boolean, fov: number) {
  const degrees = first ? Math.min(98, fov + Math.max(0, 1 - camera.aspect) * 28) : 38;
  const near = first ? 0.045 : 0.5;
  if (camera.fov === degrees && camera.near === near) return;
  camera.near = near;
  camera.fov = degrees;
  camera.updateProjectionMatrix();
}

export function placeAtVisor(camera: PerspectiveCamera, x: number, z: number,
  heading: number, pitch: number, offsetY: number) {
  camera.position.set(x, groundHeightAt(x, z) + EYE_HEIGHT + offsetY, z);
  camera.rotation.set(pitch, -heading - Math.PI / 2, 0, 'YXZ');
}
