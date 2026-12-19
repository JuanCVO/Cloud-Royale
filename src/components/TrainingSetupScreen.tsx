import { TOPIC_LABELS } from '../../shared/rules';
import { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { QuestionCategory } from '../../shared/types';
import { useGameStore } from '../store/gameStore';
import { emitCreateRoom, getApiUrl } from '../net/socketClient';

interface TrainingChallenge {
  generatedBy: 'amazon-bedrock' | 'validated-bank';
  modelId: string | null;
  category: string;
  scenario: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  certificationDomain: string;
}

const TOPICS: { id: QuestionCategory | 'architecture_scenario'; label: string }[] = [
  { id: 'architecture_scenario', label: 'Nube y tecnología' },
  ...(Object.keys(TOPIC_LABELS) as QuestionCategory[]).map(id => ({ id, label: TOPIC_LABELS[id] })),
];

export function TrainingSetupScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const selectedSkinId = useGameStore((s) => s.selectedSkinId);
  const authToken = useGameStore((s) => s.authToken);

  const [botCount, setBotCount] = useState(5);
  const [launching, setLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cloud Intelligence Engine Training Lab state
  const [topic, setTopic] = useState<QuestionCategory | 'architecture_scenario'>(
    'architecture_scenario'
  );
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [challenge, setChallenge] = useState<TrainingChallenge | null>(null);
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);

  const handleLaunchArena = async () => {
    setErrorMsg(null);
    setLaunching(true);
    const res = await emitCreateRoom({
      mode: 'training',
      botCount,
      skinId: selectedSkinId,
    });
    setLaunching(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo iniciar la arena de entrenamiento.');
    }
  };

  const handleGenerateChallenge = async () => {
    if (!authToken) return;
    setErrorMsg(null);
    setChallenge(null);
    setLoadingChallenge(true);
    setChosenOpt(null);
    try {
      const res = await fetch(getApiUrl('/api/intelligence/training-scenario'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ topic }),
      });
      const data = await res.json();
      if (res.ok && data.challenge) {
        setChallenge(data.challenge);
      } else throw new Error();
    } catch {
      setErrorMsg('No se pudo generar el escenario de entrenamiento.');
    } finally {
      setLoadingChallenge(false);
    }
  };

  return (
    <main className="sub-screen custom-scrollbar">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
          <button
            type="button"
            onClick={() => setScreen('title')}
            aria-label="Volver al menú principal"
            className="p-2 rounded-lg bg-[#0E172A] border border-slate-700 text-slate-300 hover:text-white hover:border-[#00F5FF] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Centro de Entrenamiento · Sector Zero
            </h1>
            <p className="text-xs font-mono-tech text-slate-400">
              Practica contra bots o repasa preguntas por tema. Aquí puedes jugar sin afectar la clasificación.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Playable Sector Zero Training Arena */}
          <section className="rounded-xl bg-[#0C1426] border border-[#22C55E]/40 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Bot className="w-6 h-6 text-[#22C55E]" />
                <h2 className="font-display text-xl font-bold text-white">
                  Duelo contra bots
                </h2>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Acierta las preguntas de los cofres para recuperar vida, escudo y energía. Acércate a un rival para iniciar un duelo. El primero que acierte le hará daño al otro. Sobrevive hasta el final.
              </p>

              <div className="pt-2">
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="bot-count-slider" className="font-medium text-slate-200">
                    Rivales
                  </label>
                  <span className="font-mono-tech text-[#22C55E] font-bold">
                    {botCount} {botCount === 1 ? 'bot' : 'bots'}
                  </span>
                </div>
                <input
                  id="bot-count-slider"
                  type="range"
                  min={1}
                  max={7}
                  value={botCount}
                  onChange={(e) => setBotCount(Number(e.target.value))}
                  className="w-full accent-[#22C55E] cursor-pointer"
                />
              </div>

              {errorMsg && <p className="text-xs text-[#EF4444]">{errorMsg}</p>}
            </div>

            <button
              type="button"
              data-start="true"
              disabled={launching}
              onClick={handleLaunchArena}
              className="w-full py-3.5 px-5 rounded-lg bg-[#22C55E] hover:bg-[#4ADE80] text-[#080D19] font-display font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Play className="w-5 h-5" />
              <span>{launching ? 'ENTRANDO…' : 'ENTRAR A LA ARENA'}</span>
            </button>
          </section>

          {/* Card 2: Cloud Intelligence Engine (Amazon Bedrock Certification Lab) */}
          <section className="rounded-xl bg-[#0C1426] border border-[#8B5CF6]/40 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <BrainCircuit className="w-6 h-6 text-[#8B5CF6]" />
                <span>Práctica por tema</span>
              </h2>
              <span className="text-[11px] font-mono-tech text-[#C4B5FD]">
                TRIVIA AWS
              </span>
            </div>

            <p className="text-sm text-slate-300">
              Elige un tema y resuelve una pregunta. Después de responder verás la explicación.
            </p>

            <div className="flex flex-col gap-2.5">
              <select
                aria-label="Tema del escenario de entrenamiento"
                value={topic}
                disabled={loadingChallenge}
                onChange={(e) => { setTopic(e.target.value as QuestionCategory | 'architecture_scenario'); setChallenge(null); }}
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#080D19] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loadingChallenge}
                onClick={handleGenerateChallenge}
                className="px-4 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#A78BFA] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{loadingChallenge ? 'Generando...' : 'Nueva pregunta'}</span>
              </button>
            </div>

            {challenge && (
              <div className="p-4 rounded-lg bg-[#080D19] border border-slate-800 space-y-3 text-sm">
                <div className="flex items-center justify-between text-xs font-mono-tech text-slate-400">
                  <span>{challenge.certificationDomain}</span>
                  <span className="text-[#C4B5FD]">
                    {challenge.generatedBy === 'amazon-bedrock'
                      ? 'Amazon Bedrock'
                      : 'Banco de preguntas'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{challenge.scenario}</p>
                <p className="font-semibold text-white">{challenge.questionText}</p>
                <div className="space-y-2">
                  {challenge.options.map((opt) => {
                    const isPicked = chosenOpt === opt;
                    const isRight = opt === challenge.correctAnswer;
                    let cls =
                      'bg-[#0E172A] border-slate-700 text-slate-200 hover:border-[#8B5CF6]';
                    if (chosenOpt) {
                      if (isRight) cls = 'bg-[#22C55E]/15 border-[#22C55E] text-white';
                      else if (isPicked) cls = 'bg-[#EF4444]/15 border-[#EF4444] text-white';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(chosenOpt)}
                        onClick={() => setChosenOpt(opt)}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {chosenOpt && (
                  <div className="pt-2 border-t border-slate-800 flex items-start gap-2 text-xs text-slate-300">
                    {chosenOpt === challenge.correctAnswer ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                    )}
                    <span>{challenge.explanation}</span>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
