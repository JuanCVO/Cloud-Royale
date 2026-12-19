import { OutfitSelector } from './OutfitSelector';
import { useEffect, useState } from 'react';
import { Bot, Box, Check, ChevronDown, ChevronsRight, CircleHelp, Gamepad2, GraduationCap, KeyRound, Pencil, Plus, Settings, Swords, Trophy, UserRound, Users, Volume2, VolumeX, X } from 'lucide-react';
import { COSMETIC_SKINS, DUEL_DAMAGE, MAX_PLAYERS } from '../../shared/rules';
import { useGameStore } from '../store/gameStore';
import { authenticateGuest, emitCreateRoom, emitJoinRoom, emitQuickPlay } from '../net/socketClient';
import { soundEngine } from '../game/audio/soundEngine';
import { removeRoomParam, shouldOfferInvite } from '../net/roomLink';

type Action = 'solo' | 'online' | 'create' | 'join' | 'practice' | 'profile';

export function TitleScreen() {
  const user = useGameStore(s => s.user);
  const skinId = useGameStore(s => s.selectedSkinId);
  const outfit = COSMETIC_SKINS.find(s => s.id === skinId) ?? COSMETIC_SKINS[0];
  const selectSkin = useGameStore(s => s.setSelectedSkinId);
  const setScreen = useGameStore(s => s.setScreen);
  const settingsOpen = useGameStore(s => s.settingsOpen);
  const settings = useGameStore(s => s.settings);
  const [invite] = useState(() => shouldOfferInvite(window.location.search));
  const [fromLink, setFromLink] = useState(invite.kind === 'valid');
  const [name, setName] = useState(() => invite.kind === 'valid' ? '' : user?.username ?? ('Nova' + Math.floor(1000 + Math.random() * 9000)));
  const [mode, setMode] = useState<'solo' | 'online'>('solo');
  const [modal, setModal] = useState<'join' | 'help' | 'mode' | 'outfit' | null>(invite.kind === 'valid' ? 'join' : null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState(invite.kind === 'invalid' ? 'El enlace de la sala no es válido.' : '');
  const [rejected, setRejected] = useState(false);
  const [code, setCode] = useState(invite.kind === 'valid' ? invite.code : '');
  const [topic, setTopic] = useState('');
  const setHostTopicDraft = useGameStore(s => s.setHostTopicDraft);

  useEffect(() => {
    if (invite.kind === 'invalid') {
      history.replaceState(history.state, '', removeRoomParam(window.location.href));
    }
  }, [invite]);

  const act = async (action: Action, nameOverride?: string) => {
    if (busy) return;
    const nickname = (nameOverride ?? name).trim();
    if (nickname.length < 2) {
      setModal(null);
      setError('Escribe un nombre de al menos dos caracteres.');
      return;
    }
    setError('');
    setRejected(false);
    setBusy(action);
    soundEngine.play('interact');
    try {
      await authenticateGuest(nickname, skinId);
      if (action === 'profile') return setScreen('profile');
      if (action === 'practice') return setScreen('training_setup');
      const reply = await (action === 'solo' ? emitCreateRoom({ mode: 'training', botCount: 5, skinId })
        : action === 'online' ? emitQuickPlay(skinId)
        : action === 'create' ? emitCreateRoom({ mode: 'competitive', skinId, ...(topic.trim() ? { topic: topic.trim() } : {}) })
        : emitJoinRoom(code.trim(), skinId));
      if (action === 'create') setHostTopicDraft(reply.ok ? topic.trim() : '');
      if (!reply.ok) {
        setError(reply.error ?? 'No se pudo iniciar la partida.');
        if (action === 'join') setRejected(true);
      }
      else if (action === 'join' && fromLink) {
        history.replaceState(history.state, '', removeRoomParam(window.location.href));
        setFromLink(false);
      }
    } catch (e) {
      setError(e instanceof Error && e.message.includes('nickname') ? e.message : 'El servidor no responde. Vuelve a intentarlo.');
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    setModal(null);
    setError('');
    setRejected(false);
    if (fromLink) {
      history.replaceState(history.state, '', removeRoomParam(window.location.href));
      setFromLink(false);
      if (!name.trim()) setName('Nova' + Math.floor(1000 + Math.random() * 9000));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settingsOpen || busy || e.repeat) return;
      if (e.key === 'Escape') close();
      if (modal || (e.target as HTMLElement)?.matches('button,input')) return;
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        void act(mode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="title-screen custom-scrollbar">
      <div className="title-layout">
        <header className="game-nav">
          <div className="event-logo">
            <svg viewBox="0 0 56 42" aria-hidden="true">
              <path fill="currentColor" d="M2 30 14 7h10L12 30zm14 0L28 7h10L26 30z"/>
              <path fill="#ffbb2c" d="M29 30 41 7h12L39 20l8 10H34l-1-4z"/>
            </svg>
            KIROTHON <em>2026</em>
          </div>
          <nav>
            <button disabled={!!busy} onClick={() => setScreen('leaderboard')} aria-label="Clasificación"><Trophy className="gold-icon"/><span>Clasificación</span></button>
            <button disabled={!!busy} onClick={() => act('profile')} aria-label="Perfil"><UserRound/><span>Perfil</span></button>
            <button onClick={() => useGameStore.getState().updateSettings({muted: !settings.muted})}
              aria-label={settings.muted ? 'Activar sonido' : 'Silenciar'}>{settings.muted ? <VolumeX/> : <Volume2/>}</button>
            <button aria-label="Configuración" onClick={() => useGameStore.getState().setSettingsOpen(true)}><Settings/></button>
          </nav>
        </header>

        <div className="home-stage">
          <div className="home-menu">
            <div className="wordmark">
              <h1 aria-label="Cloud Royale"><span>Cloud</span><span>Royale</span></h1>
              <div className="tagline">The Last Architect</div>
            </div>
            <p className="callout">Busca rivales. Acierta primero. <b>Sobrevive.</b></p>

            <form onSubmit={e => { e.preventDefault(); void act(mode); }}>
              <div className="identity">
                <label>
                  <UserRound/>
                  <input aria-label="Nombre de jugador" value={name} onChange={e => setName(e.target.value)}
                    onFocus={e => e.target.select()} maxLength={18} placeholder="Tu nombre" autoComplete="off" />
                  <Pencil size={14}/>
                </label>
                <button type="button" className="outfit-button" title={outfit.name} aria-label={'Elegir traje · ' + outfit.name} onClick={() => setModal('outfit')}>
                  <i style={{ background: 'linear-gradient(130deg,' + outfit.primaryColor + ' 55%,' + outfit.accentColor + ' 56%)' }}/>
                  Kestrel 07 <ChevronDown size={14}/>
                </button>
              </div>

              <div className="launch">
                <button className="play-main" type="submit" data-start="true" disabled={!!busy}>
                  <ChevronsRight strokeWidth={3.25}/>{busy === mode ? 'Entrando…' : 'Jugar ahora'}
                </button>
                <button className="play-mode" type="button" title="Cambiar modo de juego" aria-label={mode === 'solo' ? 'Cambiar modo de juego, 5 bots' : 'Cambiar modo de juego, en línea'}
                  disabled={!!busy} onClick={() => setModal('mode')}>
                  {mode === 'solo' ? <Bot/> : <Users/>}{mode === 'solo' ? '5 bots' : 'En línea'} <ChevronDown/>
                </button>
              </div>
              <label className="topic-field">
                <span>Tema de la partida (opcional)</span>
                <input aria-label="Tema de la partida (opcional)" aria-describedby="topic-help" value={topic}
                  onChange={e => setTopic(e.target.value)} maxLength={40} autoComplete="off"
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void act('create'); } }} />
                <small id="topic-help">Déjalo vacío para jugar con el banco del juego</small>
              </label>
              <div className="room-actions">
                <button type="button" disabled={!!busy} onClick={() => act('create')}><Plus/>Crear sala</button>
                <button type="button" disabled={!!busy} onClick={() => {setError(''); setModal('join');}}><KeyRound/>Unirse con código</button>
              </div>
              {error && !modal && <p role="alert">{error}</p>}
            </form>
          </div>
        </div>
        <footer className="home-footer">
          <div>
            <button disabled={!!busy} onClick={() => act('practice')}><GraduationCap/>Entrenamiento</button>
            <button onClick={() => setModal('help')}><CircleHelp/>Cómo jugar</button>
          </div>
          <span><i/> Battle Royale <b> / </b> Trivia AWS</span>
        </footer>
      </div>

      {modal && <div className="overlay-stage" onClick={e => {if (e.target === e.currentTarget && !busy) close();}}>
        <section role="dialog" aria-modal="true" className="home-dialog">
          <button className="close" aria-label="Cerrar" onClick={close} disabled={!!busy}><X/></button>
          {modal === 'join' && <form onSubmit={e => {e.preventDefault(); void act('join');}}>
            <h2>Unirse a una sala</h2>
            {fromLink
              ? <p>Escribe tu nombre para entrar a la sala {code}.</p>
              : <p>Ingresa el código de seis caracteres de tu anfitrión.</p>}
            {fromLink && <input aria-label="Tu nombre" placeholder="Tu nombre" autoFocus maxLength={18}
              value={name} onChange={e => setName(e.target.value)} />}
            {!fromLink && <input className="code-input" aria-label="Código de sala" placeholder="A7K9P2" autoFocus required minLength={6} maxLength={6}
              value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />}
            {error && <p role="alert">{error}</p>}
            <button className="action-gold" disabled={!!busy || code.length !== 6 || (fromLink && name.trim().length < 2)}>{busy ? 'Entrando…' : 'Entrar'}</button>
            {fromLink && rejected && <button type="button" className="action-gold" disabled={!!busy} onClick={() => {
              const nick = name.trim().length >= 2 ? name.trim() : 'Nova' + Math.floor(1000 + Math.random() * 9000);
              close();
              setName(nick);
              void act('online', nick);
            }}>Jugar en línea</button>}
          </form>}
          {modal === 'outfit' && <>
            <h2>Kestrel 07</h2>
            <OutfitSelector skinId={skinId} onSelect={selectSkin}/>
            <button type="button" className="action-gold" onClick={close}>Listo</button>
          </>}
          {modal === 'mode' && <>
            <h2>Modo de juego</h2>
            <button className="mode-choice" aria-pressed={mode === 'solo'} onClick={() => {setMode('solo'); close();}}>
              <Bot/><span><b>Contra 5 bots</b>Partida inmediata de práctica</span>{mode === 'solo' && <Check/>}
            </button>
            <button className="mode-choice" aria-pressed={mode === 'online'} onClick={() => {setMode('online'); close();}}>
              <Users/><span><b>En línea</b>Buscar una sala de 2 a {MAX_PLAYERS} jugadores</span>{mode === 'online' && <Check/>}
            </button>
          </>}
          {modal === 'help' && <>
            <h2>Cómo jugar</h2>
            <p><Gamepad2/> Muévete con WASD o el control táctil. Haz clic para mirar con el ratón, usa ← → o arrastra en pantalla. Cambia de cámara con V o el botón de cámara. La flecha roja señala al rival.</p>
            <p><Swords/> Al acercarte comienza un duelo. Elige una opción o pulsa su número. El primer acierto inflige {DUEL_DAMAGE} de daño. Si ambos fallan, nadie pierde vida.</p>
            <p><Box/> Acércate a un cofre y acierta su pregunta para recuperar vida, escudo y energía. Usa Q para reforzar el escudo y Shift para impulsarte.</p>
            <p><Trophy/> Mantente dentro del círculo de la tormenta. Gana quien sobreviva hasta el final.</p>
            <button className="action-gold" onClick={close}>Entendido</button>
          </>}
        </section>
      </div>}
    </main>
  );
}
