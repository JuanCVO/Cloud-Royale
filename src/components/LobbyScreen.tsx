import { OutfitSelector } from './OutfitSelector';
import { RoomShare } from './RoomShare';
import { useState } from 'react';
import { ArrowLeft, Crown, Play, Users } from 'lucide-react';
import { COSMETIC_SKINS } from '../../shared/rules';
import { useGameStore } from '../store/gameStore';
import {
  emitLeaveRoom,
  emitRoomReady,
  emitRoomSkin,
  emitRoomStart,
} from '../net/socketClient';

export function LobbyScreen() {
  const room = useGameStore((s) => s.roomState);
  const user = useGameStore((s) => s.user);
  const selectedSkinId = useGameStore((s) => s.selectedSkinId);
  const setSelectedSkinId = useGameStore((s) => s.setSelectedSkinId);
  const setScreen = useGameStore((s) => s.setScreen);
  const hostTopicDraft = useGameStore((s) => s.hostTopicDraft);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!room) {
    return (
      <main className="w-full h-full flex items-center justify-center bg-[#080D19]">
        <button
          type="button"
          onClick={() => setScreen('title')}
          className="px-5 py-2.5 rounded-lg bg-[#00BFFF] text-[#080D19] font-semibold cursor-pointer"
        >
          Volver al Menú Principal
        </button>
      </main>
    );
  }

  const me = room.players.find((p) => p.id === user?.id);
  const isHost = room.hostId === user?.id;
  const topic = room.topic;
  const isPreparing = topic?.status === 'preparing';
  const draftTopic = hostTopicDraft.trim();
  const topicTitle =
    topic?.status === 'preparing'
      ? isHost && draftTopic
        ? draftTopic
        : null
      : topic?.name ?? null;

  const handleStart = async () => {
    setErrorMsg(null);
    const res = await emitRoomStart();
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo iniciar la partida.');
    }
  };

  const handleLeave = () => {
    emitLeaveRoom();
    setScreen('title');
  };

  return (
    <main className="sub-screen custom-scrollbar">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleLeave}
              className="p-2 rounded-lg bg-[#0E172A] border border-slate-700 text-slate-300 hover:text-white hover:border-[#00F5FF] cursor-pointer"
              aria-label="Salir de la sala"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Sala multijugador
              </h1>
              <p className="text-xs font-mono-tech text-slate-400">
                De 2 a {room.maxPlayers} jugadores · Comparte el código y marca que estás listo.
              </p>
            </div>
          </div>

          {/* Shareable 6-char Room Code */}
          <div className="flex items-center gap-3 bg-[#0E172A] border border-[#00F5FF]/40 rounded-lg px-4 py-2">
            <div>
              <div className="text-[10px] font-mono-tech text-slate-400">CÓDIGO DE SALA</div>
              <div
                data-testid="lobby-room-code"
                className="font-mono-tech text-xl font-bold tracking-[0.22em] text-[#00F5FF]"
              >
                {room.roomCode}
              </div>
            </div>
          </div>
        </div>

        {/* Countdown Banner */}
        {room.status === 'countdown' && room.countdownSec !== null && (
          <div className="rounded-xl bg-[#FF9900]/15 border border-[#FF9900] p-5 text-center">
            <div className="font-mono-tech text-xs text-[#FF9900]">TODOS LISTOS</div>
            <div className="font-display text-4xl font-bold text-white mt-1">
              Iniciando en {room.countdownSec}...
            </div>
          </div>
        )}

        {topic && (
          <div
            data-testid="lobby-topic-status"
            className="rounded-xl bg-[#0E172A] border border-[#00F5FF]/40 p-4 text-sm text-white"
          >
            {topic.status === 'preparing' && (
              <p>
                Preparando preguntas…
                {topicTitle && <span className="text-slate-300"> Tema: {topicTitle}</span>}
              </p>
            )}
            {topic.status === 'ready' && (
              <p>
                Preguntas listas: {topic.questionCount ?? 0}
                {topicTitle && <span className="text-slate-300"> · Tema: {topicTitle}</span>}
              </p>
            )}
            {topic.status === 'bank' && (
              <p>{topic.notice ?? 'Jugaremos con el banco del juego.'}</p>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Connected Players Grid */}
          <section className="lg:col-span-2 rounded-xl bg-[#0C1426] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00F5FF]" />
                <span>
                  Jugadores ({room.players.length}/{room.maxPlayers})
                </span>
              </h2>
              <span className="text-xs font-mono-tech text-slate-400">
                {room.players.filter(p => p.ready).length} listos
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto max-h-[38vh] lg:max-h-[460px] custom-scrollbar pr-1">
              {room.players.map((p) => {
                const skin = COSMETIC_SKINS.find((s) => s.id === p.skinId) || COSMETIC_SKINS[0];
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-[#080D19] border border-slate-800"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-md flex items-center justify-center font-display font-bold text-xs text-[#080D19] shrink-0"
                        style={{ backgroundColor: skin.primaryColor, color: skin.id === 'arctic' ? '#101930' : 'white' }}
                      >
                        {p.username.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white flex items-center gap-1.5 truncate">
                          <span className="truncate">{p.username}</span>
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-[#FF9900] shrink-0" />}
                        </div>
                        <div className="text-xs text-slate-400 truncate">{skin.name}</div>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-mono-tech font-bold shrink-0 ${
                        p.ready ? 'text-[#22C55E]' : 'text-slate-500'
                      }`}
                    >
                      {p.ready ? 'LISTO' : 'ESPERANDO'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Kestrel 07 & Match Launch */}
          <aside className="rounded-xl bg-[#0C1426] border border-slate-800 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <RoomShare roomCode={room.roomCode} status={room.status} />
              <h2 className="font-display text-base font-bold text-white">
                Kestrel 07
              </h2>
              <OutfitSelector skinId={selectedSkinId} onSelect={id => {
                if (room.status !== 'waiting') return;
                setSelectedSkinId(id);
                emitRoomSkin(id);
              }}/>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-800">
              {errorMsg && <p className="text-xs text-[#EF4444]">{errorMsg}</p>}

              {me && (
                <button
                  type="button"
                  disabled={room.status !== 'waiting'}
                  onClick={() => emitRoomReady(!me.ready)}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                    me.ready
                      ? 'bg-[#22C55E]/15 border-[#22C55E] text-[#22C55E]'
                      : 'bg-[#13203B] border-slate-600 text-white hover:border-[#00F5FF]'
                  }`}
                >
                  {me.ready ? 'Listo · Cancelar' : 'Estoy listo'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={room.status === 'countdown' || isPreparing}
                  className="w-full py-3 px-4 rounded-lg bg-[#FF9900] hover:bg-[#FFB84D] text-[#080D19] font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  <span>INICIAR BATTLE ROYALE</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
