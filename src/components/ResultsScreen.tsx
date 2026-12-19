import { useEffect, useState } from 'react';
import { Award, BrainCircuit, Home, RotateCcw, Trophy } from 'lucide-react';
import type { PostMatchIntelligenceReport } from '../../shared/types';
import { useGameStore } from '../store/gameStore';
import { emitCreateRoom, emitLeaveRoom, getApiUrl } from '../net/socketClient';

export function ResultsScreen() {
  const result = useGameStore((s) => s.matchResult);
  const lastDuel = useGameStore(s => s.lastAnswerResult);
  const user = useGameStore((s) => s.user);
  const authToken = useGameStore((s) => s.authToken);
  const selectedSkinId = useGameStore((s) => s.selectedSkinId);
  const setScreen = useGameStore((s) => s.setScreen);
  const resetMatchUi = useGameStore((s) => s.resetMatchUi);

  const [report, setReport] = useState<PostMatchIntelligenceReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const myStanding = result?.standings.find((s) => s.playerId === user?.id) || null;
  const isVictory = Boolean(result && user && result.winnerId === user.id);

  useEffect(() => {
    if (!myStanding || !authToken) return;
    let active = true;
    setLoadingReport(true);
    fetch(getApiUrl('/api/intelligence/report'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(myStanding),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.report) setReport(data.report);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingReport(false);
      });
    return () => {
      active = false;
    };
  }, [myStanding, authToken]);

  if (!result) {
    return null;
  }

  const handlePlayAgain = async () => {
    emitLeaveRoom();
    if (result.mode === 'training') {
      setScreen('loading');
      const reply = await emitCreateRoom({ mode: 'training', botCount: result.standings.length - 1, skinId: selectedSkinId });
      if (!reply.ok) {
        setScreen('title');
        useGameStore.getState().setToast(reply.error || 'No pudimos abrir la partida.', 'warn');
      }
    } else {
      resetMatchUi();
      setScreen('title');
    }
  };

  const handleReturnMenu = () => {
    emitLeaveRoom();
    resetMatchUi();
    setScreen('title');
  };

  return (
    <main className="sub-screen custom-scrollbar">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Outcome Banner */}
        <div
          className={`rounded-xl p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isVictory
              ? 'bg-[#22C55E]/10 border-[#22C55E]/50'
              : 'bg-[#0E172A] border-[#00F5FF]/35'
          }`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${
                isVictory ? 'bg-[#FF9900] text-[#080D19]' : 'bg-[#13203B] text-[#00F5FF]'
              }`}
            >
              {isVictory ? <Trophy className="w-8 h-8" /> : <Award className="w-8 h-8" />}
            </div>
            <div>
              <div className="text-xs font-mono-tech text-slate-400">
                {result.mode === 'training' ? 'ENTRENAMIENTO CON BOTS' : `BATTLE ROYALE · SALA ${result.roomCode}`}
                {' · '}
                {result.durationSec}s
              </div>
              <h1 className="font-display text-3xl font-bold text-white mt-0.5">
                {isVictory ? 'VICTORIA · THE LAST ARCHITECT' : `PARTIDA FINALIZADA · #${myStanding?.finalPosition ?? '-'}`}
              </h1>
              <p className="text-sm text-slate-300 mt-0.5">
                Ganó <strong className="text-[#FF9900]">{result.winnerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-start="true"
              onClick={handlePlayAgain}
              className="px-5 py-2.5 rounded-lg bg-[#FF9900] hover:bg-[#FFB84D] text-[#080D19] font-display font-bold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jugar de Nuevo</span>
            </button>
            <button
              type="button"
              onClick={handleReturnMenu}
              className="px-4 py-2.5 rounded-lg bg-[#13203B] hover:bg-slate-700 text-white border border-slate-700 text-sm font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>Menú</span>
            </button>
          </div>
        </div>

        {lastDuel && 'eliminated' in lastDuel && lastDuel.eliminated && (
          <div className="rounded-lg bg-[#191e3c] p-4 text-sm text-slate-200">
            <strong className="text-[#67e8f9]">{lastDuel.outcome === 'won' ? 'Acertaste primero' : 'Tu rival acertó primero'} · {lastDuel.damage} de daño</strong>
            <p className="mt-1"><b>{lastDuel.correctAnswer}</b> · {lastDuel.explanation}</p>
          </div>
        )}
        <p className="text-sm text-slate-300">
          {result.countsForRanking === false
            ? 'Esta partida no suma a la clasificación'
            : result.mode === 'training'
            ? 'Entrenamiento terminado. Tu clasificación competitiva se mantiene.'
            : result.persistedToNeon ? 'Partida registrada en la clasificación.' : 'Resultado de esta sesión.'}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Standings Table */}
          <section className="lg:col-span-2 rounded-xl bg-[#0C1426] border border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800">
              <h2 className="font-display text-base font-bold text-white">Clasificación de la Partida</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs font-mono-tech text-slate-400 border-b border-slate-800 bg-[#080D19]/60">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Jugador</th>
                    <th className="px-4 py-2.5 text-right">KO</th>
                    <th className="px-4 py-2.5 text-right">Aciertos</th>
                    <th className="px-4 py-2.5 text-right">Precisión</th>
                    <th className="px-4 py-2.5 text-right">Puntos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tech">
                  {result.standings.map((s) => {
                    const isMe = s.playerId === user?.id;
                    return (
                      <tr key={s.playerId} className={isMe ? 'bg-[#00BFFF]/10' : ''}>
                        <td className="px-4 py-2.5 font-bold text-[#FF9900]">#{s.finalPosition}</td>
                        <td className="px-4 py-2.5 font-sans font-semibold text-white">
                          {s.username}
                          {isMe && <span className="text-xs text-[#00F5FF] ml-2">(Tú)</span>}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-200">{s.kills}</td>
                        <td className="px-4 py-2.5 text-right text-[#22C55E]">
                          {s.correctAnswers}/{s.correctAnswers + s.incorrectAnswers}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-300">{s.accuracy}%</td>
                        <td className="px-4 py-2.5 text-right font-bold text-[#00F5FF]">{s.score}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Tu rendimiento Report (Amazon Bedrock) */}
          <aside className="rounded-xl bg-[#0C1426] border border-[#8B5CF6]/40 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-[#8B5CF6]" />
                <span>Cloud Intelligence Engine</span>
              </h2>
              <span className="text-[11px] font-mono-tech text-[#C4B5FD]">
                {report?.generatedBy === 'amazon-bedrock' ? 'Amazon Bedrock' : 'Análisis Local'}
              </span>
            </div>

            {loadingReport ? (
              <p className="text-sm text-slate-400">Analizando tus respuestas…</p>
            ) : report ? (
              <div className="space-y-3.5 text-sm">
                <p className="text-slate-200 leading-relaxed">{report.summary}</p>

                <div>
                  <h3 className="text-xs font-mono-tech text-[#22C55E] mb-1">FORTALEZAS</h3>
                  <ul className="list-disc list-inside text-slate-300 space-y-1 text-xs">
                    {report.strengths.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-mono-tech text-[#FF9900] mb-1">RUTA DE APRENDIZAJE</h3>
                  <ul className="list-disc list-inside text-slate-300 space-y-1 text-xs">
                    {report.recommendedPath.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-[#080D19] border border-slate-800 text-xs text-slate-300">
                  <strong className="text-[#00F5FF] block mb-1">Consejo de Certificación AWS</strong>
                  {report.certificationTip}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No se pudo obtener el informe de rendimiento para esta partida.
              </p>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
