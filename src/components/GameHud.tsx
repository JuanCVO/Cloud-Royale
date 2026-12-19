import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Box, Camera, ChevronsRight, CloudLightning, Crosshair, Eye, HeartPulse, Pause, Shield, Users, Zap } from 'lucide-react';
import { ABILITIES, CORE_ABILITY_LIST, COSMETIC_SKINS } from '../../shared/rules';
import { toggleCamera, useGameStore } from '../store/gameStore';
import type { ArenaBridge } from '../game3d/Arena3DCanvas';
import { Minimap } from './Minimap';

type Bridge = React.MutableRefObject<ArenaBridge | null>;

function Joystick({ bridge }: { bridge: Bridge }) {
  const [pos, setPos] = useState({x: 0, y: 0});
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const length = Math.max(34, Math.hypot(x, y));
    setPos({x: x * 34 / length, y: y * 34 / length});
    bridge.current?.setJoystick(x / length, y / length);
  };
  const stop = () => {
    setPos({x: 0, y: 0});
    bridge.current?.setJoystick(0, 0);
  };
  return <div className="stick" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
    onPointerMove={move} onLostPointerCapture={stop}>
    <div style={{ transform: 'translate(' + pos.x + 'px,' + pos.y + 'px)' }} />
  </div>;
}

