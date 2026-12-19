import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CombatEffectEvent, StormState } from '../../shared/types';
import { toWorld3D, toWorld3DLength } from '../../shared/world3d';

interface CombatEffects3DProps {
  pendingEffectsRef: React.MutableRefObject<CombatEffectEvent[]>;
  stormRef: React.MutableRefObject<StormState | null>;
  view: React.RefObject<{first: boolean}>;
  aimWorldPosRef: React.MutableRefObject<{ x: number; z: number }>;
  localAliveRef: React.MutableRefObject<boolean>;
  maxParticles: number;
}

const MAX_PARTICLE_POOL = 360;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function CombatEffects3D({
  pendingEffectsRef,
  stormRef,
  view, aimWorldPosRef,
  localAliveRef,
  maxParticles,
}: CombatEffects3DProps) {
  const particleInstRef = useRef<THREE.InstancedMesh>(null);
  const stormWallRef = useRef<THREE.Mesh>(null);
  const stormRingRef = useRef<THREE.Mesh>(null);
  const aimReticleRef = useRef<THREE.Group>(null);

  // Pre-allocated particle pool (zero allocations during gameplay)
  const particlePool = useMemo<ParticleSlot[]>(() => {
    return Array.from({ length: MAX_PARTICLE_POOL }, () => ({
      active: false,
      x: 0,
      y: -40,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      scale: 0.2,
      color: new THREE.Color('#FF9900'),
    }));
  }, []);
  const nextParticleIdxRef = useRef(0);

  const particleMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
      }),
    []
  );

  useEffect(() => {
    return () => {
      particleMaterial.dispose();
    };
  }, [particleMaterial]);

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count: number,
    speed: number
  ) => {
    const allowedCap = Math.min(MAX_PARTICLE_POOL, maxParticles);
    if (allowedCap <= 0) return;

    for (let i = 0; i < count; i++) {
      const idx = nextParticleIdxRef.current % allowedCap;
      nextParticleIdxRef.current = (idx + 1) % allowedCap;
      const p = particlePool[idx];
      const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.25;
      const spd = speed * (0.6 + ((i * 37) % 10) * 0.06);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.0 + ((i * 19) % 10) * 0.35;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.35 + ((i * 13) % 10) * 0.03;
      p.scale = 0.16 + ((i * 7) % 5) * 0.04;
      p.color.set(colorHex);
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const t = state.clock.elapsedTime;

    // 1. Consume pending combat effect events into the pooled particle system
    if (pendingEffectsRef.current.length > 0) {
      const events = pendingEffectsRef.current.splice(0, pendingEffectsRef.current.length);
      for (const ev of events) {
        const pos = toWorld3D(ev.x, ev.y, 1.0);
        if (ev.type === 'kill') {
          spawnBurst(pos.x, pos.y, pos.z, '#EF4444', 18, 7.5);
        } else if (ev.type === 'hit') {
          spawnBurst(pos.x, pos.y, pos.z, ev.colorHex || '#FF9900', 8, 5.2);
        } else if (ev.type === 'dash') {
          spawnBurst(pos.x, pos.y, pos.z, '#38BDF8', 10, 4.5);
        } else if (ev.type === 'heal') {
          spawnBurst(pos.x, pos.y, pos.z, '#22C55E', 12, 4.2);
        } else if (ev.type === 'crystal' || ev.type === 'portal') {
          spawnBurst(pos.x, pos.y, pos.z, ev.colorHex || '#38BDF8', 10, 4.0);
        } else if (ev.type === 'shield') {
          spawnBurst(pos.x, pos.y, pos.z, ev.colorHex, 12, 3.8);
        }
      }
    }

    // 3. Advance & Upload Pooled Particles InstancedMesh
    if (particleInstRef.current) {
      let anyVisible = false;
      for (let i = 0; i < MAX_PARTICLE_POOL; i++) {
        const p = particlePool[i];
        if (p.active) {
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            _dummy.position.set(0, -40, 0);
            _dummy.scale.set(0.001, 0.001, 0.001);
          } else {
            anyVisible = true;
            p.vy -= 9.5 * dt;
            p.x += p.vx * dt;
            p.y = Math.max(0.15, p.y + p.vy * dt);
            p.z += p.vz * dt;
            const shrink = 1 - p.life / p.maxLife;
            const sc = Math.max(0.01, p.scale * shrink);
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.rotation.set(t * 4 + i, t * 3 + i, 0);
            _dummy.scale.set(sc, sc, sc);
            particleInstRef.current.setColorAt(i, p.color);
          }
          _dummy.updateMatrix();
          particleInstRef.current.setMatrixAt(i, _dummy.matrix);
        } else {
          _dummy.position.set(0, -40, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          particleInstRef.current.setMatrixAt(i, _dummy.matrix);
        }
      }
      particleInstRef.current.instanceMatrix.needsUpdate = true;
      if (anyVisible && particleInstRef.current.instanceColor) {
        particleInstRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 4. Update 3D Digital Storm Circular Energy Barrier
    const storm = stormRef.current;
    if (storm && stormWallRef.current && stormRingRef.current) {
      const r3d = Math.max(2, toWorld3DLength(storm.currentRadius));
      stormWallRef.current.scale.set(r3d, 1, r3d);
      stormWallRef.current.rotation.y += dt * 0.08;
      stormRingRef.current.scale.set(r3d, r3d, 1);
      const wallMat = stormWallRef.current.material as THREE.MeshBasicMaterial;
      const closing = storm.warningActive || storm.suddenDeath;
      wallMat.color.set(closing ? '#ff486d' : '#8a63fd');
      wallMat.opacity = closing ? 0.19 + Math.sin(t * 5) * 0.035 : 0.09;
    }

    // 5. Aim reticle on the ground plane
    if (aimReticleRef.current) {
      aimReticleRef.current.visible = localAliveRef.current && !view.current.first;
      aimReticleRef.current.position.set(aimWorldPosRef.current.x, 0.08, aimWorldPosRef.current.z);
      aimReticleRef.current.rotation.y = t * 1.4;
    }
  });

  return (
    <group name="combat-effects-3d">
      {/* Pooled Impact & Skill Particles */}
      <instancedMesh
        ref={particleInstRef}
        args={[undefined, undefined, MAX_PARTICLE_POOL]}
        material={particleMaterial}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* 3D Digital Storm Translucent Force-Field Barrier */}
      <mesh ref={stormWallRef} position={[0, 7.5, 0]} scale={[87.5, 1, 87.5]}>
        <cylinderGeometry args={[1, 1, 15, 48, 1, true]} />
        <meshBasicMaterial
          color="#EF4444"
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={stormRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} scale={[87.5, 87.5, 1]}>
        <ringGeometry args={[0.988, 1.0, 64]} />
        <meshBasicMaterial color="#EF4444" transparent opacity={0.85} depthWrite={false} />
      </mesh>

      {/* Ground Aim Reticle */}
      <group ref={aimReticleRef} position={[0, 0.08, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.54, 16]} />
          <meshBasicMaterial color="#FF9900" transparent opacity={0.82} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.1, 12]} />
          <meshBasicMaterial color="#F8FAFC" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
