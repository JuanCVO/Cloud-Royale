import { useGameStore } from '../store/gameStore';

const QUALITY_LABELS: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  ultra: 'Ultra',
};

/**
 * Optional diagnostic performance overlay (hidden by default; enabled via Configuración -> Gráficos).
 * Displays strictly measured runtime stats (never fabricates GPU memory or unexposed metrics).
 */
export function PerformanceOverlay() {
  const graphics = useGameStore((s) => s.settings.graphics);
  const perf = useGameStore((s) => s.perfTelemetry);

  if (!graphics.showFpsCounter && !graphics.showPerfStats) return null;
  if (!perf) return null;

  // Compact FPS-only badge when user enabled only "Mostrar contador FPS"
  if (graphics.showFpsCounter && !graphics.showPerfStats) {
    return (
      <div
        data-testid="fps-counter"
        className="fixed top-3 left-72 sm:left-80 z-30 pointer-events-none px-2.5 py-1 rounded-md bg-[#0F172A]/90 border border-slate-700/70 font-mono-tech text-xs text-[#F8FAFC]"
      >
        <span className="font-bold text-[#22C55E]">{perf.fps} FPS</span>
        <span className="text-slate-400"> · {perf.activeApi}</span>
      </div>
    );
  }

  return (
    <aside
      data-testid="performance-diagnostics"
      aria-label="Estadísticas de rendimiento 3D"
      className="fixed top-44 left-3 z-30 w-60 rounded-lg hud-panel p-3 pointer-events-none font-mono-tech text-[11px] text-[#CBD5E1] space-y-1"
    >
      <div className="flex items-center justify-between text-[#F8FAFC] font-bold border-b border-slate-700/70 pb-1 mb-1">
        <span>RENDIMIENTO 3D</span>
        <span className="text-[#38BDF8]">{perf.activeApi}</span>
      </div>

      <div className="flex justify-between">
        <span className="text-slate-400">FPS / Promedio</span>
        <span className="text-[#22C55E] font-bold">
          {perf.fps} / {perf.avgFps}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Fotograma</span>
        <span>{perf.frameTimeMs.toFixed(1)} ms</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Draw Calls</span>
        <span>{perf.drawCalls}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Triángulos</span>
        <span>{perf.triangles.toLocaleString('es-ES')}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Jugadores visibles</span>
        <span>{perf.visiblePlayers}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Latencia WS</span>
        <span>{perf.latencyMs} ms</span>
      </div>
      <div className="flex justify-between">
        <span className="text-slate-400">Escala / Calidad</span>
        <span className="text-[#FF9900]">
          {Math.round(perf.resolutionScale * 100)}% · {QUALITY_LABELS[perf.activeQuality] || perf.activeQuality}
        </span>
      </div>
      {perf.isSoftwareRenderer && (
        <div className="text-[10px] text-amber-300 pt-1 border-t border-slate-800">
          Renderizado por software detectado
        </div>
      )}
    </aside>
  );
}
