import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { createKestrel, paletteFor } from './kestrel';
import { detectGraphicsCapabilitiesSync } from './AdaptiveGraphicsEngine';

function Pilot({ skinId }: { skinId: string }) {
  const pilot = useMemo(() => createKestrel('arctic'), []);
  const pivot = useRef<Group>(null);
  useEffect(() => () => pilot.dispose(), [pilot]);
  useEffect(() => pilot.materials.applyPalette(paletteFor(skinId)), [pilot, skinId]);
  useFrame(({ clock }, dt) => {
    pilot.animate(false, clock.elapsedTime, dt);
    if (pivot.current) pivot.current.rotation.y = -0.55 + 0.42 * Math.sin(clock.elapsedTime * 0.7);
  });
  return (
    <group position={[0, -0.95, 0]}>
      <group ref={pivot}><primitive object={pilot.root} dispose={null}/></group>
      <mesh position={[0, -0.055, 0]}>
        <cylinderGeometry args={[0.65, 0.7, 0.10, 48]}/>
        <meshStandardMaterial color="#202b4a" metalness={0.45}/>
      </mesh>
      <mesh rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[0.56, 0.58, 48]}/>
        <meshBasicMaterial color={paletteFor(skinId).glowColor} toneMapped={false}/>
      </mesh>
    </group>
  );
}

export default function KestrelPreview({ skinId }: { skinId: string }) {
  const caps = detectGraphicsCapabilitiesSync();
  if (!caps.webGl2Available) return <div>{paletteFor(skinId).subtitle}</div>;
  return (
    <Canvas camera={{ position: [0, 0.26, 3.78], fov: 34 }} dpr={[1, 1.6]} gl={{ alpha: true, antialias: !caps.isSoftwareGl }}>
      <hemisphereLight args={['#f3f6ff', '#8079ac', 1.7]}/>
      <directionalLight position={[-3, 5, 4]} color="#fff0dc" intensity={3.1}/>
      <directionalLight position={[2, 2, -2]} color="#5ceaff" intensity={4}/>
      <directionalLight position={[1, -0.2, 3]} color="#c5dfff" intensity={0.8}/>
      <Pilot skinId={skinId}/>
    </Canvas>
  );
}
