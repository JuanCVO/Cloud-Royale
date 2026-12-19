import { TOPIC_LABELS } from '../../shared/rules';
import { shuffleOptions, VALIDATED_QUESTION_BANK } from '../../shared/questionBank';
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import type {
  MatchPlayerResult,
  PostMatchIntelligenceReport,
  QuestionCategory,
} from '../../shared/types';
import { logStructured, publishCloudWatchMetric } from './cloudwatch';

export interface BedrockTrainingChallenge {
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

const CATEGORY_LABELS: Record<string, string> = TOPIC_LABELS;

let bedrockClient: BedrockRuntimeClient | null = null;

export function getBedrockConfig(): {
  configured: boolean;
  region: string | null;
  modelId: string | null;
} {
  const region = process.env.AWS_REGION?.trim() || null;
  const modelId = process.env.BEDROCK_MODEL_ID?.trim() || null;
  return {
    configured: Boolean(region && modelId),
    region,
    modelId,
  };
}

function getClient(): BedrockRuntimeClient | null {
  const cfg = getBedrockConfig();
  if (!cfg.configured || !cfg.region) return null;
  if (!bedrockClient) {
    bedrockClient = new BedrockRuntimeClient({ region: cfg.region });
  }
  return bedrockClient;
}

/** Shared Bedrock client (null when AWS_REGION or BEDROCK_MODEL_ID are missing). */
export function getBedrockClient(): BedrockRuntimeClient | null {
  return getClient();
}

const ROOM_TOPIC_LABEL = 'Tema de la sala';

/**
 * Replaces every key outside TOPIC_LABELS (e.g. user-written room topics) with a
 * fixed label, merging counts, so user text never reaches the Bedrock prompt.
 */
function sanitizeCategoryBreakdown(
  breakdown: MatchPlayerResult['categoryBreakdown'] | undefined
): Record<string, { correct: number; total: number }> {
  const out: Record<string, { correct: number; total: number }> = {};
  for (const [key, value] of Object.entries(breakdown || {})) {
    const safeKey = Object.prototype.hasOwnProperty.call(TOPIC_LABELS, key) ? key : ROOM_TOPIC_LABEL;
    const prev = out[safeKey] ?? { correct: 0, total: 0 };
    out[safeKey] = {
      correct: prev.correct + (value?.correct ?? 0),
      total: prev.total + (value?.total ?? 0),
    };
  }
  return out;
}

/**
 * Cloud Intelligence Engine:
 * Uses Amazon Bedrock via AWS SDK v3 for post-match reports, training scenarios,
 * and learning paths. Never called in the real-time competitive answer loop.
 */
export async function generatePostMatchReport(
  playerResult: MatchPlayerResult
): Promise<PostMatchIntelligenceReport> {
  const cfg = getBedrockConfig();
  const client = getClient();

  const safeBreakdown = sanitizeCategoryBreakdown(playerResult.categoryBreakdown);
  const breakdownEntries = Object.entries(safeBreakdown);
  const strongCats = breakdownEntries
    .filter(([, v]) => v.total > 0 && v.correct / v.total >= 0.7)
    .map(([k]) => CATEGORY_LABELS[k] || k);
  const weakCats = breakdownEntries
    .filter(([, v]) => v.total > 0 && v.correct / v.total < 0.7)
    .map(([k]) => CATEGORY_LABELS[k] || k);

  if (client && cfg.modelId) {
    const started = Date.now();
    try {
      const prompt = [
        'Eres el Cloud Intelligence Engine de Cloud Royale: The Last Architect.',
        'Analiza el rendimiento de un jugador tras una partida y devuelve EXCLUSIVAMENTE un objeto JSON válido con las claves:',
        '{"summary": string, "strengths": string[], "weaknesses": string[], "recommendedPath": string[], "certificationTip": string}',
        `Datos del jugador: Posición #${playerResult.finalPosition}, Eliminaciones: ${playerResult.kills}, Puntaje: ${playerResult.score}, Correctas: ${playerResult.correctAnswers}, Incorrectas: ${playerResult.incorrectAnswers}, Precisión: ${playerResult.accuracy}%, Supervivencia: ${playerResult.survivalTimeSec}s.`,
        `Desglose por categoría: ${JSON.stringify(safeBreakdown)}.`,
        'Responde en español técnico claro, conciso y accionable para certificaciones AWS (Cloud Practitioner / Solutions Architect).',
      ].join('\n');

      const response = await client.send(
        new ConverseCommand({
          modelId: cfg.modelId,
          messages: [{ role: 'user', content: [{ text: prompt }] }],
          inferenceConfig: { maxTokens: 550, temperature: 0.35 },
        })
      );

      const text =
        response.output?.message?.content
          ?.map((block) => ('text' in block ? block.text : ''))
          .join('') || '';

      await publishCloudWatchMetric('BedrockRequests', 1, 'Count');
      await publishCloudWatchMetric('BedrockLatencyMs', Date.now() - started, 'Milliseconds');

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Partial<PostMatchIntelligenceReport>;
        if (parsed.summary && Array.isArray(parsed.recommendedPath)) {
          return {
            generatedBy: 'amazon-bedrock',
            modelId: cfg.modelId,
            summary: parsed.summary,
            strengths: parsed.strengths?.length ? parsed.strengths : strongCats,
            weaknesses: parsed.weaknesses?.length ? parsed.weaknesses : weakCats,
            recommendedPath: parsed.recommendedPath,
            certificationTip:
              parsed.certificationTip ||
              'Refuerza AWS Well-Architected Framework y el principio de mínimo privilegio en IAM.',
          };
        }
      }
    } catch (err) {
      logStructured('warn', 'bedrock_report_fallback', {
        modelId: cfg.modelId,
        region: cfg.region,
        message: err instanceof Error ? err.message : 'Bedrock invocation failed',
      });
      await publishCloudWatchMetric('BedrockErrors', 1, 'Count');
    }
  }

