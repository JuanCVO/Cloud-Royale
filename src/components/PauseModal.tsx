import { Play, Settings, LogOut } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { emitLeaveRoom } from '../net/socketClient';

export function PauseModal() {
  const open = useGameStore((s) => s.pauseOpen);
  const setPauseOpen = useGameStore((s) => s.setPauseOpen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const setScreen = useGameStore((s) => s.setScreen);
  const resetMatchUi = useGameStore((s) => s.resetMatchUi);

  if (!open) return null;

  const handleExit = () => {
    emitLeaveRoom();
    resetMatchUi();
    setPauseOpen(false);
    setScreen('title');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menú de Pausa"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04070F]/75 pointer-events-auto"
    >
      <div className="w-full max-w-sm rounded-xl border border-[#00F5FF]/35 bg-[#0B1325] p-6 space-y-5 shadow-2xl">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-white">Menú de Arena</h2>
          <p className="text-xs text-slate-400 mt-1">
            La partida continúa mientras este menú está abierto.
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setPauseOpen(false)}
            className="w-full py-3 px-4 rounded-lg bg-[#00F5FF] text-[#080D19] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#7DD3FC] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Reanudar Combate</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full py-2.5 px-4 rounded-lg bg-[#13203B] text-slate-100 border border-slate-700 font-medium text-sm flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Configuración Gráfica y Audio</span>
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="w-full py-2.5 px-4 rounded-lg bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40 font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#EF4444]/25 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Abandonar Partida</span>
          </button>
        </div>
      </div>
    </div>
  );
}
