/**
 * AWS Lambda Function: Post-Match Academic Report & Statistics Processor
 * Invoked asynchronously after competitive matches finish (non-realtime workload).
 * Uses IAM Role permissions to access AWS Secrets Manager and Amazon Bedrock.
 */
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

export interface PostMatchEvent {
  matchId: string;
  playerId: string;
  username: string;
  finalPosition: number;
  kills: number;
  score: number;
  correctAnswers: number;
  incorrectAnswers: number;
  categoryBreakdown: Record<string, { correct: number; total: number }>;
}

export const handler = async (event: PostMatchEvent) => {
  const region = process.env.AWS_REGION || 'us-east-1';
  const modelId = process.env.BEDROCK_MODEL_ID;

  if (!modelId) {
    return {
      statusCode: 200,
      body: JSON.stringify({
        matchId: event.matchId,
        generatedBy: 'skipped-unconfigured',
        message: 'Set BEDROCK_MODEL_ID to generate AI post-match reports via Amazon Bedrock.',
      }),
    };
  }

  const client = new BedrockRuntimeClient({ region });
  const prompt = `Genera un informe técnico breve en español para el jugador ${event.username} (Posición #${event.finalPosition}, Puntaje ${event.score}, Desglose: ${JSON.stringify(event.categoryBreakdown)}). Incluye fortalezas, áreas de mejora y recomendación para certificaciones AWS.`;

  const res = await client.send(
    new ConverseCommand({
      modelId,
      messages: [{ role: 'user', content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens: 500, temperature: 0.35 },
    })
  );

  const reportText =
    res.output?.message?.content?.map((c) => ('text' in c ? c.text : '')).join('') || '';

  return {
    statusCode: 200,
    body: JSON.stringify({
      matchId: event.matchId,
      playerId: event.playerId,
      generatedBy: 'amazon-bedrock',
      modelId,
      reportText,
    }),
  };
};
