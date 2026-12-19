import { MAP_DATA, PLAYER_RADIUS, isPointBlockedByObstacles } from '../../shared/mapData';

export type Point = { x: number; y: number };

// Segment against expanded obstacle rectangles. Both duels and bots respect cover.
export function clearPath(a: Point, b: Point, radius = PLAYER_RADIUS): boolean {
  for (const wall of MAP_DATA.obstacles) {
    const left = wall.x - radius, right = wall.x + wall.width + radius;
    const top = wall.y - radius, bottom = wall.y + wall.height + radius;
    if (Math.max(a.x, b.x) <= left || Math.min(a.x, b.x) >= right ||
        Math.max(a.y, b.y) <= top || Math.min(a.y, b.y) >= bottom) continue;
    const dx = b.x - a.x || 1e-9, dy = b.y - a.y || 1e-9;
    const x1 = (left - a.x) / dx, x2 = (right - a.x) / dx;
    const y1 = (top - a.y) / dy, y2 = (bottom - a.y) / dy;
    if (Math.max(0, Math.min(x1, x2), Math.min(y1, y2)) <=
        Math.min(1, Math.max(x1, x2), Math.max(y1, y2))) return false;
  }
  return true;
}

const corners = MAP_DATA.obstacles.flatMap(wall => {
  const pad = PLAYER_RADIUS + 14;
  return [wall.x - pad, wall.x + wall.width + pad].flatMap(x =>
    [wall.y - pad, wall.y + wall.height + pad].map(y => ({ x, y })));
}).filter(p => !isPointBlockedByObstacles(p.x, p.y));

export function nextWaypoint(bot: Point, target: Point): Point {
  if (clearPath(bot, target)) return target;
  let best = Infinity;
  let next = target;
  for (const p of corners) {
    const distance = Math.hypot(p.x - bot.x, p.y - bot.y);
    if (distance < 15 || distance >= best || !clearPath(bot, p)) continue;
    const cost = distance + Math.hypot(p.x - target.x, p.y - target.y) +
      (clearPath(p, target) ? 0 : 160);
    if (cost < best) {
      best = cost;
      next = p;
    }
  }
  return next;
}
