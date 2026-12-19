import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, Trophy } from 'lucide-react';
import type { LeaderboardEntry, LeaderboardTab } from '../../shared/types';
import { COSMETIC_SKINS } from '../../shared/rules';
import { useGameStore } from '../store/gameStore';
import { getApiUrl } from '../net/socketClient';

const TABS: { id: LeaderboardTab; label: string }[] = [
  { id: 'global', label: 'Global' },
  { id: 'weekly', label: 'Semanal' },
  { id: 'victories', label: 'Victorias' },
  { id: 'accuracy', label: 'Precisión' },
  { id: 'aws', label: 'AWS' },
  { id: 'score', label: 'Puntuación' },
];

export function LeaderboardScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('global');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [dbConfigured, setDbConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const request = useRef<AbortController | null>(null);

  const loadTab = async (tab: LeaderboardTab) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl(`/api/leaderboard?tab=${tab}`), {signal: controller.signal});
      const data = await res.json();
      setDbConfigured(Boolean(data.databaseConfigured));
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      if (!res.ok || data.error) setErrorMsg('No se pudo cargar la clasificación.');
    } catch {
      if (controller.signal.aborted) return;
      setErrorMsg('No se pudo consultar el servicio de clasificaciones.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    void loadTab(activeTab);
    return () => request.current?.abort();
  }, [activeTab]);

  return (
    <main className="sub-screen custom-scrollbar">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setScreen('title')}
              aria-label="Volver al menú principal"
              className="p-2 rounded-lg bg-[#0E172A] border border-slate-700 text-slate-300 hover:text-white hover:border-[#00F5FF] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Trophy className="w-6 h-6 text-[#FF9900]" />
                <span>Clasificación competitiva</span>
              </h1>
              <p className="text-xs font-mono-tech text-slate-400">
                {dbConfigured === false ? 'Resultados de esta sesión' : 'Partidas en línea'} · Sin bots
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadTab(activeTab)}
            className="px-3.5 py-2 rounded-lg bg-[#0E172A] border border-slate-700 text-xs font-medium text-slate-200 hover:border-[#00F5FF] flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>

        {/* 6 Required Classification Tabs */}
        <div role="tablist" aria-label="Categorías de Leaderboard" className="flex flex-wrap gap-1.5 p-1 bg-[#0C1426] border border-slate-800 rounded-lg">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#00BFFF] text-[#080D19]'
                    : 'text-slate-300 hover:text-white hover:bg-[#13203B]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="rounded-xl bg-[#0C1426] border border-slate-800 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Cargando resultados…
            </div>
          ) : errorMsg ? (
            <div className="p-8 text-center text-sm text-[#EF4444]">{errorMsg}</div>
          ) : entries.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <h2 className="font-display text-base font-bold text-white">
                Aún no hay resultados en esta categoría
              </h2>
              <p className="text-sm text-slate-400">
                Crea una sala y juega con otra persona para entrar en la clasificación.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs font-mono-tech text-slate-400 border-b border-slate-800 bg-[#080D19]/70">
                  <tr>
                    <th className="px-4 py-3">Pos.</th>
                    <th className="px-4 py-3">Cloud Architect</th>
                    <th className="px-4 py-3">Rango</th>
                    <th className="px-4 py-3 text-right">Victorias</th>
                    <th className="px-4 py-3 text-right">KO</th>
                    <th className="px-4 py-3 text-right">Precisión</th>
                    <th className="px-4 py-3 text-right">
                      {activeTab === 'aws' ? 'Aciertos AWS' : 'Puntuación'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono-tech">
                  {entries.map((row) => {
                    const skin = COSMETIC_SKINS.find((s) => s.id === row.avatar) || COSMETIC_SKINS[0];
                    return (
                      <tr key={row.playerId} className="hover:bg-[#111C33]/60">
                        <td className="px-4 py-3 font-bold text-[#FF9900]">#{row.rank}</td>
                        <td className="px-4 py-3 font-sans">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-7 h-7 rounded flex items-center justify-center font-display text-[11px] font-bold text-[#080D19]"
                              style={{ backgroundColor: skin.primaryColor }}
                            >
                              {row.username.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="font-semibold text-white">{row.username}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300 font-sans">{row.tier}</td>
                        <td className="px-4 py-3 text-right text-[#22C55E]">{row.victories}</td>
                        <td className="px-4 py-3 text-right text-slate-200">{row.kills}</td>
                        <td className="px-4 py-3 text-right text-slate-300">{row.accuracy}%</td>
                        <td className="px-4 py-3 text-right font-bold text-[#00F5FF]">
                          {activeTab === 'aws' ? row.awsCorrect ?? 0 : row.score}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
