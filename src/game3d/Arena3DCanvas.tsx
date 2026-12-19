import { attachLookInput } from './lookInput';
import { DEFAULT_PITCH, horizontalFov, initialHeading, movement, placeAtVisor, rotateLook, setProjection } from './cameraControls';
import { createRivalModels } from './kestrel';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  PLAYER_BASE_SPEED,
  ABILITIES,
} from '../../shared/rules';
import type {
  CombatEffectEvent,
  CoreAbilityId,
  MatchTickPayload,
  PlayerSnapshot,
  StormState,
} from '../../shared/types';
import {
  WORLD_3D_DIVISOR,
  WORLD_3D_HALF_D,
  WORLD_3D_HALF_W,
  aimAngleToYaw3D,
  toWorld3D,
} from '../../shared/world3d';
import {
  emitAbilityUse,
  emitPlayerInput,
} from '../net/socketClient';
import { subscribeMatchTicks, toggleCamera, useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';
import {
  AdaptiveGraphicsEngine,
  buildRenderProfile,
  detectGraphicsCapabilitiesSync,
} from './AdaptiveGraphicsEngine';
import { RapierClientPhysics } from './rapierClientPhysics';
import {
  applyStudioEnvironment,
  createAdaptiveThreeRenderer,
  scheduleAfterSoftwareDraw,
} from './rendererFactory';
import { WorldGeometry3D } from './WorldGeometry3D';
import { ArchitectCharacter3D } from './ArchitectCharacter3D';
import { CombatEffects3D } from './CombatEffects3D';

export interface ArenaBridge {
  setJoystick: (dx: number, dy: number) => void;
  triggerAbility: (id: CoreAbilityId) => void;
  cycleSpectator: () => void;
  getHeading: () => number;
  getHorizontalFov: () => number;
}

interface Arena3DCanvasProps {
  bridgeRef: React.MutableRefObject<ArenaBridge | null>;
}

// Reusable scratch math objects (zero per-frame GC allocations)
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _camToPlayerDir = new THREE.Vector3();
const _playerAnchor = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function setFade(mesh: THREE.Mesh, faded: boolean) {
  const mat = mesh.material as THREE.Material;
  mat.transparent = faded;
  mat.opacity = faded ? 0.25 : 1;
  mat.depthWrite = !faded;
  mat.needsUpdate = true;
}

interface ArenaSceneControllerProps {
  bridgeRef: React.MutableRefObject<ArenaBridge | null>;
  graphicsEngine: AdaptiveGraphicsEngine;
  onShadowsChange: (enabled: boolean) => void;
  onMaxParticlesChange: (cap: number) => void;
}

function ArenaSceneController({
  bridgeRef,
  graphicsEngine,
  onShadowsChange,
  onMaxParticlesChange,
}: ArenaSceneControllerProps) {
  const { gl, scene, camera, invalidate } = useThree();
  const isSoftwareGl = graphicsEngine.capabilities.isSoftwareGl;

  const rivals = useMemo(() => createRivalModels(), []);
  useEffect(() => () => rivals.dispose(), [rivals]);

  // Player ID roster (triggers React render ONLY when players join/leave, never per frame)
  const [playerIds, setPlayerIds] = useState<string[]>([]);
  const playerIdsSetRef = useRef<Set<string>>(new Set());

  // High-frequency mutable game state refs (updated by 20Hz socket bus, read at 60-180Hz in useFrame)
  const playersMapRef = useRef<Map<string, PlayerSnapshot>>(new Map());
  const pendingEffectsRef = useRef<CombatEffectEvent[]>([]);
  const openedChestsRef = useRef(new Set<string>());
  const crystalStatesRef = useRef<Map<string, { availableAt: number }>>(new Map());
  const healStatesRef = useRef<Map<string, { availableAt: number }>>(new Map());
  const stormRef = useRef<StormState | null>(null);
  const serverTimeRef = useRef<number>(Date.now());

  // Local controls & client prediction refs
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const joystickRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const pitch = useRef(DEFAULT_PITCH);
  const view = useRef({ first: false, phase: 0, run: 0 });
  const travel = useRef<number | null>(null);
  const aimAngleRef = useRef<number>(0);
  const aimWorldPosRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const localPredictedPosRef = useRef<{ x: number; z: number; yaw: number } | null>(null);
  // Keep the aerial view until we know where the player actually spawned.
  const localAliveRef = useRef<boolean>(false);
  const spectateIndexRef = useRef<number>(0);
  const lastInputSentAtRef = useRef<number>(0);
  const lastLocalHitAtRef = useRef<number>(0);
  const cameraShakeRef = useRef<number>(0);
  const occludableMeshesRef = useRef<THREE.Mesh[]>([]);
  const fadedMeshesRef = useRef<Set<THREE.Mesh>>(new Set());
  const lastOcclusionCheckRef = useRef<number>(0);
  const rapierRef = useRef<RapierClientPhysics | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  const localPlayerId = useGameStore((s) => s.user?.id || '');
  const settings = useGameStore((s) => s.settings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const initialProfile = useMemo(
    () => buildRenderProfile(settings.graphics, graphicsEngine.capabilities, 1.0, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [shadowsEnabled, setShadowsEnabled] = useState(initialProfile.shadowsEnabled);
  const [maxParticles, setMaxParticles] = useState(initialProfile.maxParticles);

  // Studio PBR RoomEnvironment + horizon fog
  useEffect(() => {
    scene.background = new THREE.Color('#080D19');
    scene.fog = new THREE.FogExp2('#777aaa', 0.0089);
    const cleanupEnv = applyStudioEnvironment(gl, scene);

    // Pre-warm shaders once on hardware GPUs (skipped on software WebGL)
    if (!isSoftwareGl) {
      try {
        gl.compile(scene, camera);
      } catch {
        // Non-fatal
      }
    }

    return () => {
      cleanupEnv();
    };
  }, [gl, scene, camera, isSoftwareGl]);

  // Initialize client-side Rapier3D WASM physics for smooth local wall-sliding prediction
  useEffect(() => {
    const physics = new RapierClientPhysics();
    rapierRef.current = physics;
    void physics.init();
    return () => {
      physics.dispose();
      rapierRef.current = null;
    };
  }, []);

  // Software-WebGL fenceSync frame pacing (and FPS cap pacing when user sets explicit limit)
  useEffect(() => {
    let active = true;
    let cancelPending: (() => void) | null = null;
    let rafId = 0;

    if (isSoftwareGl) {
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
    }

    // Hardware GPU: if user selects an explicit FPS cap (30/60/120/144/180), pace cleanly
    const fpsLimit = settings.graphics.fpsLimit;
    if (fpsLimit > 0) {
      const minIntervalMs = 1000 / fpsLimit;
      let lastFrameAt = 0;
      const tick = (now: number) => {
        if (!active) return;
        if (now - lastFrameAt >= minIntervalMs - 1) {
          lastFrameAt = now;
          invalidate();
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => {
        active = false;
        cancelAnimationFrame(rafId);
      };
    }

    return () => {
      active = false;
    };
  }, [gl, invalidate, isSoftwareGl, settings.graphics.fpsLimit]);

  // Apply immediate user GraphicsSettings changes cleanly
  useEffect(() => {
    graphicsEngine.resetDrs();
    const profile = buildRenderProfile(settings.graphics, graphicsEngine.capabilities, 1.0, 0);
    gl.setPixelRatio(profile.pixelRatio);
    if (gl.shadowMap) {
      gl.shadowMap.enabled = profile.shadowsEnabled;
    }
    setShadowsEnabled(profile.shadowsEnabled);
    setMaxParticles(profile.maxParticles);
    onShadowsChange(profile.shadowsEnabled);
    onMaxParticlesChange(profile.maxParticles);
  }, [
    gl,
    graphicsEngine,
    settings.graphics,
    onShadowsChange,
    onMaxParticlesChange,
  ]);

  // Subscribe to 20Hz authoritative Socket.IO ticks without React re-renders
  useEffect(() => {
    const handleTick = (tick: MatchTickPayload, localPlayer: PlayerSnapshot | null) => {
      serverTimeRef.current = tick.serverTime;
      stormRef.current = tick.storm;

      // Track players map + roster additions/removals
      const nextMap = playersMapRef.current;
      const incomingIds = new Set<string>();
      let rosterChanged = false;
      for (const p of tick.players) {
        incomingIds.add(p.id);
        nextMap.set(p.id, p);
        if (!playerIdsSetRef.current.has(p.id)) {
          playerIdsSetRef.current.add(p.id);
          rosterChanged = true;
        }
      }
      for (const existingId of Array.from(playerIdsSetRef.current)) {
        if (!incomingIds.has(existingId)) {
          playerIdsSetRef.current.delete(existingId);
          nextMap.delete(existingId);
          rosterChanged = true;
        }
      }
      if (rosterChanged) {
        setPlayerIds(Array.from(playerIdsSetRef.current));
      }

      // Initialize local predicted position on first tick
      if (localPlayer) {
        localAliveRef.current = localPlayer.alive;
        if (!localPredictedPosRef.current) {
          const p3 = toWorld3D(localPlayer.x, localPlayer.y);
          aimAngleRef.current = initialHeading(localPlayer);
          localPredictedPosRef.current = {
            x: p3.x,
            z: p3.z,
            yaw: aimAngleToYaw3D(aimAngleRef.current),
          };
        }
        if (localPlayer.lastHitAt > lastLocalHitAtRef.current) {
          lastLocalHitAtRef.current = localPlayer.lastHitAt;
          cameraShakeRef.current = Math.min(1, cameraShakeRef.current + 0.55);
          soundEngine.play('hit');
        }
      }

      openedChestsRef.current = new Set([...tick.openedChests, ...tick.reservedChests]);
      for (const c of tick.crystals) {
        crystalStatesRef.current.set(c.id, { availableAt: c.availableAt });
      }
      for (const h of tick.healStations) {
        healStatesRef.current.set(h.id, { availableAt: h.availableAt });
      }

      // Enqueue combat effects + play sound cues
      if (tick.effects.length > 0) {
        pendingEffectsRef.current.push(...tick.effects);
        for (const ev of tick.effects) {
          if (ev.type === 'crystal') soundEngine.play('crystal');
          else if (ev.type === 'heal') soundEngine.play('heal');
          else if (ev.type === 'portal') soundEngine.play('portal');
        }
      }

    };

    const unsub = subscribeMatchTicks(handleTick);
    return unsub;
  }, []);

  // Helper to fire an ability cleanly
  const triggerAbility = (id: CoreAbilityId) => {
    const store = useGameStore.getState();
    if (store.activeQuestion || store.pauseOpen || store.settingsOpen || !localAliveRef.current) return;
    const hud = store.hud;
    if (hud.cooldowns[id] > hud.serverTime || hud.energy < ABILITIES[id].energyCost ||
        (id === 'shield_protection' && hud.shield >= hud.maxShield)) return;
    const direction = id === 'cloudfront_dash' && travel.current !== null ? travel.current : aimAngleRef.current;
    emitAbilityUse(id, direction);
    soundEngine.play(id === 'shield_protection' ? 'shield' : 'dash');
  };

  const cycleSpectator = () => {
    spectateIndexRef.current += 1;
    const aliveList = Array.from(playersMapRef.current.values()).filter((p) => p.alive);
    if (aliveList.length > 0) {
      const target = aliveList[spectateIndexRef.current % aliveList.length];
      useGameStore.getState().updateHud({ spectatingName: target.username });
    }
  };

  // Expose ArenaBridge for GameHud buttons & touch controls
  useEffect(() => {
    bridgeRef.current = {
      setJoystick: (dx, dy) => {
        joystickRef.current = { dx, dy };
      },
      triggerAbility,
      cycleSpectator,
      getHeading: () => aimAngleRef.current,
      getHorizontalFov: () => horizontalFov(camera as THREE.PerspectiveCamera),
    };
    return () => {
      bridgeRef.current = null;
    };
  });

  // Global keyboard & mouse input listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const store = useGameStore.getState();
      if (store.settingsOpen) return;
      if (e.code === 'Escape' && document.pointerLockElement === gl.domElement) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (store.activeQuestion) return;
        e.preventDefault();
        store.setPauseOpen(!store.pauseOpen);
        return;
      }

      if (store.activeQuestion || store.pauseOpen || store.settingsOpen) return;

      if (e.code === 'KeyV' && !e.repeat && localAliveRef.current) {
        toggleCamera();
        return;
      }
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
        pressedKeysRef.current.add(e.code);
      } else if (e.code === 'Digit2' || e.code === 'KeyQ') {
        triggerAbility('shield_protection');
      } else if (e.code === 'Digit4' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        triggerAbility('cloudfront_dash');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.code);
    };

    const detachLook = attachLookInput(gl.domElement, aimAngleRef, pitch, () => {
      pressedKeysRef.current.clear();
      joystickRef.current = { dx: 0, dy: 0 };
      travel.current = null;
    });

    const onPointerMove = (e: PointerEvent) => {
      const s = useGameStore.getState();
      if (s.settings.cameraMode === 'first' || s.activeQuestion || s.pauseOpen || s.settingsOpen ||
          e.pointerType === 'touch' || e.target !== gl.domElement) return;
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
        aimWorldPosRef.current.x = _hitPoint.x;
        aimWorldPosRef.current.z = _hitPoint.z;
        const pred = localPredictedPosRef.current;
        if (pred) {
          aimAngleRef.current = Math.atan2(_hitPoint.z - pred.z, _hitPoint.x - pred.x);
          pred.yaw = aimAngleToYaw3D(aimAngleRef.current);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      detachLook();
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [gl, camera]);

  // Main per-frame 3D loop: client prediction, camera damping, occlusion fade, adaptive DRS & telemetry
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.08);
    const nowMs = performance.now();
    const store = useGameStore.getState();

    const pred = localPredictedPosRef.current;
    const first = store.settings.cameraMode === 'first' && localAliveRef.current;
    const changed = first !== view.current.first;
    view.current.first = first;
    const enabled = !store.activeQuestion && !store.pauseOpen && !store.settingsOpen && localAliveRef.current;
    const keys = pressedKeysRef.current;
    let dx = 0, dy = 0;
    if (enabled) {
      dx = joystickRef.current.dx + Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      dy = joystickRef.current.dy + Number(keys.has('KeyS') || keys.has('ArrowDown')) -
        Number(keys.has('KeyW') || keys.has('ArrowUp'));
      const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
      if (first && turn) {
        const look = rotateLook(aimAngleRef.current, pitch.current, turn, 0, dt * 2.35);
        aimAngleRef.current = look.heading;
      } else if (!first) dx += turn;
    }
    const { nx, ny } = movement(dx, dy, aimAngleRef.current, first);
    travel.current = nx || ny ? Math.atan2(ny, nx) : null;
    const local = playersMapRef.current.get(localPlayerId);
    let focusX = 0, focusZ = 0, distance = 0;
    if (pred && local?.alive) {
      const server = toWorld3D(local.x, local.y);
      const error = Math.hypot(server.x - pred.x, server.z - pred.z);
      if (error > 3.2) {
        // A portal or dash must never sweep the visor through intervening buildings.
        pred.x = server.x;
        pred.z = server.z;
      } else {
        const k = 1 - Math.exp(-7.5 * dt);
        pred.x += (server.x - pred.x) * k;
        pred.z += (server.z - pred.z) * k;
      }
      if (travel.current !== null && !local.dueling) {
        const step = PLAYER_BASE_SPEED / WORLD_3D_DIVISOR * dt;
        const next = rapierRef.current?.computePredictedStep(pred.x, pred.z, nx * step, ny * step);
        if (next) {
          distance = Math.hypot(next.x - pred.x, next.z - pred.z);
          pred.x = next.x;
          pred.z = next.z;
        }
        if (!first) aimAngleRef.current = travel.current;
      }
      pred.yaw = aimAngleToYaw3D(aimAngleRef.current);
      focusX = pred.x;
      focusZ = pred.z;
    } else {
      const alive = Array.from(playersMapRef.current.values()).filter(p => p.alive);
      if (alive.length) {
        const target = alive[spectateIndexRef.current % alive.length];
        const pos = toWorld3D(target.x, target.y);
        focusX = pos.x;
        focusZ = pos.z;
      }
    }
    if (localAliveRef.current && nowMs - lastInputSentAtRef.current >= 45) {
      lastInputSentAtRef.current = nowMs;
      emitPlayerInput(nx, ny, aimAngleRef.current);
    }

    const clampedX = THREE.MathUtils.clamp(focusX, -WORLD_3D_HALF_W + 4, WORLD_3D_HALF_W - 4);
    const clampedZ = THREE.MathUtils.clamp(focusZ, -WORLD_3D_HALF_D + 4, WORLD_3D_HALF_D - 4);
    const lens = camera as THREE.PerspectiveCamera;
    setProjection(lens, first, store.settings.fieldOfView);
    cameraShakeRef.current = Math.max(0, cameraShakeRef.current - dt * 2.8);
    const shake = store.settings.cameraMotion ? cameraShakeRef.current ** 2 : 0;
    if (first) {
      const stride = view.current;
      const lastStep = Math.floor(stride.phase / Math.PI);
      stride.phase += distance * Math.PI / 2.65;
      stride.run = THREE.MathUtils.damp(stride.run, Math.min(1, distance / (dt * 10 + 0.001)), 10, dt);
      if (lastStep !== Math.floor(stride.phase / Math.PI)) soundEngine.play('step');
      const bob = store.settings.cameraMotion ? 0.027 * stride.run * Math.sin(stride.phase * 2) : 0;
      placeAtVisor(lens, focusX, focusZ, aimAngleRef.current, pitch.current, bob + shake * Math.sin(nowMs * 0.08) * 0.12);
    } else {
      const zoom = THREE.MathUtils.clamp(store.settings.cameraZoom, 0.75, 1.3);
      _desiredCamPos.set(clampedX + Math.sin(nowMs * 0.09) * shake * 0.45, 20.5 / zoom,
        clampedZ + 18.2 / zoom + Math.cos(nowMs * 0.11) * shake * 0.45);
      camera.position.lerp(_desiredCamPos, changed ? 1 : 1 - Math.exp(-8.5 * dt));
      _lookTarget.set(clampedX, 0.7, clampedZ);
      camera.lookAt(_lookTarget);
    }

    // Move key directional light shadow frustum with the camera focus for crisp shadows near player
    if (dirLightRef.current && shadowsEnabled) {
      dirLightRef.current.position.set(clampedX + 24, 38, clampedZ + 18);
      dirLightRef.current.target.position.set(clampedX, 0, clampedZ);
      dirLightRef.current.target.updateMatrixWorld();
    }

    // 3. Structure Occlusion Transparency Check (throttled to ~10Hz)
    if (first && fadedMeshesRef.current.size) {
      for (const mesh of fadedMeshesRef.current) setFade(mesh, false);
      fadedMeshesRef.current.clear();
    }
    if (!first && nowMs - lastOcclusionCheckRef.current >= 100 && occludableMeshesRef.current.length > 0) {
      lastOcclusionCheckRef.current = nowMs;
      _playerAnchor.set(clampedX, 1.2, clampedZ);
      _camToPlayerDir.subVectors(_playerAnchor, camera.position);
      const dist = _camToPlayerDir.length();
      _camToPlayerDir.normalize();
      _raycaster.set(camera.position, _camToPlayerDir);
      _raycaster.far = Math.max(1, dist - 1.2);
      const hits = _raycaster.intersectObjects(occludableMeshesRef.current, false);
      const hitSet = new Set<THREE.Mesh>();
      for (const h of hits) {
        if (h.object instanceof THREE.Mesh) hitSet.add(h.object);
      }

      // Restore previously faded meshes not currently blocking view
      for (const mesh of fadedMeshesRef.current) {
        if (!hitSet.has(mesh)) {
          setFade(mesh, false);
          fadedMeshesRef.current.delete(mesh);
        }
      }
      // Fade meshes currently occluding the player
      for (const mesh of hitSet) {
        if (!fadedMeshesRef.current.has(mesh)) setFade(mesh, true);
        fadedMeshesRef.current.add(mesh);
      }
    }

    // 4. AdaptiveGraphicsEngine: Dynamic Resolution Scaling + Throttled Real Telemetry
    const { drsChanged, profile } = graphicsEngine.recordFrame(
      dt,
      nowMs,
      settingsRef.current.graphics
    );
    if (drsChanged) {
      gl.setPixelRatio(profile.pixelRatio);
      setShadowsEnabled(profile.shadowsEnabled);
      setMaxParticles(profile.maxParticles);
      onShadowsChange(profile.shadowsEnabled);
      onMaxParticlesChange(profile.maxParticles);
    }

    if (graphicsEngine.shouldPublishTelemetry(nowMs)) {
      let visiblePlayers = 0;
      for (const p of playersMapRef.current.values()) {
        if (p.alive) visiblePlayers += 1;
      }
      const telemetry = graphicsEngine.getTelemetry({
        drawCalls: gl.info?.render?.calls ?? 0,
        triangles: gl.info?.render?.triangles ?? 0,
        visiblePlayers,
        latencyMs: store.hud.latencyMs,
        profile,
      });
      store.setPerfTelemetry(telemetry);
    }
  }, -1);

  return (
    <>
      {/* Balanced Warm Key / Cool Fill 3-Point Studio Lighting Rig */}
      <hemisphereLight args={['#c7ddff', '#8977a9', 1.52]} />
      <directionalLight
        ref={dirLightRef}
        position={[24, 38, 18]}
        intensity={2.12}
        color="#ffe2c4"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={initialProfile.shadowMapSize}
        shadow-mapSize-height={initialProfile.shadowMapSize}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={5}
        shadow-camera-far={95}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      {/* Cool electric rim backlight for crisp silhouette separation */}
      <directionalLight position={[-30, 18, -26]} intensity={0.78} color="#7da9ff" />
      {/* Subtle central Cloud Nexus reactor glow */}
      <pointLight position={[0, 5.5, 0]} intensity={38} distance={26} decay={2} color="#38BDF8" />

      {/* 3D Sector Zero Arena, Reactor, Buildings, 28 Chests, Heals, Portals & Instanced Props */}
      <WorldGeometry3D
        shadowsEnabled={shadowsEnabled}
        view={view}
        openedChestsRef={openedChestsRef}
        crystalStatesRef={crystalStatesRef}
        healStatesRef={healStatesRef}
        serverTimeRef={serverTimeRef}
        occludableMeshesRef={occludableMeshesRef}
      />

      {/* Kestrel 07 */}
      {playerIds.map((pid) => (
        <ArchitectCharacter3D
          key={pid}
          rivals={rivals}
          view={view}
          playerId={pid}
          isLocal={pid === localPlayerId}
          shadowsEnabled={shadowsEnabled}
          playersMapRef={playersMapRef}
          localPredictedPosRef={localPredictedPosRef}
        />
      ))}

      {/* Pooled Particles, Aim Reticle & 3D Digital Storm Barrier */}
      <CombatEffects3D
        pendingEffectsRef={pendingEffectsRef}
        stormRef={stormRef}
        aimWorldPosRef={aimWorldPosRef}
        localAliveRef={localAliveRef}
        view={view}
        maxParticles={maxParticles}
      />
    </>
  );
}

export function Arena3DCanvas({ bridgeRef }: Arena3DCanvasProps) {
  const settings = useGameStore((s) => s.settings);
  const graphicsEngine = useMemo(() => new AdaptiveGraphicsEngine(), []);
  const caps = useMemo(() => detectGraphicsCapabilitiesSync(), []);
  const [, setShadowsActive] = useState(!caps.isSoftwareGl && settings.graphics.shadows);
  const [, setParticlesCap] = useState(120);
  const [contextLost, setContextLost] = useState(false);

  // Use 'demand' frameloop on software WebGL (driven via fenceSync) or explicit FPS cap; 'always' on unlimited GPU
  const frameloop: 'always' | 'demand' =
    caps.isSoftwareGl || settings.graphics.fpsLimit > 0 ? 'demand' : 'always';

  // Engine key so switching WebGPU <-> WebGL 2 in Settings cleanly recreates the renderer
  const engineKey = `${settings.graphics.engine}-${settings.graphics.antialias ? 'aa1' : 'aa0'}`;

  return (
    <div
      data-testid="arena-3d-canvas"
      className="fixed inset-0 z-0 w-full h-full bg-[#080D19]"
    >
      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080D19]/92 text-slate-200 text-sm">
          Restaurando contexto gráfico 3D...
        </div>
      )}

      <Canvas
        key={engineKey}
        frameloop={frameloop}
        camera={{ fov: 38, near: 0.5, far: 260, position: [0, 22, 20] }}
        dpr={caps.isSoftwareGl ? 1 : [0.75, 2]}
        gl={async (defaultProps) => {
          const canvas = defaultProps.canvas as HTMLCanvasElement;
          const profile = buildRenderProfile(settings.graphics, caps, 1.0, 0);
          const renderer = await createAdaptiveThreeRenderer({
            canvas,
            enginePref: settings.graphics.engine,
            antialias: profile.antialias,
            shadowsEnabled: profile.shadowsEnabled,
            pixelRatio: profile.pixelRatio,
            onApiResolved: (api) => {
              graphicsEngine.setActiveApi(api);
            },
          });

          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          canvas.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });

          return renderer;
        }}
      >
        <ArenaSceneController
          bridgeRef={bridgeRef}
          graphicsEngine={graphicsEngine}
          onShadowsChange={setShadowsActive}
          onMaxParticlesChange={setParticlesCap}
        />
      </Canvas>
    </div>
  );
}
