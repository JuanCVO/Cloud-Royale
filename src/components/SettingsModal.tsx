import { useMemo, useState } from 'react';
import { Monitor, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import type {
  FpsLimitOption,
  GraphicsEnginePreference,
  GraphicsQuality,
} from '../../shared/types';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../game/audio/soundEngine';
import { detectGraphicsCapabilitiesSync } from '../game3d/AdaptiveGraphicsEngine';

const FPS_OPTIONS: Array<{ value: FpsLimitOption; label: string }> = [
  { value: 30, label: '30' },
  { value: 60, label: '60' },
  { value: 120, label: '120' },
  { value: 144, label: '144' },
  { value: 180, label: '180' },
  { value: 0, label: 'Ilimitado' },
];

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string }> = [
  { value: 'auto', label: 'Automática' },
  { value: 'low', label: 'Baja' },
  { value: 'medium', label: 'Media' },
  { value: 'high', label: 'Alta' },
  { value: 'ultra', label: 'Ultra' },
];

const ENGINE_OPTIONS: Array<{ value: GraphicsEnginePreference; label: string }> = [
  { value: 'auto', label: 'Automático' },
  { value: 'webgpu', label: 'WebGPU' },
  { value: 'webgl2', label: 'WebGL 2' },
];

export function SettingsModal() {
  const open = useGameStore((s) => s.settingsOpen);
  const setOpen = useGameStore((s) => s.setSettingsOpen);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const updateGraphics = useGameStore((s) => s.updateGraphicsPreferences);
  const perf = useGameStore((s) => s.perfTelemetry);

  const [tab, setTab] = useState<'graphics' | 'audio'>('graphics');
  const caps = useMemo(() => detectGraphicsCapabilitiesSync(), []);

  if (!open) return null;

  const g = settings.graphics;

  const setVolume = (volume: number) => {
    updateSettings({ volume, muted: volume === 0 });
    soundEngine.setVolume(volume);
    soundEngine.setMuted(volume === 0);
  };

  const toggleMute = () => {
    const next = !settings.muted;
    updateSettings({ muted: next });
    soundEngine.setMuted(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Configuración del videojuego"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04070F]/82 pointer-events-auto"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Configuración</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar configuración"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs: Gráficos / Audio y Cámara */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-slate-800/80 pb-3 shrink-0">
          <button
            type="button"
            onClick={() => setTab('graphics')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'graphics'
                ? 'bg-[#FF9900] text-[#080D19]'
                : 'bg-[#080D19] text-[#CBD5E1] hover:text-white border border-slate-800'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Gráficos</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('audio')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'audio'
                ? 'bg-[#FF9900] text-[#080D19]'
                : 'bg-[#080D19] text-[#CBD5E1] hover:text-white border border-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Audio y Cámara</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {tab === 'graphics' ? (
            <>
              {/* Graphics Engine (Auto / WebGPU / WebGL 2) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-[#F8FAFC]">Motor gráfico</span>
                  <span className="text-[11px] font-mono-tech text-[#38BDF8]">
                    Activo: {perf?.activeApi || (caps.isSoftwareGl ? 'WebGL 2' : 'WebGL 2 / Auto')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ENGINE_OPTIONS.map((opt) => {
                    const active = g.engine === opt.value;
                    const disabled = opt.value === 'webgpu' && !caps.webGpuAvailable;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => updateGraphics({ engine: opt.value })}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-[#FF9900]/20 border-[#FF9900] text-[#F8FAFC]'
                            : 'bg-[#080D19] border-slate-700 text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  {caps.webGpuAvailable
                    ? 'WebGPU detectado en este navegador con alternativa automática a WebGL 2.'
                    : 'Este navegador utiliza WebGL 2 (WebGPU no está disponible en este entorno).'}
                </p>
              </div>

              {/* Graphics Quality Preset */}
              <div>
                <span className="block text-sm font-medium text-[#F8FAFC] mb-2">
                  Calidad gráfica
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {QUALITY_OPTIONS.map((opt) => {
                    const active = g.quality === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateGraphics({ quality: opt.value })}
                        className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#F8FAFC]'
                            : 'bg-[#080D19] border-slate-700 text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Internal Resolution Scale */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="res-scale-slider" className="text-sm font-medium text-[#F8FAFC]">
                    Resolución interna
                  </label>
                  <span className="text-xs font-mono-tech text-[#FF9900]">
                    {Math.round(g.resolutionScale * 100)}%
                  </span>
                </div>
                <input
                  id="res-scale-slider"
                  type="range"
                  min={0.55}
                  max={1.0}
                  step={0.05}
                  value={g.resolutionScale}
                  onChange={(e) => updateGraphics({ resolutionScale: Number(e.target.value) })}
                  className="w-full accent-[#FF9900] cursor-pointer"
                />
              </div>

              {/* FPS Limit */}
              <div>
                <span className="block text-sm font-medium text-[#F8FAFC] mb-2">
                  Límite de FPS
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {FPS_OPTIONS.map((opt) => {
                    const active = g.fpsLimit === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateGraphics({ fpsLimit: opt.value })}
                        className={`py-1.5 px-1.5 rounded-lg text-[11px] font-mono-tech font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#F8FAFC]'
                            : 'bg-[#080D19] border-slate-700 text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feature Toggles Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { key: 'shadows', label: 'Sombras' },
                    { key: 'particles', label: 'Partículas' },
                    { key: 'antialias', label: 'Antialiasing' },
                    { key: 'postProcessing', label: 'Postprocesado' },
                    { key: 'showFpsCounter', label: 'Mostrar contador FPS' },
                    { key: 'showPerfStats', label: 'Estadísticas de rendimiento' },
                  ] as const
                ).map((item) => {
                  const enabled = g[item.key];
                  return (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#080D19] border border-slate-800 text-xs text-[#CBD5E1] cursor-pointer hover:border-slate-600"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => updateGraphics({ [item.key]: e.target.checked })}
                        className="w-4 h-4 accent-[#FF9900] cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-400">
                Las preferencias gráficas se guardan localmente en este dispositivo.
              </p>
            </>
          ) : (
            <>
              {/* Audio Volume */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="audio-volume-slider" className="text-sm font-medium text-[#F8FAFC]">
                    Volumen de Efectos
                  </label>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={settings.muted ? 'Activar sonido' : 'Silenciar sonido'}
                    className="inline-flex items-center gap-1.5 text-xs font-mono-tech text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{settings.muted ? 'Silenciado' : `${Math.round(settings.volume * 100)}%`}</span>
                  </button>
                </div>
                <input
                  id="audio-volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-full accent-[#38BDF8] cursor-pointer"
                />
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Cámara · V</legend>
                <div className="flex gap-2">
                  {(['first', 'tactical'] as const).map(mode => (
                    <button key={mode} aria-pressed={settings.cameraMode === mode} type="button"
                      className="flex-1 rounded-lg border border-slate-600 p-2 text-sm aria-pressed:border-cyan-300 aria-pressed:bg-cyan-950"
                      onClick={() => updateSettings({ cameraMode: mode })}>
                      {mode === 'first' ? 'Primera persona' : 'Vista aérea'}
                    </button>
                  ))}
                </div>
              </fieldset>

              {settings.cameraMode === 'first' ? <>
                <label className="block text-sm">Campo de visión · {settings.fieldOfView}°
                  <input type="range" min={60} max={90} step={1} value={settings.fieldOfView}
                    onChange={e => updateSettings({fieldOfView: Number(e.target.value)})} className="w-full accent-cyan-300"/>
                </label>
                <label className="block text-sm">Sensibilidad de giro · {Math.round(settings.lookSensitivity * 100)}%
                  <input type="range" min={0.3} max={2} step={0.05} value={settings.lookSensitivity}
                    onChange={e => updateSettings({lookSensitivity: Number(e.target.value)})} className="w-full accent-cyan-300"/>
                </label>
                <label className="flex gap-2 items-center text-sm">
                  <input type="checkbox" checked={settings.cameraMotion}
                    onChange={e => updateSettings({cameraMotion: e.target.checked})} className="accent-cyan-300"/>
                  Movimiento de cámara al correr y recibir daño
                </label>
              </> : <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="camera-zoom-slider" className="text-sm font-medium text-[#F8FAFC]">
                    Zoom de Cámara 3D
                  </label>
                  <span className="text-xs font-mono-tech text-[#FF9900]">
                    {Math.round(settings.cameraZoom * 100)}%
                  </span>
                </div>
                <input
                  id="camera-zoom-slider"
                  type="range"
                  min={0.75}
                  max={1.3}
                  step={0.05}
                  value={settings.cameraZoom}
                  onChange={(e) => updateSettings({ cameraZoom: Number(e.target.value) })}
                  className="w-full accent-[#FF9900] cursor-pointer"
                />
              </div>}
            </>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full py-2.5 rounded-lg bg-[#FF9900] text-[#080D19] font-display font-bold text-sm hover:bg-[#FFB03A] transition-colors cursor-pointer"
          >
            Guardar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
