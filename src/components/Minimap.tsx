import type { ArenaBridge } from '../game3d/Arena3DCanvas';
import { useEffect, useRef } from 'react';
import { MAP_DATA, REGIONS, WORLD_HEIGHT, WORLD_WIDTH } from '../../shared/mapData';
import { subscribeMatchTicks, useGameStore } from '../store/gameStore';

const SIZE = 164;
const SCALE_X = SIZE / WORLD_WIDTH;
const SCALE_Y = SIZE / WORLD_HEIGHT;

/**
 * Synchronized real-time Sector Zero Minimap rendered on a dedicated canvas.
 * Displays all 9 regions, chests, portals, current & next Digital Storm rings,
 * and the local player position.
 */
export function Minimap({ bridgeRef }: { bridgeRef: React.RefObject<ArenaBridge | null> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const unsubscribe = subscribeMatchTicks((tick, localPlayer) => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#070C17';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // 1. All 9 regions
      for (const r of REGIONS) {
        ctx.fillStyle = `${r.colorHex}22`;
        ctx.fillRect(
          r.bounds.x * SCALE_X,
          r.bounds.y * SCALE_Y,
          r.bounds.width * SCALE_X,
          r.bounds.height * SCALE_Y
        );
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(
          r.bounds.x * SCALE_X,
          r.bounds.y * SCALE_Y,
          r.bounds.width * SCALE_X,
          r.bounds.height * SCALE_Y
        );
      }

      // Cloud Nexus center reactor indicator
      ctx.fillStyle = '#00F5FF';
      ctx.beginPath();
      ctx.arc((WORLD_WIDTH / 2) * SCALE_X, (WORLD_HEIGHT / 2) * SCALE_Y, 3, 0, Math.PI * 2);
      ctx.fill();

      // 2. Portals
      for (const p of MAP_DATA.portals) {
        ctx.strokeStyle = p.colorHex;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x * SCALE_X, p.y * SCALE_Y, 2.8, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const wall of MAP_DATA.obstacles) {
        ctx.fillStyle = '#05091d';
        ctx.fillRect(wall.x * SCALE_X, wall.y * SCALE_Y, wall.width * SCALE_X, wall.height * SCALE_Y);
      }
      for (const chest of MAP_DATA.chests) {
        if (tick.openedChests.includes(chest.id) || tick.reservedChests.includes(chest.id)) continue;
        ctx.fillStyle = chest.rare ? '#e197ff' : '#ffc746';
        ctx.fillRect(chest.x * SCALE_X - 1.6, chest.y * SCALE_Y - 1.6, 3.2, 3.2);
      }
      for (const rival of tick.players) {
        if (!rival.alive || rival === localPlayer) continue;
        ctx.fillStyle = rival.dueling ? '#ff949e' : '#ff3a61';
        ctx.beginPath();
        ctx.arc(rival.x * SCALE_X, rival.y * SCALE_Y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Next Safe Zone ring
      const { centerX, centerY, currentRadius, nextRadius } = tick.storm;
      if (nextRadius < currentRadius - 10) {
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(centerX * SCALE_X, centerY * SCALE_Y, nextRadius * SCALE_X, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Current Digital Storm ring
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(centerX * SCALE_X, centerY * SCALE_Y, currentRadius * SCALE_X, 0, Math.PI * 2);
      ctx.stroke();

      // 6. Local player arrow
      if (localPlayer && localPlayer.alive) {
        const px = localPlayer.x * SCALE_X;
        const py = localPlayer.y * SCALE_Y;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(bridgeRef.current?.getHeading() ?? localPlayer.aimAngle);
        const { cameraMode, fieldOfView } = useGameStore.getState().settings;
        if (cameraMode === 'first') {
          const angle = bridgeRef.current ? bridgeRef.current.getHorizontalFov() / 2 : fieldOfView * Math.PI / 360;
          const cone = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
          cone.addColorStop(0, '#a6f8ffb0');
          cone.addColorStop(1, '#a6f8ff00');
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 26, -angle, angle);
          ctx.fill();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-3.5, -3.5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-3.5, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    });

    return () => unsubscribe();
  }, [bridgeRef]);

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        aria-label="Minimapa de Sector Zero"
        className="block w-full"
      />
    </div>
  );
}