export function GameHud({ bridgeRef }: { bridgeRef: Bridge }) {
  const overlay = useRef<HTMLDivElement>(null);
  const compass = useRef<HTMLSpanElement>(null);
  const mode = useGameStore(s => s.settings.cameraMode);
  const locked = useGameStore(s => s.mouseLocked);
  const hud = useGameStore(s => s.hud);
  const user = useGameStore(s => s.user);
  const skin = COSMETIC_SKINS.find(s => s.id === user?.skinId);
  const feed = useGameStore(s => s.killFeed);
  const pause = useGameStore(s => s.setPauseOpen);
  const question = useGameStore(s => s.activeQuestion);
  const online = useGameStore(s => s.socketConnected);
  const wait = Math.ceil((hud.duelReadyAt - hud.serverTime) / 1000);
  const storm = hud.storm;
  const first = hud.alive && mode === 'first';
  // The direction arrow must react to a turn immediately, even between server ticks.
  useEffect(() => {
    if (!first || question) {
      overlay.current?.style.removeProperty('--view-rotation');
      return;
    }
    let id = 0, previous = Infinity;
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    const frame = () => {
      const heading = bridgeRef.current?.getHeading() ?? 0;
      if (heading !== previous) {
        previous = heading;
        overlay.current?.style.setProperty('--view-rotation', (-heading - Math.PI / 2) + 'rad');
        const deg = (Math.round(heading * 180 / Math.PI) + 450) % 360;
        if (compass.current) compass.current.textContent = directions[Math.round(deg / 45) % 8] + '  ' + String(deg).padStart(3, '0') + '°';
      }
      id = requestAnimationFrame(frame);
    };
    frame();
    return () => cancelAnimationFrame(id);
  }, [first, bridgeRef, question]);

  const bars = [
    {name: 'Vida', value: hud.hp, max: hud.maxHp, color: '#4ff2a7', icon: <HeartPulse/>},
    {name: 'Escudo', value: hud.shield, max: hud.maxShield, color: '#4dd6ff', icon: <Shield/>},
    {name: 'Energía', value: hud.energy, max: hud.maxEnergy, color: '#ffcb44', icon: <Zap/>},
  ];
  return <div ref={overlay} className={'arena-ui' + (hud.outsideStorm ? ' danger' : '') + (first ? ' visor' : '')}>
    {first && !question && <>
      <div className="sight" aria-hidden="true"/>
      <div className="heading-strip" aria-hidden="true"><span ref={compass}/></div>
    </>}
    <aside className="vitals">
      <header><span style={{color: skin?.accentColor}}>{user?.username}</span><span>{hud.kills} KO</span></header>
      {bars.map(bar => <div key={bar.name} className="stat-bar" style={{color: bar.color}} aria-label={bar.name + ' ' + bar.value}>
        {bar.icon}<div><i style={{width: 100 * bar.value / bar.max + '%'}}/></div><b>{bar.value}</b>
      </div>)}
    </aside>
    <div className="match-stats">
      <span><Users size={17}/> {hud.aliveCount}/{hud.totalPlayers}</span>
      <span><CloudLightning size={17}/> {storm?.suddenDeath ? 'Final' : (storm?.timeToNextPhaseSec ?? 60) + ' s'}</span>
      {hud.alive && <button className="view-switch" aria-label={first ? 'Cambiar a vista aérea' : 'Cambiar a primera persona'}
        title="Cambiar cámara (V)" onClick={toggleCamera}><Camera size={17}/>{first ? '1ª' : 'Aérea'}</button>}
      <button aria-label="Menú de arena" onClick={() => pause(true)}><Pause size={17} fill="currentColor"/></button>
    </div>
    <aside className="radar">
      <Minimap bridgeRef={bridgeRef}/>
      <strong>{hud.regionName}</strong>
      <span><i/> Rival <Box size={12} color="#ffc746"/> Cofre</span>
    </aside>
    <div className="alerts">
      {!online && <b role="status">Recuperando conexión…</b>}
      {hud.outsideStorm && <b>¡Tormenta! Vuelve al círculo</b>}
      {feed.filter(k => hud.serverTime - k.timestamp < 4500).slice(0, 2).map(k =>
        <small key={k.id}>{k.killerName} · KO · {k.victimName}</small>)}
    </div>
    {hud.alive ? <>
      <Joystick bridge={bridgeRef} />
      <div className="tracking">
        {wait > 0 && hud.elapsedSec > 3 ? <><Shield/> Próximo duelo en {wait} s</> :
          hud.rivalAngle !== null ? <>
            <ArrowUp style={{transform: 'rotate(calc(' + (hud.rivalAngle + Math.PI / 2) + 'rad + var(--view-rotation, 0rad)))'}}/>
            Rival a {hud.rivalDistance} m
          </> : <><Crosshair/> Busca un rival</>}
      </div>
      {!question && hud.elapsedSec < 7 && <div className="intro-hint">
        {first && !locked && <><span className="hint-mouse">Haz clic en el mapa para mirar con el ratón. </span>
          <span className="hint-touch">Desliza para mirar. </span></>}
        Acércate a un rival o a un cofre para responder.
      </div>}
      <div className="powers">
        {CORE_ABILITY_LIST.map(id => {
          const def = ABILITIES[id];
          const remaining = Math.ceil((hud.cooldowns[id] - hud.serverTime) / 1000);
          const shield = id === 'shield_protection';
          return <button key={id} disabled={remaining > 0 || hud.energy < def.energyCost || (shield && hud.shield >= hud.maxShield)}
            onClick={() => bridgeRef.current?.triggerAbility(id)} title={def.roleLabel}>
            {shield ? <Shield/> : <ChevronsRight/>}
            <span>{remaining > 0 ? remaining + ' s' : def.name}<small><Zap size={11}/>{def.energyCost}</small></span>
            <kbd>{def.keyBind}</kbd>
          </button>;
        })}
      </div>
      <div className="movement"><kbd>WASD</kbd> Mover <kbd>V</kbd> Cámara <kbd>P</kbd> Menú</div>
      {first && !locked && hud.elapsedSec >= 7 && !question &&
        <div className="look-tip hint-mouse">Clic para mirar · ← → Girar</div>}
    </> : <div className="watch">
      <Eye/> {hud.spectatingName || 'Espectador'}
      <button onClick={() => bridgeRef.current?.cycleSpectator()}>Cambiar</button>
    </div>}
  </div>;
}
