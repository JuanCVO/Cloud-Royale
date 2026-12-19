/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, Download } from 'lucide-react';
import {
  DEFAULT_PRESET,
  SKINS,
  STORAGE_KEY,
  parsePreset,
  type CameraPresetId,
  type CharacterPreset,
} from './character/characterConfig';
import type { CharacterMeshStats } from './character/createCharacterRig';
import {
  CharacterViewport,
  type CharacterViewportHandle,
} from './components/CharacterViewport';
import { ControlDock } from './components/ControlDock';

function loadInitialPreset(): CharacterPreset {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRESET };
    return parsePreset(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PRESET };
  }
}

export default function App() {
  const viewportRef = useRef<CharacterViewportHandle | null>(null);
  const [preset, setPreset] = useState<CharacterPreset>(loadInitialPreset);
  const [collapsed, setCollapsed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [stats, setStats] = useState<CharacterMeshStats>({
    triangles: 0,
    vertices: 0,
    meshes: 0,
  });
  const [exportStatus, setExportStatus] = useState<'idle' | 'working' | 'done'>(
    'idle',
  );

  // Persist user loadout changes to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preset));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [preset]);

  // Keyboard shortcut H to toggle Cinema / Zen mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectCamera = useCallback((cam: CameraPresetId) => {
    setPreset((prev) => ({ ...prev, camera: cam }));
    viewportRef.current?.focusCamera(cam);
  }, []);

  const handleReset = useCallback(() => {
    setPreset({ ...DEFAULT_PRESET });
    setAutoRotate(false);
    setWireframe(false);
    setPlaybackSpeed(1);
    viewportRef.current?.focusCamera(DEFAULT_PRESET.camera);
  }, []);

  const handleExportGlb = useCallback(async () => {
    if (exportStatus === 'working') return;
    setExportStatus('working');
    try {
      await viewportRef.current?.exportGlb();
      setExportStatus('done');
      window.setTimeout(() => setExportStatus('idle'), 2200);
    } catch {
      setExportStatus('idle');
    }
  }, [exportStatus]);

  const handleCapturePng = useCallback(() => {
    viewportRef.current?.capturePng();
  }, []);

  const activeSkin = SKINS[preset.skin];

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#0e121a] text-slate-100"
      data-skin={preset.skin}
      data-helmet={preset.helmet}
      data-weapon={preset.weapon}
      data-backpack={preset.backpack}
      data-animation={preset.animation}
      data-camera={preset.camera}
    >
      {/* Full-viewport 3D WebGL stage */}
      <CharacterViewport
        ref={viewportRef}
        preset={preset}
        autoRotate={autoRotate}
        wireframe={wireframe}
        playbackSpeed={playbackSpeed}
        onStatsChange={setStats}
      />

      {/* Minimal Top Bar Overlay (zero pills, zero viewport occlusion) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-4 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="pointer-events-auto min-w-0">
          <h1
            className="text-xl font-bold tracking-tight text-white sm:text-2xl whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Kestrel-07
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="text-slate-200">{activeSkin.name}</span>
            <span aria-hidden="true">·</span>
            <span>Battle Royale 3D</span>
            {stats.triangles > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className="tabular-nums text-slate-400"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {stats.triangles.toLocaleString('es-ES')} tris
                </span>
              </>
            )}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCapturePng}
            aria-label="Guardar captura PNG"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#121722]/95 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-[#1a2130] hover:text-white whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Captura</span>
          </button>

          <button
            type="button"
            onClick={handleExportGlb}
            disabled={exportStatus === 'working'}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {exportStatus === 'done' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exportado</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {exportStatus === 'working'
                    ? 'Exportando...'
                    : 'Exportar GLB'}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Unified Collapsible Bottom Dock */}
      <ControlDock
        preset={preset}
        collapsed={collapsed}
        autoRotate={autoRotate}
        wireframe={wireframe}
        playbackSpeed={playbackSpeed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onChangeSkin={(skin) => setPreset((prev) => ({ ...prev, skin }))}
        onChangeHelmet={(helmet) => setPreset((prev) => ({ ...prev, helmet }))}
        onChangeWeapon={(weapon) => setPreset((prev) => ({ ...prev, weapon }))}
        onChangeBackpack={(backpack) =>
          setPreset((prev) => ({ ...prev, backpack }))
        }
        onChangeAnimation={(animation) =>
          setPreset((prev) => ({ ...prev, animation }))
        }
        onSelectCamera={handleSelectCamera}
        onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
        onToggleWireframe={() => setWireframe((prev) => !prev)}
        onTogglePause={() => setPlaybackSpeed((prev) => (prev === 0 ? 1 : 0))}
        onReset={handleReset}
      />
    </main>
  );
}
