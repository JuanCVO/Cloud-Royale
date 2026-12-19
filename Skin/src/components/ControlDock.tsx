import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Grid2x2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  ANIMATION_OPTIONS,
  BACKPACK_OPTIONS,
  CAMERA_PRESET_LIST,
  HELMET_OPTIONS,
  SKIN_LIST,
  WEAPON_OPTIONS,
  type AnimationId,
  type BackpackId,
  type CameraPresetId,
  type CharacterPreset,
  type HelmetId,
  type SkinId,
  type WeaponId,
} from '../character/characterConfig';

type DockTab = 'style' | 'gear' | 'animation' | 'camera';

interface ControlDockProps {
  preset: CharacterPreset;
  collapsed: boolean;
  autoRotate: boolean;
  wireframe: boolean;
  playbackSpeed: number;
  onToggleCollapse: () => void;
  onChangeSkin: (skin: SkinId) => void;
  onChangeHelmet: (helmet: HelmetId) => void;
  onChangeWeapon: (weapon: WeaponId) => void;
  onChangeBackpack: (backpack: BackpackId) => void;
  onChangeAnimation: (animation: AnimationId) => void;
  onSelectCamera: (camera: CameraPresetId) => void;
  onToggleAutoRotate: () => void;
  onToggleWireframe: () => void;
  onTogglePause: () => void;
  onReset: () => void;
}

const TABS: Array<{ id: DockTab; label: string }> = [
  { id: 'style', label: 'Aspecto' },
  { id: 'gear', label: 'Equipo' },
  { id: 'animation', label: 'Animación' },
  { id: 'camera', label: 'Cámara' },
];

export function ControlDock({
  preset,
  collapsed,
  autoRotate,
  wireframe,
  playbackSpeed,
  onToggleCollapse,
  onChangeSkin,
  onChangeHelmet,
  onChangeWeapon,
  onChangeBackpack,
  onChangeAnimation,
  onSelectCamera,
  onToggleAutoRotate,
  onToggleWireframe,
  onTogglePause,
  onReset,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('style');

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-3 sm:pb-4"
      data-testid="control-dock-wrapper"
      data-collapsed={collapsed ? 'true' : 'false'}
    >
      <div
        className={`pointer-events-auto flex w-full max-w-[900px] flex-col items-center transition-transform duration-300 ease-out ${
          collapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand handle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="mb-1.5 inline-flex h-9 items-center gap-1.5 rounded-t-lg rounded-b-md border border-white/12 bg-[#121722]/95 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1a2130] hover:text-white whitespace-nowrap shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Mostrar controles</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Ocultar controles</span>
            </>
          )}
        </button>

        {/* Main unified dock container (no backdrop-blur over WebGL) */}
        <section
          aria-label="Controles del personaje 3D"
          aria-hidden={collapsed}
          className={`w-full rounded-xl border border-white/12 bg-[#10141e]/95 shadow-2xl transition-opacity duration-200 ${
            collapsed ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          {/* Tab header bar */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-2.5 py-2 sm:px-4">
            <div
              role="tablist"
              aria-label="Categorías de personalización"
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-3.5 ${
                      isActive
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/6 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onReset}
              aria-label="Restablecer configuración por defecto"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/6 hover:text-white whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Restablecer</span>
            </button>
          </div>

          {/* Active tab content strip */}
          <div className="px-3 py-3 sm:px-4">
            {activeTab === 'style' && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 sm:overflow-visible">
                {SKIN_LIST.map((skin) => {
                  const selected = preset.skin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangeSkin(skin.id)}
                      className={`flex min-h-[44px] min-w-[190px] items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors shrink-0 sm:min-w-0 ${
                        selected
                          ? 'border-amber-400 bg-[#1b2231] text-white'
                          : 'border-white/10 bg-[#151a26] text-slate-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <span
                        className="relative flex h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/20"
                        aria-hidden="true"
                      >
                        <span
                          className="h-full w-1/2"
                          style={{ backgroundColor: skin.swatchPrimary }}
                        />
                        <span
                          className="h-full w-1/2"
                          style={{ backgroundColor: skin.swatchAccent }}
                        />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-xs font-semibold leading-tight">
                          {skin.name}
                        </span>
                        <span className="truncate text-[11px] leading-tight text-slate-400">
                          {skin.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'gear' && (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    Cabeza
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#161c28] p-1">
                    {HELMET_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={preset.helmet === opt.id}
                        onClick={() => onChangeHelmet(opt.id)}
                        className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          preset.helmet === opt.id
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    Arma
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#161c28] p-1">
                    {WEAPON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={preset.weapon === opt.id}
                        onClick={() => onChangeWeapon(opt.id)}
                        className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          preset.weapon === opt.id
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    Mochila
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#161c28] p-1">
                    {BACKPACK_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={preset.backpack === opt.id}
                        onClick={() => onChangeBackpack(opt.id)}
                        className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          preset.backpack === opt.id
                            ? 'bg-slate-100 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'animation' && (
              <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1.5">
                  {ANIMATION_OPTIONS.map((anim) => {
                    const selected = preset.animation === anim.id;
                    return (
                      <button
                        key={anim.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChangeAnimation(anim.id)}
                        className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                            : 'border-white/10 bg-[#151a26] text-slate-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {anim.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-pressed={playbackSpeed === 0}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/12 bg-[#161c28] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1e2636] hover:text-white whitespace-nowrap shrink-0"
                >
                  {playbackSpeed === 0 ? (
                    <>
                      <Play className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Reanudar</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                      <span>Pausar pose</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {activeTab === 'camera' && (
              <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1.5">
                  {CAMERA_PRESET_LIST.map((cam) => {
                    const selected = preset.camera === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSelectCamera(cam.id)}
                        className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                            : 'border-white/10 bg-[#151a26] text-slate-300 hover:border-white/20 hover:text-white'
                        }`}
                      >
                        {cam.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleAutoRotate}
                    aria-pressed={autoRotate}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      autoRotate
                        ? 'border-amber-400/70 bg-amber-500/15 text-amber-300'
                        : 'border-white/10 bg-[#161c28] text-slate-300 hover:text-white'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Girar 360°</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleWireframe}
                    aria-pressed={wireframe}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      wireframe
                        ? 'border-amber-400/70 bg-amber-500/15 text-amber-300'
                        : 'border-white/10 bg-[#161c28] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Malla</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
