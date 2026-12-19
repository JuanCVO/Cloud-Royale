import { createKestrel, type createRivalModels } from './kestrel';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { COSMETIC_SKINS, DUEL_RADIUS } from '../../shared/rules';
import type { PlayerSnapshot } from '../../shared/types';
import { aimAngleToYaw3D, toWorld3D, toWorld3DLength } from '../../shared/world3d';
import { createContactShadowTexture, createNameplateTexture, drawNameplateCanvas } from './materials';

interface ArchitectCharacter3DProps {
  view: React.RefObject<{ first: boolean; run: number; phase: number }>;
  rivals: ReturnType<typeof createRivalModels>;
  playerId: string;
  isLocal: boolean;
  shadowsEnabled: boolean;
  playersMapRef: React.MutableRefObject<Map<string, PlayerSnapshot>>;
  localPredictedPosRef: React.MutableRefObject<{ x: number; z: number; yaw: number } | null>;
}

export function ArchitectCharacter3D({
  rivals, view,
  playerId,
  isLocal,
  shadowsEnabled,
  playersMapRef,
  localPredictedPosRef,
}: ArchitectCharacter3DProps) {
  const radiusRef = useRef<THREE.Mesh>(null);
  const rootRef = useRef<THREE.Group>(null);
  const bodyRigRef = useRef<THREE.Group>(null);
  const shieldDomeRef = useRef<THREE.Mesh>(null);

  const initialSnap = playersMapRef.current.get(playerId);
  const skin = useMemo(() => {
    const id = initialSnap?.skinId;
    return COSMETIC_SKINS.find((s) => s.id === id) || COSMETIC_SKINS[0];
  }, [initialSnap?.skinId]);

  const model = useMemo(() => isLocal ? createKestrel(skin.id) : rivals.create(skin.id), [isLocal, rivals, skin.id]);
  useEffect(() => () => model.dispose(), [model]);
  useEffect(() => {
    model.root.traverseVisible(obj => {
      if (obj instanceof THREE.Mesh) obj.castShadow = obj.receiveShadow = shadowsEnabled;
    });
  }, [model, shadowsEnabled]);

  // Copy just the animated forearms, retaining Kestrel's selected materials and wrist display.
  const hands = useMemo(() => {
    if (!isLocal) return null;
    const pair = new THREE.Group();
    pair.visible = false;
    for (const side of ['Left', 'Right']) {
      const arm = model.root.getObjectByName('Joint_' + side + 'Elbow')!.clone();
      arm.getObjectByName('Socket_RightWeapon')?.removeFromParent();
      arm.traverse(part => { part.castShadow = part.receiveShadow = false; });
      pair.add(arm);
    }
    return pair;
  }, [model, isLocal]);
  const nameplate = useRef<THREE.Sprite>(null);
  const contactTex = useMemo(() => createContactShadowTexture(), []);
  const nameplateTex = useMemo(
    () =>
      createNameplateTexture(
        initialSnap?.username || 'Architect',
        1,
        0,
        skin.accentColor,
        isLocal
      ),
    [initialSnap?.username, skin.accentColor, isLocal]
  );

  // Track last rendered nameplate state so we only repaint the 2D canvas when HP/shield/name changes
  const lastPlateStateRef = useRef({ hp: -1, shield: -1, name: '' });
  const interpPosRef = useRef(
    initialSnap ? toWorld3D(initialSnap.x, initialSnap.y) : { x: 0, y: 0, z: 0 }
  );
  const interpYawRef = useRef(initialSnap ? aimAngleToYaw3D(initialSnap.aimAngle) : 0);
  const hitFlashRef = useRef(0);
  const lastHitAtRef = useRef(0);

  useEffect(() => {
    return () => {
      contactTex.dispose();
      nameplateTex.dispose();
    };
  }, [contactTex, nameplateTex]);

  useFrame((state, delta) => {
    const snap = playersMapRef.current.get(playerId);
    const root = rootRef.current;
    if (!snap || !root) return;

    const dt = Math.min(delta, 0.08);
    const target3d = toWorld3D(snap.x, snap.y);

    if (hands) {
      hands.visible = view.current.first && snap.alive;
      if (hands.visible) {
        const camera = state.camera as THREE.PerspectiveCamera;
        const { phase, run } = view.current;
        const halfHeight = 0.48 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        hands.position.copy(camera.position);
        hands.quaternion.copy(camera.quaternion);
        for (const [i, arm] of hands.children.entries()) {
          const side = i === 0 ? -1 : 1;
          const swing = Math.sin(phase) * side * run;
          arm.position.set(side * (0.12 + Math.min(0.43, halfHeight * camera.aspect * 0.61)),
            -0.085 - halfHeight * 0.79 + swing * 0.037 + Math.sin(state.clock.elapsedTime * 2) * 0.004,
            -0.25 - swing * 0.068);
          arm.rotation.set(1.90 + swing * 0.08, side * 0.34, -side * 0.16, 'YXZ');
        }
        root.visible = false;
        return;
      }
    }
    if (nameplate.current) {
      nameplate.current.material.depthTest = view.current.first;
      const k = view.current.first ? Math.min(1, state.camera.position.distanceTo(root.position) / 10) : 1;
      nameplate.current.scale.set(3.45 * k, 0.97 * k, 1);
    }
    if (isLocal && localPredictedPosRef.current && snap.alive) {
      const pred = localPredictedPosRef.current;
      interpPosRef.current.x = pred.x;
      interpPosRef.current.z = pred.z;
      interpPosRef.current.y = target3d.y;
      interpYawRef.current = pred.yaw;
    } else {
      // Remote players & bots: silky exponential interpolation between 20Hz snapshots
      const alpha = 1 - Math.exp(-13 * dt);
      interpPosRef.current.x += (target3d.x - interpPosRef.current.x) * alpha;
      interpPosRef.current.z += (target3d.z - interpPosRef.current.z) * alpha;
      interpPosRef.current.y += (target3d.y - interpPosRef.current.y) * alpha;

      const targetYaw = aimAngleToYaw3D(snap.aimAngle);
      let diff = targetYaw - interpYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      interpYawRef.current += diff * Math.min(1, 14 * dt);
    }

    root.position.set(interpPosRef.current.x, interpPosRef.current.y, interpPosRef.current.z);

    // Elimination fade/shrink animation
    if (!snap.alive) {
      root.scale.lerp(new THREE.Vector3(0.01, 0.01, 0.01), Math.min(1, 10 * dt));
      if (root.scale.x < 0.04) root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.set(1, 1, 1);

    if (bodyRigRef.current) {
      bodyRigRef.current.rotation.y = interpYawRef.current;
    }

    if (radiusRef.current) radiusRef.current.visible = !snap.dueling;
    const moving = Math.hypot(snap.vx, snap.vy) > 12;
    model.animate(moving, state.clock.elapsedTime * (moving ? 1.6 : 1), dt);

    // Damage hit flash
    if (snap.lastHitAt > lastHitAtRef.current) {
      lastHitAtRef.current = snap.lastHitAt;
      hitFlashRef.current = 1.0;
    }
    if (hitFlashRef.current > 0) {
      hitFlashRef.current = Math.max(0, hitFlashRef.current - dt * 5);
    }
    model.flash(hitFlashRef.current);

    // 3D Geodesic Shield Dome (active shield)
    if (shieldDomeRef.current) {
      const shieldActive = snap.shield > 0;
      shieldDomeRef.current.visible = shieldActive;
      if (shieldActive) {
        shieldDomeRef.current.rotation.y += dt * 0.9;
      }
    }

    // Update overhead nameplate canvas only when HP/Shield/Name actually changed
    const roundedHp = Math.round(snap.hp);
    const roundedShield = Math.round(snap.shield);
    if (
      lastPlateStateRef.current.hp !== roundedHp ||
      lastPlateStateRef.current.shield !== roundedShield ||
      lastPlateStateRef.current.name !== snap.username
    ) {
      lastPlateStateRef.current = { hp: roundedHp, shield: roundedShield, name: snap.username };
      const img = nameplateTex.image as HTMLCanvasElement;
      const ctx = img.getContext('2d');
      if (ctx) {
        drawNameplateCanvas(
          ctx,
          snap.username,
          snap.hp / Math.max(1, snap.maxHp),
          snap.shield / Math.max(1, snap.maxShield),
          skin.accentColor,
          isLocal
        );
        nameplateTex.needsUpdate = true;
      }
    }
  });

  return (
    <>
    {hands && <primitive object={hands} dispose={null}/>}
    <group ref={rootRef} name={`kestrel-${playerId}`}>
      {/* Grounded Radial Contact Shadow Disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1.05, 18]} />
        <meshBasicMaterial map={contactTex} transparent depthWrite={false} opacity={0.65} />
      </mesh>

      {/* Local player subtle ground ring for crisp tactical identification */}
      {isLocal && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.88, 1.04, 24]} />
          <meshBasicMaterial color="#FF9900" transparent opacity={0.8} />
        </mesh>
      )}

      {isLocal && (
        <mesh ref={radiusRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.065, 0]}>
          <ringGeometry args={[toWorld3DLength(DUEL_RADIUS) - 0.053, toWorld3DLength(DUEL_RADIUS), 96]} />
          <meshBasicMaterial color="#58e5ff" transparent opacity={0.36} depthWrite={false}/>
        </mesh>
      )}
      <group ref={bodyRigRef} scale={1.35}>
        <primitive object={model.root} dispose={null} />
      </group>

      {/* Geodesic 3D Shield Dome */}
      <mesh ref={shieldDomeRef} position={[0, 1.15, 0]} visible={false}>
        <icosahedronGeometry args={[1.38, 1]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#38BDF8"
          emissiveIntensity={0.4}
          transparent
          opacity={0.24}
          wireframe
        />
      </mesh>

      {/* Crisp Overhead Billboard Nameplate & HP Bar */}
      <sprite ref={nameplate} position={[0, 3.25, 0]} scale={[3.45, 0.97, 1]}>
        <spriteMaterial map={nameplateTex} transparent depthTest={false} />
      </sprite>
    </group>
    </>
  );
}
