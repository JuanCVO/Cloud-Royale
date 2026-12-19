import { buildStructure } from './districts';
import { Skyline } from './Skyline';
import { Wayfinding } from './Wayfinding';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { MAP_DATA } from '../../shared/mapData';
import {
  WORLD_3D_DEPTH,
  WORLD_3D_HALF_D,
  WORLD_3D_HALF_W,
  WORLD_3D_WIDTH,
  groundHeightAt,
  toWorld3D,
} from '../../shared/world3d';
import { createArenaFloorTexture, deckBump, chestMarker } from './materials';

interface WorldGeometry3DProps {
  shadowsEnabled: boolean;
  view: React.RefObject<{first: boolean}>;
  openedChestsRef: React.MutableRefObject<Set<string>>;
  crystalStatesRef: React.MutableRefObject<Map<string, { availableAt: number }>>;
  healStatesRef: React.MutableRefObject<Map<string, { availableAt: number }>>;
  serverTimeRef: React.MutableRefObject<number>;
  occludableMeshesRef: React.MutableRefObject<THREE.Mesh[]>;
}

// Reusable scratch objects (zero GC allocations inside useFrame)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Generates deterministic low-poly trees, rocks, and ridge monoliths outside
 * the playable 120x120 Sector Zero perimeter so the world sits naturally inside
 * an atmospheric low-poly valley rather than floating in an empty void.
 */
function generatePerimeterDecor() {
  const trees: Array<{ x: number; y: number; z: number; scale: number; rotY: number; tint: string }> = [];
  const rocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rotY: number; tint: string }> = [];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const treeTints = ['#128b78', '#4ba986', '#237691', '#416286'];
  const rockTints = ['#344267', '#686796', '#3c4977', '#516093'];

  // Outer perimeter ring of low-poly tech-pines & basalt rocks (radius 63..115)
  for (let i = 0; i < 84; i++) {
    const angle = (i / 84) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const dist = 64 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) + rand() * 15;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = groundHeightAt(x, z);
    trees.push({
      x,
      y,
      z,
      scale: 1.2 + rand() * 0.94,
      rotY: rand() * Math.PI * 2,
      tint: treeTints[i % treeTints.length],
    });
  }

  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.1;
    const dist = 68 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))) + rand() * 23;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = groundHeightAt(x, z);
    rocks.push({
      x,
      y,
      z,
      sx: 2.0 + rand() * 3.6,
      sy: 1.5 + rand() * 4.5,
      sz: 2.0 + rand() * 3.6,
      rotY: rand() * Math.PI * 2,
      tint: rockTints[i % rockTints.length],
    });
  }

  return { trees, rocks };
}

