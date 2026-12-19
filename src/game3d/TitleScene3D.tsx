import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { COSMETIC_SKINS } from '../../shared/rules';
import { useGameStore } from '../store/gameStore';
import { detectGraphicsCapabilitiesSync } from './AdaptiveGraphicsEngine';
import {
  applyStudioEnvironment,
  createAdaptiveThreeRenderer,
  scheduleAfterSoftwareDraw,
} from './rendererFactory';

interface DioramaContentProps {
  skinPrimary: string;
  skinAccent: string;
  isSoftwareGl: boolean;
}

function TitleDioramaContent({ skinPrimary, skinAccent, isSoftwareGl }: DioramaContentProps) {
  const { gl, scene, camera, invalidate } = useThree();
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const architectRef = useRef<THREE.Group>(null);
  const crystalsRef = useRef<THREE.Group>(null);

  useEffect(() => {
    scene.background = new THREE.Color('#080D19');
    scene.fog = new THREE.FogExp2('#080D19', 0.032);
    const cleanupEnv = applyStudioEnvironment(gl, scene);
    return () => cleanupEnv();
  }, [gl, scene]);

  // Software-WebGL paced rendering via fenceSync so headless/CPU renders stay responsive
  useEffect(() => {
    if (!isSoftwareGl) return;
    let active = true;
    let cancelPending: (() => void) | null = null;
    const loop = () => {
      if (!active) return;
      invalidate();
      cancelPending = scheduleAfterSoftwareDraw(gl, loop);
    };
    loop();
    return () => {
      active = false;
      cancelPending?.();
    };
  }, [gl, invalidate, isSoftwareGl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const t = state.clock.elapsedTime;

    if (outerRingRef.current) {
      outerRingRef.current.rotation.y += dt * 0.42;
      outerRingRef.current.rotation.x = 0.35 + Math.sin(t * 0.6) * 0.14;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.y -= dt * 0.72;
      innerRingRef.current.rotation.z = 0.5 + Math.cos(t * 0.8) * 0.2;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += dt * 0.85;
      coreRef.current.position.y = 3.6 + Math.sin(t * 2.0) * 0.22;
    }
    if (architectRef.current) {
      architectRef.current.position.y = 0.25 + Math.sin(t * 1.8) * 0.04;
      architectRef.current.rotation.y = -0.58 + Math.sin(t * 0.5) * 0.08;
    }
    if (crystalsRef.current) {
      crystalsRef.current.rotation.y += dt * 0.14;
    }

    // Subtle cinematic camera breathing centered asymmetrically so left-side title stays crisp
    camera.position.x = 2.0 + Math.sin(t * 0.35) * 0.4;
    camera.position.y = 5.4 + Math.cos(t * 0.28) * 0.2;
    camera.position.z = 11.8;
    camera.lookAt(1.6, 2.2, 0);
  });

  const crystalPositions = useMemo(
    () => [
      [-4.8, 0.7, -3.2],
      [4.9, 0.9, -2.5],
      [5.4, 0.65, 2.1],
      [-3.9, 0.8, 3.6],
      [0.6, 0.7, -5.2],
      [6.2, 1.1, -0.4],
    ],
    []
  );

  return (
    <>
      <hemisphereLight args={['#93C5FD', '#0F172A', 0.95]} />
      <directionalLight position={[10, 16, 8]} intensity={1.6} color="#FFF4E5" />
      <directionalLight position={[-12, 8, -10]} intensity={0.55} color="#38BDF8" />
      <pointLight position={[3.2, 4.0, -1.2]} intensity={14} distance={18} decay={2} color="#38BDF8" />
      <pointLight position={[3.2, 2.2, 1.8]} intensity={6} distance={12} decay={2} color="#FF9900" />

      {/* Ground architectural grid base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0, 0]}>
        <circleGeometry args={[32, 36]} />
        <meshStandardMaterial color="#0C1426" roughness={0.85} metalness={0.2} />
      </mesh>
      <gridHelper args={[44, 22, '#1E3A5F', '#111C33']} position={[2.2, 0.02, 0]} />

      {/* HERO CLOUD NEXUS REACTOR (offset slightly right to frame the menu cleanly) */}
      <group position={[3.4, 0, -1.4]}>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[4.4, 5.0, 0.32, 16]} />
          <meshStandardMaterial color="#13203A" roughness={0.55} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[2.5, 2.9, 0.24, 12]} />
          <meshStandardMaterial color="#1D2F52" roughness={0.45} metalness={0.55} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.56, 0]}>
          <ringGeometry args={[2.2, 2.45, 32]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.8} />
        </mesh>
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.95, 1.35, 1.25, 8]} />
          <meshStandardMaterial color="#0F172A" roughness={0.4} metalness={0.68} />
        </mesh>

        {/* 4 Pylons */}
        {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, i) => (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[2.1, 1.65, 0]} rotation={[0, 0, 0.24]}>
              <boxGeometry args={[0.36, 2.6, 0.52]} />
              <meshStandardMaterial color="#1E2F4D" roughness={0.48} metalness={0.55} />
            </mesh>
            <mesh position={[1.85, 2.85, 0]}>
              <boxGeometry args={[0.22, 0.34, 0.36]} />
              <meshStandardMaterial
                color="#FF9900"
                emissive="#FF9900"
                emissiveIntensity={0.85}
                roughness={0.3}
              />
            </mesh>
          </group>
        ))}

        {/* Orbital Rings & Floating Octahedron Core */}
        <mesh ref={outerRingRef} position={[0, 3.6, 0]}>
          <torusGeometry args={[2.15, 0.1, 10, 36]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={0.55}
            roughness={0.25}
            metalness={0.72}
          />
        </mesh>
        <mesh ref={innerRingRef} position={[0, 3.6, 0]}>
          <torusGeometry args={[1.4, 0.085, 10, 28]} />
          <meshStandardMaterial
            color="#FF9900"
            emissive="#FF9900"
            emissiveIntensity={0.6}
            roughness={0.28}
            metalness={0.7}
          />
        </mesh>
        <mesh ref={coreRef} position={[0, 3.6, 0]}>
          <octahedronGeometry args={[0.82, 0]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={0.95}
            roughness={0.16}
            metalness={0.45}
            flatShading
          />
        </mesh>

        {/* Orbiting low-poly energy crystals */}
        <group ref={crystalsRef}>
          {crystalPositions.map(([cx, cy, cz], idx) => (
            <mesh key={idx} position={[cx, cy, cz]} rotation={[0.25, idx * 0.9, 0.15]}>
              <octahedronGeometry args={[0.35 + (idx % 2) * 0.12, 0]} />
              <meshStandardMaterial
                color={idx % 3 === 0 ? '#8B5CF6' : idx % 3 === 1 ? '#38BDF8' : '#22C55E'}
                emissive={idx % 3 === 0 ? '#8B5CF6' : idx % 3 === 1 ? '#38BDF8' : '#22C55E'}
                emissiveIntensity={0.55}
                roughness={0.2}
                flatShading
              />
            </mesh>
          ))}
        </group>
      </group>

      {/* STYLIZED CLOUD ARCHITECT EXPLORER STANDING IN FOREGROUND FACING THE REACTOR */}
      <group ref={architectRef} position={[2.25, 0.25, 2.8]} scale={[1.15, 1.15, 1.15]}>
        {/* Pedestal disc */}
        <mesh position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.9, 1.05, 0.2, 16]} />
          <meshStandardMaterial color="#162238" roughness={0.5} metalness={0.5} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
          <ringGeometry args={[0.75, 0.88, 24]} />
          <meshBasicMaterial color="#FF9900" transparent opacity={0.85} />
        </mesh>
        {/* Legs */}
        <mesh position={[-0.22, 0.34, 0]}>
          <boxGeometry args={[0.24, 0.62, 0.3]} />
          <meshStandardMaterial color="#1E293B" roughness={0.7} metalness={0.25} />
        </mesh>
        <mesh position={[0.22, 0.34, 0]}>
          <boxGeometry args={[0.24, 0.62, 0.3]} />
          <meshStandardMaterial color="#1E293B" roughness={0.7} metalness={0.25} />
        </mesh>
        {/* Torso */}
        <mesh position={[0, 0.98, 0]}>
          <boxGeometry args={[0.74, 0.78, 0.5]} />
          <meshStandardMaterial color={skinPrimary} roughness={0.68} metalness={0.22} />
        </mesh>
        {/* Shoulders */}
        <mesh position={[-0.48, 1.24, 0]}>
          <boxGeometry args={[0.26, 0.24, 0.42]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.32} metalness={0.58} />
        </mesh>
        <mesh position={[0.48, 1.24, 0]}>
          <boxGeometry args={[0.26, 0.24, 0.42]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.32} metalness={0.58} />
        </mesh>
        {/* Arms */}
        <mesh position={[-0.5, 0.84, 0]}>
          <boxGeometry args={[0.2, 0.56, 0.22]} />
          <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.3} />
        </mesh>
        <mesh position={[0.5, 0.84, 0.08]} rotation={[-0.3, 0, 0]}>
          <boxGeometry args={[0.22, 0.56, 0.24]} />
          <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.3} />
        </mesh>
        {/* Backpack */}
        <mesh position={[0, 1.02, -0.34]}>
          <boxGeometry args={[0.52, 0.62, 0.24]} />
          <meshStandardMaterial color="#0F172A" roughness={0.52} metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.02, -0.47]}>
          <boxGeometry args={[0.22, 0.42, 0.05]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
        {/* Helmet & Visor */}
        <mesh position={[0, 1.66, 0]}>
          <boxGeometry args={[0.58, 0.52, 0.56]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.36} metalness={0.25} />
        </mesh>
        <mesh position={[0, 1.68, 0.27]}>
          <boxGeometry args={[0.46, 0.24, 0.08]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive={skinAccent}
            emissiveIntensity={0.5}
            roughness={0.14}
            metalness={0.5}
          />
        </mesh>
      </group>
    </>
  );
}

