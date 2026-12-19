import { useEffect, useState } from 'react';
import { ArrowLeft, Bot, Trophy } from 'lucide-react';
import type { MatchPlayerResult } from '../../shared/types';
import { COSMETIC_SKINS } from '../../shared/rules';
import { useGameStore } from '../store/gameStore';
import { getApiUrl } from '../net/socketClient';

interface PlayerStats {
  databaseConfigured: boolean;
  profile: {
    matchesPlayed: number; victories: number; totalKills: number;
    totalScore: number; accuracy: number; correctAnswers: number; tier: string;
  } | null;
  practice: MatchPlayerResult | null;
}

export function ProfileScreen() {
  const user = useGameStore(s => s.user);
  const setScreen = useGameStore(s => s.setScreen);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [failed, setFailed] = useState(false);
  const skin = COSMETIC_SKINS.find(s => s.id === user?.skinId) ?? COSMETIC_SKINS[0];

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetch(getApiUrl('/api/profile/' + user.id), { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setStats)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [user]);

  const p = stats?.profile;
  const practice = stats?.practice;
  return (
    <main className="sub-screen">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex items-center gap-4">
          <button className="p-2 rounded-lg bg-slate-800" aria-label="Volver al menú" onClick={() => setScreen('title')}><ArrowLeft/></button>
          <h1 className="font-display text-3xl font-bold">Mi perfil</h1>
        </header>
        <section className="hud-panel p-6 rounded-xl flex items-center gap-5">
          <div className="grid place-items-center w-16 h-16 rounded-xl font-display text-3xl text-slate-950 font-bold" style={{background: skin.accentColor}}>
            {user?.username.slice(0,2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold break-all">{user?.username}</h2>
            <p className="text-sm text-slate-300">{skin.name} · {p?.tier ?? 'Cloud Initiate'}</p>
          </div>
        </section>
        {failed ? <p role="alert">No pudimos cargar tus resultados. Vuelve a intentarlo.</p> : !stats ?
          <p>Cargando resultados…</p> : <>
          <section className="hud-panel p-6 rounded-xl">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold"><Trophy color="#ffc137"/>
              {stats.databaseConfigured ? 'Competitivo' : 'Competitivo de esta sesión'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5">
              {Object.entries({
                Partidas: p?.matchesPlayed ?? 0, Victorias: p?.victories ?? 0,
                Eliminaciones: p?.totalKills ?? 0, Aciertos: p?.correctAnswers ?? 0,
                Precisión: (p?.accuracy ?? 0) + '%', Puntos: p?.totalScore ?? 0,
              }).map(([label, value]) => <div key={label} className="rounded-lg bg-[#080c24] p-4">
                <strong className="block text-3xl text-[#60ddff] font-display">{value}</strong>
                <span className="text-sm text-slate-300">{label}</span>
              </div>)}
            </div>
            {!p?.matchesPlayed && <p className="text-slate-300 text-sm mt-4">Juega una partida en línea para sumar tus primeros puntos.</p>}
          </section>
          <section className="hud-panel p-6 rounded-xl">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold"><Bot color="#54e3ff"/>Último entrenamiento</h2>
            <p className="text-slate-300 text-sm mt-3">
              {practice ? 'Puesto #' + practice.finalPosition + ' · ' + practice.kills + ' KO · ' +
                practice.correctAnswers + ' aciertos · ' + practice.accuracy + '% de precisión' :
                'Practica duelos contra bots a tu ritmo. Tus resultados en línea se cuentan por separado.'}
            </p>
            <button className="mt-4 font-bold text-[#ffc137]" onClick={() => setScreen('training_setup')}>Entrenar →</button>
          </section>
        </>}
      </div>
    </main>
  );
}