  // Honest deterministic analysis when Amazon Bedrock is not yet configured in the environment
  return {
    generatedBy: 'deterministic-fallback',
    modelId: null,
    summary: `Finalizaste en posición #${playerResult.finalPosition} con ${playerResult.accuracy}% de precisión (${playerResult.correctAnswers} aciertos y ${playerResult.kills} eliminaciones).`,
    strengths:
      strongCats.length > 0
        ? strongCats
        : ['Sigue practicando para identificar tus temas más fuertes.'],
    weaknesses:
      weakCats.length > 0
        ? weakCats
        : ['Prueba más duelos para descubrir qué temas conviene repasar.'],
    recommendedPath: [
      'Practica preguntas sobre cómputo en AWS y compara tus tiempos de respuesta.',
      'Revisa arquitectura de Amazon Bedrock, Amazon Nova y RAG en Bedrock Lab.',
      'Fortalece seguridad con AWS IAM, Secrets Manager y CloudFront OAC en Security Fortress.',
    ],
    certificationTip:
      'Para AWS Certified Solutions Architect Associate, prioriza alta disponibilidad multi-AZ, mínimo privilegio en IAM y optimización de almacenamiento S3/Glacier.',
  };
}

export async function generateBedrockTrainingScenario(
  topic: QuestionCategory | 'architecture_scenario'
): Promise<BedrockTrainingChallenge> {
  const cfg = getBedrockConfig();
  const client = getClient();

  if (client && cfg.modelId) {
    try {
      const topicLabel =
        topic === 'architecture_scenario'
          ? 'La nube y sus usos cotidianos'
          : CATEGORY_LABELS[topic] || topic;

      const prompt = [
        'Escribe una pregunta fácil para un jugador principiante, en español. Usa una situación cotidiana, sin siglas complicadas ni conocimientos de certificación. Máximo 90 caracteres por pregunta, 40 por opción. Una sola respuesta correcta y una explicación breve.',
        `Tema: ${topicLabel}.`,
        'Devuelve EXCLUSIVAMENTE JSON válido con formato:',
        '{"scenario": string, "questionText": string, "options": [string, string, string], "correctAnswer": string, "explanation": string, "certificationDomain": string}',
        'Asegúrate de que correctAnswer coincida exactamente con una de las 3 opciones.',
      ].join('\n');

      const response = await client.send(
        new ConverseCommand({
          modelId: cfg.modelId,
          messages: [{ role: 'user', content: [{ text: prompt }] }],
          inferenceConfig: { maxTokens: 550, temperature: 0.5 },
        })
      );

      const text =
        response.output?.message?.content
          ?.map((block) => ('text' in block ? block.text : ''))
          .join('') || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Partial<BedrockTrainingChallenge>;
        if (
          parsed.questionText &&
          Array.isArray(parsed.options) &&
          parsed.questionText.length <= 90 &&
          parsed.options.length === 3 &&
          new Set(parsed.options).size === 3 &&
          parsed.options.every(opt => typeof opt === 'string' && opt.trim() && opt.length <= 40) &&
          parsed.correctAnswer &&
          parsed.options.includes(parsed.correctAnswer)
        ) {
          await publishCloudWatchMetric('BedrockTrainingChallenges', 1, 'Count');
          return {
            generatedBy: 'amazon-bedrock',
            modelId: cfg.modelId,
            category: topicLabel,
            scenario: parsed.scenario || 'Escenario de arquitectura cloud generado por Amazon Bedrock.',
            questionText: parsed.questionText,
            options: shuffleOptions(parsed.options),
            correctAnswer: parsed.correctAnswer,
            explanation: parsed.explanation || 'Revisar documentación oficial de AWS.',
            certificationDomain: parsed.certificationDomain || 'AWS Solutions Architect',
          };
        }
      }
    } catch (err) {
      logStructured('warn', 'bedrock_training_fallback', {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  const bank = VALIDATED_QUESTION_BANK.filter(q => q.validated && q.active && q.options &&
    (topic === 'architecture_scenario' ? ['aws_compute','aws_storage','networking','security'].includes(q.category) : topic === q.category));
  const q = bank[Math.floor(Math.random() * bank.length)] ?? VALIDATED_QUESTION_BANK[0];
  return {
    generatedBy: 'validated-bank', modelId: null, category: q.category,
    scenario: 'Elige una de las tres opciones.',
    questionText: q.questionText, options: shuffleOptions(q.options!), correctAnswer: q.correctAnswer,
    explanation: q.explanation, certificationDomain: CATEGORY_LABELS[q.category],
  };
}