export function TitleScene3D() {
  const selectedSkinId = useGameStore((s) => s.selectedSkinId);
  const skin = COSMETIC_SKINS.find((s) => s.id === selectedSkinId) || COSMETIC_SKINS[0];
  const caps = useMemo(() => detectGraphicsCapabilitiesSync(), []);

  return (
    <div
      aria-hidden="true"
      data-testid="title-3d-backdrop"
      className="fixed inset-0 z-0 w-full h-full pointer-events-none"
    >
      <Canvas
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        camera={{ fov: 38, near: 0.5, far: 120, position: [2.6, 5.6, 11.4] }}
        dpr={caps.isSoftwareGl ? 1 : [1, 1.75]}
        gl={async (defaultProps) => {
          const canvas = defaultProps.canvas as HTMLCanvasElement;
          return createAdaptiveThreeRenderer({
            canvas,
            enginePref: 'webgl2',
            antialias: !caps.isSoftwareGl,
            shadowsEnabled: false,
            pixelRatio: caps.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
          });
        }}
      >
        <TitleDioramaContent
          skinPrimary={skin.primaryColor}
          skinAccent={skin.accentColor}
          isSoftwareGl={caps.isSoftwareGl}
        />
      </Canvas>
      {/* Clean asymmetric readability scrim on the left where menu typography sits */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,13,25,0.88) 0%, rgba(8,13,25,0.62) 44%, rgba(8,13,25,0.14) 100%)',
        }}
      />
    </div>
  );
}