export function WorldGeometry3D({
  view,
  shadowsEnabled,
  openedChestsRef,
  crystalStatesRef,
  healStatesRef,
  serverTimeRef,
  occludableMeshesRef,
}: WorldGeometry3DProps) {
  const { gl } = useThree();

  // Animated hero & interactive refs
  const reactorRingOuterRef = useRef<THREE.Mesh>(null);
  const reactorRingInnerRef = useRef<THREE.Mesh>(null);
  const reactorCoreRef = useRef<THREE.Mesh>(null);
  const crystalInstRef = useRef<THREE.InstancedMesh>(null);
  const healCrossRefs = useRef<Array<THREE.Group | null>>([]);
  const portalRingRefs = useRef<Array<THREE.Mesh | null>>([]);
  const chestRefs = useRef<Array<THREE.Group | null>>([]);
  const treeTrunksRef = useRef<THREE.InstancedMesh>(null);
  const treeFoliageLowRef = useRef<THREE.InstancedMesh>(null);
  const treeFoliageHighRef = useRef<THREE.InstancedMesh>(null);
  const rocksInstRef = useRef<THREE.InstancedMesh>(null);
  const buildingsGroupRef = useRef<THREE.Group>(null);

  const deck = useMemo(deckBump, []);
  const markers = useMemo(() => [chestMarker(false), chestMarker(true)], []);
  useEffect(() => () => { deck.dispose(); markers.forEach(m => m.dispose()); }, [deck, markers]);
  const floorTexture = useMemo(() => {
    const maxAniso =
      'capabilities' in gl && gl.capabilities && typeof gl.capabilities.getMaxAnisotropy === 'function'
        ? gl.capabilities.getMaxAnisotropy()
        : 4;
    return createArenaFloorTexture(maxAniso);
  }, [gl]);

  // Sculpted outer horizon terrain mesh (340 x 340 units) extending smoothly into fog
  const outerTerrainGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(340, 340, 44, 44);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const insidePlayable = Math.abs(x) < WORLD_3D_HALF_W + 1 && Math.abs(z) < WORLD_3D_HALF_D + 1;
      const y = insidePlayable ? -0.18 : groundHeightAt(x, z) - 0.15;
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const obstacles3D = useMemo(() => MAP_DATA.obstacles
    .filter(obs => obs.id !== 'cn-core')
    .map(obs => ({ id: obs.id, ...buildStructure(obs) })), []);
  useEffect(() => () => obstacles3D.forEach(o => o.geometry.dispose()), [obstacles3D]);

  const decor = useMemo(() => generatePerimeterDecor(), []);

  // Shared reusable materials (calibrated roughness variance >= 0.25)
  const sharedMaterials = useMemo(() => {
    return {
      trunkMat: new THREE.MeshStandardMaterial({
        color: '#3B2F2F',
        roughness: 0.9,
        metalness: 0.05,
      }),
      foliageMat: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.78,
        metalness: 0.05,
        flatShading: true,
      }),
      rockMat: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.88,
        metalness: 0.12,
        flatShading: true,
      }),
      crystalMat: new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.65,
        roughness: 0.18,
        metalness: 0.4,
        flatShading: true,
      }),
      healCrossMat: new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#16A34A',
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.2,
      }),
      nexusCoreMat: new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.45,
        flatShading: true,
      }),
      nexusOrangeRingMat: new THREE.MeshStandardMaterial({
        color: '#FF9900',
        emissive: '#FF9900',
        emissiveIntensity: 0.5,
        roughness: 0.28,
        metalness: 0.7,
      }),
      nexusCyanRingMat: new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.72,
      }),
    };
  }, []);

  // Cleanup procedural resources on unmount
  useEffect(() => {
    return () => {
      floorTexture.dispose();
      outerTerrainGeometry.dispose();
      Object.values(sharedMaterials).forEach((m) => m.dispose());
    };
  }, [floorTexture, outerTerrainGeometry, sharedMaterials]);

  // Populate static InstancedMesh trees & rocks once
  useEffect(() => {
    if (treeTrunksRef.current && treeFoliageLowRef.current && treeFoliageHighRef.current) {
      decor.trees.forEach((t, i) => {
        // Trunk
        _dummy.position.set(t.x, t.y + 0.85 * t.scale, t.z);
        _dummy.rotation.set(0, t.rotY, 0);
        _dummy.scale.set(t.scale, t.scale, t.scale);
        _dummy.updateMatrix();
        treeTrunksRef.current!.setMatrixAt(i, _dummy.matrix);

        // Lower foliage tier
        _dummy.position.set(t.x, t.y + 2.15 * t.scale, t.z);
        _dummy.scale.set(t.scale * 1.05, t.scale, t.scale * 1.05);
        _dummy.updateMatrix();
        treeFoliageLowRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(t.tint);
        treeFoliageLowRef.current!.setColorAt(i, _color);

        // Upper foliage crown
        _dummy.position.set(t.x, t.y + 3.4 * t.scale, t.z);
        _dummy.scale.set(t.scale * 0.75, t.scale * 0.85, t.scale * 0.75);
        _dummy.updateMatrix();
        treeFoliageHighRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(t.tint).offsetHSL(0, 0.04, 0.06);
        treeFoliageHighRef.current!.setColorAt(i, _color);
      });
      treeTrunksRef.current.instanceMatrix.needsUpdate = true;
      treeFoliageLowRef.current.instanceMatrix.needsUpdate = true;
      treeFoliageHighRef.current.instanceMatrix.needsUpdate = true;
      if (treeFoliageLowRef.current.instanceColor) {
        treeFoliageLowRef.current.instanceColor.needsUpdate = true;
      }
      if (treeFoliageHighRef.current.instanceColor) {
        treeFoliageHighRef.current.instanceColor.needsUpdate = true;
      }
      treeTrunksRef.current.computeBoundingSphere();
      treeFoliageLowRef.current.computeBoundingSphere();
      treeFoliageHighRef.current.computeBoundingSphere();
    }

    if (rocksInstRef.current) {
      decor.rocks.forEach((r, i) => {
        _dummy.position.set(r.x, r.y + r.sy * 0.35, r.z);
        _dummy.rotation.set(0.12 * (i % 3), r.rotY, 0.08 * ((i + 1) % 3));
        _dummy.scale.set(r.sx, r.sy, r.sz);
        _dummy.updateMatrix();
        rocksInstRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(r.tint);
        rocksInstRef.current!.setColorAt(i, _color);
      });
      rocksInstRef.current.instanceMatrix.needsUpdate = true;
      if (rocksInstRef.current.instanceColor) rocksInstRef.current.instanceColor.needsUpdate = true;
      rocksInstRef.current.computeBoundingSphere();
    }
  }, [decor]);

  // Register tall building meshes for camera-to-player occlusion fade
  useEffect(() => {
    const meshes: THREE.Mesh[] = [];
    if (buildingsGroupRef.current) {
      buildingsGroupRef.current.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.userData.occludable) {
          meshes.push(obj);
        }
      });
    }
    occludableMeshesRef.current = meshes;
  }, [obstacles3D, occludableMeshesRef]);

  // Animate Reactor, Crystals (InstancedMesh), Chests, Heals, and Portals cleanly without React re-renders
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const now = serverTimeRef.current || Date.now();

    // 1. Central Cloud Nexus Reactor orbital rings & floating core
    if (reactorRingOuterRef.current) {
      reactorRingOuterRef.current.rotation.y += delta * 0.45;
      reactorRingOuterRef.current.rotation.x = Math.sin(t * 0.6) * 0.25 + 0.35;
    }
    if (reactorRingInnerRef.current) {
      reactorRingInnerRef.current.rotation.y -= delta * 0.8;
      reactorRingInnerRef.current.rotation.z = Math.cos(t * 0.8) * 0.35 + 0.45;
    }
    if (reactorCoreRef.current) {
      reactorCoreRef.current.rotation.y += delta * 0.9;
      reactorCoreRef.current.position.y = 7.8 + Math.sin(t * 2.2) * 0.32;
    }

    // 2. InstancedMesh Energy Crystals (bobbing & hiding collected crystals)
    if (crystalInstRef.current) {
      const crystalStates = crystalStatesRef.current;
      for (let i = 0; i < MAP_DATA.crystals.length; i++) {
        const cry = MAP_DATA.crystals[i];
        const runtime = crystalStates.get(cry.id);
        const available = !runtime || runtime.availableAt <= now;
        const pos = toWorld3D(cry.x, cry.y);
        if (available) {
          _dummy.position.set(pos.x, pos.y + 0.85 + Math.sin(t * 2.8 + i) * 0.16, pos.z);
          _dummy.rotation.set(0.2, t * 1.4 + i, 0.15);
          _dummy.scale.set(0.55, 0.85, 0.55);
        } else {
          _dummy.position.set(pos.x, -20, pos.z);
          _dummy.scale.set(0.001, 0.001, 0.001);
        }
        _dummy.updateMatrix();
        crystalInstRef.current.setMatrixAt(i, _dummy.matrix);
      }
      crystalInstRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Healing Stations rotating medical crosses
    const healStates = healStatesRef.current;
    for (let i = 0; i < MAP_DATA.healingStations.length; i++) {
      const cross = healCrossRefs.current[i];
      if (!cross) continue;
      const hs = MAP_DATA.healingStations[i];
      const runtime = healStates.get(hs.id);
      const ready = !runtime || runtime.availableAt <= now;
      cross.visible = ready;
      if (ready) {
        cross.rotation.y += delta * 1.3;
        cross.position.y = 1.2 + Math.sin(t * 2.5 + i) * 0.12;
      }
    }

    // 4. Transport Portals vortex rings
    for (let i = 0; i < MAP_DATA.portals.length; i++) {
      const ring = portalRingRefs.current[i];
      if (ring) {
        ring.rotation.z += delta * 1.8;
      }
    }

    for (const [i, chest] of MAP_DATA.chests.entries()) {
      const group = chestRefs.current[i];
      if (!group) continue;
      group.visible = !openedChestsRef.current.has(chest.id);
      const marker = group.getObjectByName('marker');
      if (marker) marker.position.y = 2.78 + Math.sin(t * 3 + i) * 0.12;
    }
  });

  return (
    <group name="sector-zero-world">
      {/* Extended Sculpted Horizon Terrain (blends smoothly into horizon fog) */}
      <mesh geometry={outerTerrainGeometry} receiveShadow={shadowsEnabled}>
        <meshStandardMaterial color="#36506b" roughness={0.92} metalness={0.08} flatShading />
      </mesh>

      {/* Playable 120x120 Sector Zero Arena Deck (offset y=0 to stay above outer terrain) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow={shadowsEnabled}
        name="sector-zero-ground"
      >
        <planeGeometry args={[WORLD_3D_WIDTH, WORLD_3D_DEPTH, 1, 1]} />
        <meshStandardMaterial
          map={floorTexture} bumpMap={deck} bumpScale={0.037}
          color="#ffffff"
          roughness={0.82}
          metalness={0.14}
        />
      </mesh>

      {/* Perimeter Edge Bevel Trim around Playable 120x120 Arena */}
      <mesh position={[0, -0.35, 0]}>
        <boxGeometry args={[WORLD_3D_WIDTH + 1.4, 0.68, WORLD_3D_DEPTH + 1.4]} />
        <meshStandardMaterial color="#1E293B" roughness={0.6} metalness={0.45} />
      </mesh>

      {/* CENTRAL CLOUD NEXUS HERO REACTOR (0, 0, 0) */}
      <group position={[0, 0.02, 0]} name="cloud-nexus-reactor">
        {/* Stepped circular amphitheater platform */}
        <mesh position={[0, 0.16, 0]} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[14.5, 16.5, 0.34, 24]} />
          <meshStandardMaterial color="#304567" roughness={0.62} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.36, 0]} receiveShadow={shadowsEnabled}>
          <cylinderGeometry args={[6.2, 7.2, 0.32, 16]} />
          <meshStandardMaterial color="#1D2F52" roughness={0.45} metalness={0.5} />
        </mesh>
        {/* Glowing Nexus base trim ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.54, 0]}>
          <ringGeometry args={[5.5, 6.0, 32]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.75} />
        </mesh>
        {/* Raised containment chamber. All solid detail stays on the server's core footprint. */}
        <mesh position={[0, 1.55, 0]} castShadow={shadowsEnabled}>
          <cylinderGeometry args={[1.45, 1.9, 2.2, 8]} />
          <meshStandardMaterial color="#233553" roughness={0.4} metalness={0.55} />
        </mesh>
        <mesh position={[0, 4.05, 0]}>
          <cylinderGeometry args={[0.74, 1.12, 3.8, 16]} />
          <meshBasicMaterial color="#85f9ff" />
        </mesh>
        {[0, 1, 2, 3].map(i =>
          <group key={i} rotation={[0, i * Math.PI/2, 0]}>
            <mesh position={[1.48, 3.05, 0]} rotation={[0, 0, -0.045]} castShadow={shadowsEnabled}>
              <boxGeometry args={[0.54, 5, 1.22]}/>
              <meshStandardMaterial color="#abc3da" metalness={0.4}/>
            </mesh>
            <mesh position={[1.755, 3.05, 0]} rotation={[0, 0, -0.045]}>
              <boxGeometry args={[0.04, 4.5, 0.46]}/><meshBasicMaterial color="#ffb944"/>
            </mesh>
          </group>
        )}
        {[1.92, 2.38, 5.46].map(y =>
          <mesh key={y} position={[0,y,0]} rotation={[Math.PI/2,0,0]}>
            <torusGeometry args={[1.95,0.11,6,32]}/><meshBasicMaterial color="#43ebff"/>
          </mesh>
        )}
        {/* Bright centerline with a soft outer sleeve. Visible from every district. */}
        {[0.095, 0.34, 0.75].map((radius,i) =>
          <mesh key={radius} position={[0,34,0]}>
            <cylinderGeometry args={[radius*0.55,radius,52,12,1,true]}/>
            <meshBasicMaterial color={i ? '#43eaff' : '#ddffff'} transparent opacity={[0.97,0.34,0.12][i]}
              depthWrite={false} blending={THREE.AdditiveBlending}/>
          </mesh>
        )}
        {[7.7, 11.6, 13.9].map((radius,i) =>
          <mesh key={radius} position={[0,0.345,0]} rotation={[-Math.PI/2,0,0]}>
            <ringGeometry args={[radius-0.08,radius,64]}/>
            <meshBasicMaterial color={i===1 ? '#ffb842' : '#57daff'}/>
          </mesh>
        )}
        {/* Counter-rotating orbital rings */}
        <mesh
          ref={reactorRingOuterRef}
          position={[0, 7.8, 0]}
          material={sharedMaterials.nexusCyanRingMat}
        >
          <torusGeometry args={[4.1, 0.14, 10, 56]} />
        </mesh>
        <mesh
          ref={reactorRingInnerRef}
          position={[0, 7.8, 0]}
          material={sharedMaterials.nexusOrangeRingMat}
        >
          <torusGeometry args={[2.7, 0.12, 10, 48]} />
        </mesh>
        {/* Floating glowing faceted Cloud Nexus core */}
        <mesh
          ref={reactorCoreRef}
          position={[0, 7.8, 0]}
          material={sharedMaterials.nexusCoreMat}
          castShadow={shadowsEnabled}
        >
          <octahedronGeometry args={[1.85, 0]} />
        </mesh>
      </group>

      <group ref={buildingsGroupRef} name="sector-zero-structures">
        {obstacles3D.map(({ id, geometry, pos }) => (
          <mesh key={id} name={id} geometry={geometry} castShadow={shadowsEnabled}
            position={[pos.x, pos.y, pos.z]} receiveShadow={shadowsEnabled}
            userData={{ occludable: true }}>
            <meshStandardMaterial vertexColors roughness={0.57} metalness={0.24} />
          </mesh>
        ))}
      </group>
      <Wayfinding view={view} />
      <Skyline />

      <group name="supply-chests">
        {MAP_DATA.chests.map((chest, i) => {
          const pos = toWorld3D(chest.x, chest.y);
          const trim = chest.rare ? '#e197ff' : '#ffbb30';
          return (
            <group key={chest.id} position={[pos.x, pos.y, pos.z]} ref={el => { chestRefs.current[i] = el; }}>
              <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.37, 1.46, 32]} />
                <meshBasicMaterial color={trim} transparent opacity={0.8} />
              </mesh>
              <mesh position={[0, 0.48, 0]} castShadow={shadowsEnabled}>
                <boxGeometry args={[1.96, 0.92, 1.22]} />
                <meshStandardMaterial color="#43274b" metalness={0.25} />
              </mesh>
              <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 8, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.67, 0.67, 1.96, 8, 1, false, 0, Math.PI * 2]} />
                <meshStandardMaterial color={trim} emissive={trim} emissiveIntensity={0.32} />
              </mesh>
              {[-0.67, 0.67].map(x => (
                <mesh key={x} position={[x, 0.82, 0]}>
                  <boxGeometry args={[0.17, 1.68, 1.36]} />
                  <meshStandardMaterial color="#221b3c" />
                </mesh>
              ))}
              <mesh position={[0, 0.84, 0.67]}>
                <boxGeometry args={[0.42, 0.47, 0.16]} />
                <meshBasicMaterial color="#fffee1" />
              </mesh>
              <sprite name="marker" position={[0,2.78,0]} scale={[1.15,1.15,1]}>
                <spriteMaterial map={markers[Number(chest.rare)]} transparent depthWrite={false} toneMapped={false}/>
              </sprite>
            </group>
          );
        })}
      </group>

      {/* 8 3D HEALING STATIONS */}
      <group name="healing-stations">
        {MAP_DATA.healingStations.map((hs, idx) => {
          const pos = toWorld3D(hs.x, hs.y);
          return (
            <group key={hs.id} position={[pos.x, pos.y, pos.z]}>
              <mesh position={[0, 0.1, 0]} receiveShadow={shadowsEnabled}>
                <cylinderGeometry args={[1.1, 1.25, 0.2, 16]} />
                <meshStandardMaterial color="#122B22" roughness={0.55} metalness={0.35} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.22, 0]}>
                <ringGeometry args={[0.85, 1.05, 24]} />
                <meshBasicMaterial color="#22C55E" transparent opacity={0.7} />
              </mesh>
              <group
                ref={(el) => {
                  healCrossRefs.current[idx] = el;
                }}
                position={[0, 1.2, 0]}
              >
                <mesh material={sharedMaterials.healCrossMat}>
                  <boxGeometry args={[0.95, 0.28, 0.28]} />
                </mesh>
                <mesh material={sharedMaterials.healCrossMat}>
                  <boxGeometry args={[0.28, 0.95, 0.28]} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>

      {/* 4 PAIRED 3D TRANSPORT PORTALS */}
      <group name="transport-portals">
        {MAP_DATA.portals.map((portal, idx) => {
          const pos = toWorld3D(portal.x, portal.y);
          return (
            <group key={portal.id} position={[pos.x, pos.y, pos.z]}>
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[1.25, 1.45, 0.24, 12]} />
                <meshStandardMaterial color="#181A33" roughness={0.5} metalness={0.5} />
              </mesh>
              <mesh
                ref={(el) => {
                  portalRingRefs.current[idx] = el;
                }}
                position={[0, 1.55, 0]}
              >
                <torusGeometry args={[1.15, 0.14, 10, 24]} />
                <meshStandardMaterial
                  color={portal.colorHex}
                  emissive={portal.colorHex}
                  emissiveIntensity={0.7}
                  roughness={0.25}
                  metalness={0.6}
                />
              </mesh>
              <mesh position={[0, 1.55, 0]}>
                <circleGeometry args={[0.98, 20]} />
                <meshBasicMaterial
                  color={portal.colorHex}
                  transparent
                  opacity={0.22}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* 16 INSTANCED ENERGY CRYSTALS */}
      <instancedMesh
        ref={crystalInstRef}
        args={[undefined, undefined, MAP_DATA.crystals.length]}
        material={sharedMaterials.crystalMat}
        frustumCulled={false}
      >
        <octahedronGeometry args={[0.75, 0]} />
      </instancedMesh>

      {/* INSTANCED LOW-POLY TECH TREES (Trunks + 2-tier Faceted Cones) */}
      <instancedMesh
        ref={treeTrunksRef}
        args={[undefined, undefined, decor.trees.length]}
        material={sharedMaterials.trunkMat}
      >
        <cylinderGeometry args={[0.24, 0.38, 1.7, 6]} />
      </instancedMesh>
      <instancedMesh
        ref={treeFoliageLowRef}
        args={[undefined, undefined, decor.trees.length]}
        material={sharedMaterials.foliageMat}
      >
        <coneGeometry args={[1.35, 2.2, 6]} />
      </instancedMesh>
      <instancedMesh
        ref={treeFoliageHighRef}
        args={[undefined, undefined, decor.trees.length]}
        material={sharedMaterials.foliageMat}
      >
        <coneGeometry args={[0.95, 1.8, 6]} />
      </instancedMesh>

      {/* INSTANCED PERIMETER BASALT RIDGE ROCKS */}
      <instancedMesh
        ref={rocksInstRef}
        args={[undefined, undefined, decor.rocks.length]}
        material={sharedMaterials.rockMat}
      >
        <dodecahedronGeometry args={[1, 0]} />
      </instancedMesh>
    </group>
  );
}
