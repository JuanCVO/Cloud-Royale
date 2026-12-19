import { lazy, Suspense, useEffect, useRef } from 'react';
import { useGameStore } from './store/gameStore';
import { soundEngine } from './game/audio/soundEngine';
import { authenticateGuest, emitCreateRoom } from './net/socketClient';
import type { ArenaBridge } from './game3d/Arena3DCanvas';
import { GameHud } from './components/GameHud';
import { PerformanceOverlay } from './components/PerformanceOverlay';
import { QuestionModal } from './components/QuestionModal';
import { TitleScreen } from './components/TitleScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { TrainingSetupScreen } from './components/TrainingSetupScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal } from './components/PauseModal';

const Arena3DCanvas = lazy(() => import('./game3d/Arena3DCanvas').then(m => ({ default: m.Arena3DCanvas })));

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const settings = useGameStore((s) => s.settings);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const clearToast = useGameStore((s) => s.clearToast);
  const arenaBridgeRef = useRef<ArenaBridge | null>(null);
  const autostartRan = useRef(false);

  // Sync audio settings on mount
  useEffect(() => {
    soundEngine.setVolume(settings.volume);
    soundEngine.setMuted(settings.muted);
  }, [settings.volume, settings.muted]);

  // Auto-dismiss transient toast notifications
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => clearToast(), 3200);
    return () => clearTimeout(t);
  }, [toastMessage, clearToast]);

  // Support ?autostart=1 to jump directly into playable Sector Zero Training Arena
  useEffect(() => {
    if (autostartRan.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartRan.current = true;
      (async () => {
        try {
          await authenticateGuest('ArchitectZero', 'arctic');
          await emitCreateRoom({ mode: 'training', botCount: 5, skinId: 'arctic' });
        } catch {
          // Fall back cleanly to title screen
        }
      })();
    }
  }, []);

  return (
    <div className="relative w-full h-full bg-[#080D19] text-[#E2E8F0] overflow-hidden">
      {screen === 'title' && <TitleScreen />}
      {screen === 'loading' && <div className="absolute inset-0 grid place-items-center font-display text-2xl">Preparando la arena…</div>}
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'training_setup' && <TrainingSetupScreen />}
      {screen === 'leaderboard' && <LeaderboardScreen />}
      {screen === 'profile' && <ProfileScreen />}
      {screen === 'results' && <ResultsScreen />}

      {screen === 'arena' && (
        <>
          <Suspense fallback={<div className="absolute inset-0 grid place-items-center">Cargando Sector Zero…</div>}>
            <Arena3DCanvas bridgeRef={arenaBridgeRef} />
          </Suspense>
          <GameHud bridgeRef={arenaBridgeRef} />
          <PerformanceOverlay />
          <QuestionModal />
          <PauseModal />
        </>
      )}

      <SettingsModal />

      {/* Transient non-blocking toast */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg text-xs font-semibold shadow-xl border ${
            toastMessage.tone === 'error'
              ? 'bg-[#EF4444]/95 border-red-400 text-white'
              : toastMessage.tone === 'warn'
                ? 'bg-[#FF9900]/95 border-amber-300 text-[#080D19]'
                : 'bg-[#0E1A33]/95 border-[#00F5FF]/60 text-white'
          }`}
        >
          {toastMessage.text}
        </div>
      )}
    </div>
  );
}
