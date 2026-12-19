import { TOPIC_LABELS } from '../../shared/rules';
import { useEffect, useRef, useState } from 'react';
import { Box, CheckCircle2, Clock3, Heart, Shield, Swords, XCircle } from 'lucide-react';
import type { ActiveQuestion, ChestReward, QuestionAnswerResult } from '../../shared/types';
import { emitSubmitAnswer } from '../net/socketClient';
import { useGameStore } from '../store/gameStore';

function rewardText({ hp, shield, energy }: ChestReward) {
  return [hp && '+' + Math.ceil(hp) + ' vida', shield && '+' + Math.ceil(shield) + ' escudo',
    energy && '+' + energy + ' energía'].filter(Boolean).join(' · ');
}

function Outcome({ result }: { result: QuestionAnswerResult }) {
  if ('reward' in result) {
    return <>
      <h3 style={{color: result.reward ? '#59f2c5' : '#ffce5a'}}>
        {result.reward ? <><CheckCircle2/> ¡Cofre abierto!</> : <><Box/>{result.outcome === 'expired' ? 'Se acabó el tiempo' : 'Respuesta incorrecta'}</>}
      </h3>
      <b>{result.reward ? rewardText(result.reward) : 'El cofre sigue cerrado. Aléjate y vuelve para reintentar.'}</b>
    </>;
  }
  const won = result.outcome === 'won';
  const lost = result.outcome === 'lost';
  return <>
    <h3 style={{color: won ? '#59f2c5' : lost ? '#ff8287' : '#ffce5a'}}>
      {won ? <CheckCircle2 /> : lost ? <XCircle /> : <Swords />}
      {won ? '¡Acertaste primero!' : lost ? 'Tu rival acertó primero' : result.outcome === 'draw' ? 'Sin aciertos' : 'Duelo interrumpido'}
    </h3>
    <b>{result.damage ? (won ? 'Infligiste ' : 'Recibiste ') + result.damage + ' de daño' : 'Sin daño'}
      {result.absorbed > 0 && ' · ' + result.absorbed + ' de escudo'}
      {result.eliminated && (won ? ' · Rival eliminado' : ' · Eliminación')}
    </b>
  </>;
}

export function QuestionModal() {
  const question = useGameStore(s => s.activeQuestion);
  return question ? <Challenge key={question.attemptId} q={question} /> : null;
}

function Challenge({ q }: { q: ActiveQuestion }) {
  const hud = useGameStore(s => s.hud);
  const result = useGameStore(s => s.lastAnswerResult);
  const setQuestion = useGameStore(s => s.setActiveQuestion);
  const [choice, setChoice] = useState<string | null>(null);
  const missed = q.kind === 'duel' && q.answered;
  const sent = useRef(missed);
  const left = Math.max(0, Math.min(q.timeLimit, (q.expiresAt - hud.serverTime) / 1000));
  const locked = Boolean(result || choice !== null || missed || left <= 0);
  const hit = result?.outcome === 'won' ? result : null;

  function submit(answer: string) {
    if (locked || sent.current) return;
    sent.current = true;
    setChoice(answer);
    emitSubmitAnswer(q, answer);
  }

  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setQuestion(null), q.kind === 'chest' ? 2100 : 3100);
    return () => window.clearTimeout(timer);
  }, [result, setQuestion, q.kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (result && e.key === 'Enter') setQuestion(null);
      if (!result && q.kind === 'chest' && e.key === 'Escape') submit('');
      const answer = q.options?.[Number(e.key) - 1];
      if (answer) submit(answer);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="overlay-stage">
      <section role="dialog" aria-modal="true" aria-label={q.kind === 'chest' ? 'Pregunta del cofre' : 'Duelo de preguntas'} className="duel">
        {q.kind === 'chest' ? (
          <header className="chest-heading" data-rare={q.rare}>
            <Box size={36}/>
            <div><b>{q.rare ? 'Cofre violeta' : 'Cofre dorado'}</b>
              <span>{result ? 'Desafío de botín' : rewardText(q.reward)}</span>
            </div>
            {!result && <button disabled={locked} onClick={() => submit('')}>Dejar cofre</button>}
          </header>
        ) : (
          <header className="versus">
            <div><b>Tú</b><span><Heart /> {hud.hp} <Shield /> {hud.shield}</span></div>
            <strong><Swords /> VS</strong>
            <div><b>{q.rival}</b><span><Heart /> {Math.max(0, q.rivalHp - (hit ? hit.damage - hit.absorbed : 0))}
              <Shield /> {Math.max(0, q.rivalShield - (hit?.absorbed ?? 0))}</span></div>
          </header>
        )}
        <div className="duel-clock"><div style={{ width: (100 * left / q.timeLimit) + '%', background: left <= 3 ? '#ff646c' : '#3de5ff' }} /></div>
        <div className="duel-content">
          <div className="duel-meta">
            <span>{q.topicName ? q.topicName + ' · Creada con Amazon Bedrock' : TOPIC_LABELS[q.category]}</span>
            {!result && <strong><Clock3 size={17} /> {Math.ceil(left)} s</strong>}
          </div>
          <h2>{q.questionText}</h2>
          {result ? (
            <div role="status" className="duel-result">
              <Outcome result={result}/>
              <p><strong>{result.correctAnswer}</strong> · {result.explanation}</p>
              <button className="action-gold" onClick={() => setQuestion(null)}>Continuar</button>
            </div>
          ) : (
            <>
              <div className="duel-options">
                {q.options?.map((opt, i) =>
                  <button key={i} disabled={locked} data-picked={choice === opt} onClick={() => submit(opt)}>
                    <kbd>{i + 1}</kbd><span>{opt}</span>
                  </button>)}
              </div>
              <p className="duel-tip" role="status">
                {missed ? 'Fallaste. Tu rival aún puede responder.' : left <= 0 ? 'Tiempo agotado' : choice !== null ?
                  'Respuesta enviada…' : q.kind === 'chest' ? 'Acierta para llevarte el botín. La tormenta sigue activa.' :
                  'El primer acierto causa ' + q.damage + ' de daño. Tienes un intento.'}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
