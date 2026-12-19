import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  CAMERA_PRESETS,
  SKINS,
  type CameraPresetId,
  type CharacterPreset,
} from '../character/characterConfig';
import { evaluateCharacterPose } from '../character/animationMath';
import { createCharacterMaterials } from '../character/materials';
import {
  createCharacterRig,
  type CharacterMeshStats,
} from '../character/createCharacterRig';
import { createDropPad } from '../character/createDropPad';

export interface CharacterViewportHandle {
  exportGlb: () => Promise<void>;
  capturePng: () => void;
  focusCamera: (preset: CameraPresetId) => void;
}

interface CharacterViewportProps {
  preset: CharacterPreset;
  autoRotate: boolean;
  wireframe: boolean;
  playbackSpeed: number;
  onStatsChange: (stats: CharacterMeshStats) => void;
}

const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const CharacterViewport = forwardRef<
  CharacterViewportHandle,
  CharacterViewportProps
>(function CharacterViewport(
  { preset, autoRotate, wireframe, playbackSpeed, onStatsChange },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({
    preset,
    autoRotate,
    wireframe,
    playbackSpeed,
    onStatsChange,
  });
  stateRef.current = {
    preset,
    autoRotate,
    wireframe,
    playbackSpeed,
    onStatsChange,
  };

  const sceneApiRef = useRef<{
    applySkin: (skin: CharacterPreset['skin']) => void;
    applyLoadout: (p: CharacterPreset) => void;
    setWireframe: (enabled: boolean) => void;
    setAutoRotate: (enabled: boolean) => void;
    focusCamera: (id: CameraPresetId) => void;
    exportGlb: () => Promise<void>;
    capturePng: () => void;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      async exportGlb() {
        await sceneApiRef.current?.exportGlb();
      },
      capturePng() {
        sceneApiRef.current?.capturePng();
      },
      focusCamera(id: CameraPresetId) {
        sceneApiRef.current?.focusCamera(id);
      },
    }),
    [],
  );

  // Sync preset/material/loadout updates without recreating the WebGLRenderer
  useEffect(() => {
    sceneApiRef.current?.applySkin(preset.skin);
  }, [preset.skin]);

  useEffect(() => {
    sceneApiRef.current?.applyLoadout(preset);
  }, [preset.helmet, preset.weapon, preset.backpack]);

  useEffect(() => {
    sceneApiRef.current?.setWireframe(wireframe);
  }, [wireframe]);

  useEffect(() => {
    sceneApiRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  // Mount WebGLRenderer & Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('No se pudo inicializar WebGL en este navegador.');
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'character-webgl-canvas');

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('El contexto 3D WebGL se interrumpió.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored,
    );

    const scene = new THREE.Scene();
    const bgHex = 0x0e121a;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.055);

    // Studio IBL environment via RoomEnvironment on all devices
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Camera
    const initCam = CAMERA_PRESETS[stateRef.current.preset.camera];
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(...initCam.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.15;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = !isSoftwareGl && stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.35;
    controls.update();

    let cameraTransitionActive = false;
    _desiredCamPos.set(...initCam.position);
    _desiredTarget.set(...initCam.target);

    const onControlStart = () => {
      cameraTransitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // === 3-POINT WARM/COOL STUDIO LIGHTING RIG ===
    const hemiLight = new THREE.HemisphereLight(0xa8c5f0, 0x1e222b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.05);
    keyLight.position.set(2.8, 4.4, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Cool crisp rim backlight for heroic silhouette separation
    const rimLight = new THREE.DirectionalLight(0x6ab4ff, 1.85);
    rimLight.position.set(-2.6, 2.8, -3.2);
    scene.add(rimLight);

    // Subtle warm bounce fill from opposite low angle
    const fillLight = new THREE.DirectionalLight(0xffd2a6, 0.55);
    fillLight.position.set(-2.4, 1.2, 2.2);
    scene.add(fillLight);

    // Optional studio softbox panel on hardware GPUs
    let softbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softbox = new THREE.RectAreaLight(0xffffff, 1.6, 2.2, 3.0);
      softbox.position.set(2.4, 2.2, 1.4);
      softbox.lookAt(0, 1.1, 0);
      scene.add(softbox);
    }

    // === BUILD DROP PAD & CHARACTER RIG ===
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const initialSkin = SKINS[stateRef.current.preset.skin];
    const materials = createCharacterMaterials(initialSkin, maxAniso);
    const dropPad = createDropPad(initialSkin.accent, maxAniso);
    const rig = createCharacterRig(materials);

    scene.add(dropPad.group);
    scene.add(rig.root);

    rig.setHelmet(stateRef.current.preset.helmet);
    rig.setWeapon(stateRef.current.preset.weapon);
    rig.setBackpack(stateRef.current.preset.backpack);
    materials.setWireframe(stateRef.current.wireframe);

    const initPose = evaluateCharacterPose(
      stateRef.current.preset.animation,
      stateRef.current.preset.weapon,
      0,
    );
    rig.applyPose(initPose, 0.016, true);
    stateRef.current.onStatsChange(rig.getStats());

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneApiRef.current = {
      applySkin(skinId) {
        const pal = SKINS[skinId];
        materials.applyPalette(pal);
        dropPad.setAccentColor(pal.accent);
      },
      applyLoadout(p) {
        rig.setHelmet(p.helmet);
        rig.setWeapon(p.weapon);
        rig.setBackpack(p.backpack);
        stateRef.current.onStatsChange(rig.getStats());
      },
      setWireframe(enabled) {
        materials.setWireframe(enabled);
      },
      setAutoRotate(enabled) {
        controls.autoRotate = !isSoftwareGl && enabled;
      },
      focusCamera(id) {
        const spec = CAMERA_PRESETS[id];
        _desiredCamPos.set(...spec.position);
        _desiredTarget.set(...spec.target);
        cameraTransitionActive = true;
      },
      async exportGlb() {
        const exporter = new GLTFExporter();
        const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
          exporter.parse(
            rig.root,
            (result) => {
              if (result instanceof ArrayBuffer) {
                resolve(result);
              } else {
                const json = JSON.stringify(result);
                resolve(new TextEncoder().encode(json).buffer);
              }
            },
            (err) => reject(err),
            { binary: true },
          );
        });
        const blob = new Blob([buffer], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kestrel-07-${stateRef.current.preset.skin}.glb`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      capturePng() {
        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `kestrel-07-${stateRef.current.preset.skin}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      },
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // === PACED ANIMATION LOOP (GPU rAF / Software WebGL afterDraw) ===
    let disposed = false;
    let frameId = 0;
    let simTime = 0;
    let lastTimestamp = performance.now();

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const speed = prefersReducedMotion ? 0 : stateRef.current.playbackSpeed;
      simTime += rawDt * speed;

      const pose = evaluateCharacterPose(
        stateRef.current.preset.animation,
        stateRef.current.preset.weapon,
        simTime,
      );
      rig.applyPose(pose, rawDt);

      // Keep contact shadow responsive to drop elevation
      const elevation = Math.max(0, rig.root.position.y);
      dropPad.setContactShadowScale(
        1 + elevation * 0.55,
        Math.max(0.18, 0.56 - elevation * 0.72),
      );

      // Smooth damped camera preset transition
      if (cameraTransitionActive) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _desiredCamPos.x,
          lambda,
          rawDt,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _desiredCamPos.y,
          lambda,
          rawDt,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _desiredCamPos.z,
          lambda,
          rawDt,
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _desiredTarget.x,
          lambda,
          rawDt,
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _desiredTarget.y,
          lambda,
          rawDt,
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _desiredTarget.z,
          lambda,
          rawDt,
        );

        if (
          camera.position.distanceTo(_desiredCamPos) < 0.015 &&
          controls.target.distanceTo(_desiredTarget) < 0.015
        ) {
          camera.position.copy(_desiredCamPos);
          controls.target.copy(_desiredTarget);
          cameraTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        onContextLost,
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored,
      );
      rig.dispose();
      dropPad.dispose();
      materials.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      {webglError && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center bg-[#0d1016] p-6 text-center"
        >
          <div className="max-w-sm rounded-xl border border-white/10 bg-[#141923] p-6">
            <h2 className="font-display text-lg font-semibold text-white">
              Vista 3D no disponible
            </h2>
            <p className="mt-2 text-sm text-slate-400">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
});
