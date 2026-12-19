import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { ConverseCommand, ConverseCommandOutput } from '@aws-sdk/client-bedrock-runtime';
import { TOPIC_PROMPT_DELIMITER, decideTopicOutcome } from '../../shared/rules';
import { createBedrockTopicGenerator } from './topicQuestionGenerator';

const TOPIC = 'ciberseguridad';

function q(n: number | string, overrides: Record<string, unknown> = {}) {
  return {
    questionText: `Pregunta número ${n}`,
    options: [`A${n}`, `B${n}`, `C${n}`],
    correctAnswer: `A${n}`,
    explanation: 'Porque sí.',
    ...overrides,
  };
}

function reply(body: unknown): ConverseCommandOutput {
  return {
    output: { message: { role: 'assistant', content: [{ text: JSON.stringify(body) }] } },
  } as ConverseCommandOutput;
}

function batch(start: number, size = 6) {
  return reply({ rechazado: false, preguntas: Array.from({ length: size }, (_, i) => q(start + i)) });
}

function promptOf(cmd: ConverseCommand): string {
  const content = cmd.input.messages?.[0]?.content?.[0] as { text?: string } | undefined;
  return content?.text ?? '';
}

const configured = () => ({ configured: true, modelId: 'model-test' });
const request = (signal = new AbortController().signal) => ({ topic: TOPIC, roomCode: 'ABCD', count: 24, signal });

describe('createBedrockTopicGenerator', () => {
  const saved = { region: process.env.AWS_REGION, model: process.env.BEDROCK_MODEL_ID };
  beforeEach(() => {
    delete process.env.AWS_REGION;
    delete process.env.BEDROCK_MODEL_ID;
  });
  afterEach(() => {
    if (saved.region === undefined) delete process.env.AWS_REGION;
    else process.env.AWS_REGION = saved.region;
    if (saved.model === undefined) delete process.env.BEDROCK_MODEL_ID;
    else process.env.BEDROCK_MODEL_ID = saved.model;
  });

  it('launches 4 calls of 6 questions in parallel before any resolves', async () => {
    const commands: ConverseCommand[] = [];
    const releases: Array<() => void> = [];
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: cmd => {
        const idx = commands.push(cmd) - 1;
        return new Promise<ConverseCommandOutput>(resolve => {
          releases.push(() => resolve(batch(idx * 6)));
        });
      },
    });
    const pending = generator(request());
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(commands.length, 4, 'all four calls start before any response');
    for (const cmd of commands) {
      assert.match(promptOf(cmd), /escribe 6 preguntas/);
      assert.equal(cmd.input.inferenceConfig?.maxTokens, 1600);
    }
    releases.forEach(r => r());
    const result = await pending;
    assert.equal(result.status, 'ok');
    if (result.status === 'ok') {
      assert.equal(result.questions.length, 24);
      assert.equal(result.discarded, 0);
    }
  });

  it('uses the model from BEDROCK_MODEL_ID', async () => {
    process.env.AWS_REGION = 'us-east-1';
    process.env.BEDROCK_MODEL_ID = 'env-model-id';
    const models: Array<string | undefined> = [];
    const generator = createBedrockTopicGenerator({
      send: async cmd => {
        models.push(cmd.input.modelId);
        return batch(models.length * 10);
      },
    });
    const result = await generator(request());
    assert.equal(result.status, 'ok');
    assert.deepEqual(models, ['env-model-id', 'env-model-id', 'env-model-id', 'env-model-id']);
  });

  it('places the topic only between delimiters and declares it as data', async () => {
    const prompts: string[] = [];
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: async cmd => {
        prompts.push(promptOf(cmd));
        return batch(prompts.length * 10);
      },
    });
    await generator(request());
    assert.equal(prompts.length, 4);
    for (const prompt of prompts) {
      const wrapped = `${TOPIC_PROMPT_DELIMITER}${TOPIC}${TOPIC_PROMPT_DELIMITER}`;
      assert.equal(prompt.split(TOPIC).length - 1, 1, 'topic appears exactly once');
      assert.ok(prompt.includes(wrapped));
      assert.match(prompt, /DATO/);
      assert.match(prompt, /español/);
      assert.match(prompt, /principiantes/);
      assert.match(prompt, /ofensivo/);
    }
  });

  it('keeps the questions of successful batches when one batch fails or is malformed', async () => {
    let call = 0;
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: async () => {
        const n = call++;
        if (n === 0) throw new Error('throttled');
        if (n === 1) return { output: { message: { role: 'assistant', content: [{ text: 'no json' }] } } } as ConverseCommandOutput;
        return batch(n * 10);
      },
    });
    const result = await generator(request());
    assert.equal(result.status, 'ok');
    if (result.status === 'ok') assert.equal(result.questions.length, 12);
  });

  it('returns unavailable/error when every call rejects', async () => {
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: async () => {
        throw new Error('boom');
      },
    });
    const result = await generator(request());
    assert.deepEqual(result, { status: 'unavailable', reason: 'error', calledBedrock: true });
  });

  it('returns rejected when the model rejects the topic', async () => {
    let call = 0;
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: async () => (call++ === 2 ? reply({ rechazado: true, preguntas: [] }) : batch(call * 10)),
    });
    const result = await generator(request());
    assert.deepEqual(result, { status: 'rejected', calledBedrock: true });
  });

  it('returns unavailable/aborted when the signal aborts', async () => {
    const controller = new AbortController();
    const generator = createBedrockTopicGenerator({
      config: configured,
      send: async (_cmd, opts) => {
        controller.abort();
        assert.equal(opts.abortSignal, controller.signal);
        throw new Error('aborted');
      },
    });
    const result = await generator(request(controller.signal));
    assert.deepEqual(result, { status: 'unavailable', reason: 'aborted', calledBedrock: true });
  });

  it('without credentials makes no call and creates no client', async () => {
    let sent = 0;
    // No send dependency: the default sender would call getBedrockClient(), which must not happen.
    const noSend = createBedrockTopicGenerator({ config: () => ({ configured: false, modelId: null }) });
    assert.deepEqual(await noSend(request()), { status: 'unavailable', reason: 'no_credentials', calledBedrock: false });

    const withSend = createBedrockTopicGenerator({
      config: () => ({ configured: false, modelId: null }),
      send: async () => {
        sent++;
        return batch(0);
      },
    });
    assert.equal((await withSend(request())).status, 'unavailable');
    assert.equal(sent, 0);

    // Default config reads the environment (cleared in beforeEach).
    const envDefault = createBedrockTopicGenerator({
      send: async () => {
        sent++;
        return batch(0);
      },
    });
    assert.deepEqual(await envDefault(request()), { status: 'unavailable', reason: 'no_credentials', calledBedrock: false });
    assert.equal(sent, 0);
  });

  it('discards invalid-format and repeated questions and reports the count', async () => {
    const responses = [
      reply({
        rechazado: false,
        preguntas: [
          q(1),
          q(2, { options: ['x', 'y'] }), // 2 options
          q(3, { correctAnswer: 'no está' }), // answer not in options
          q(4, { questionText: 'x'.repeat(91) }), // too long
          q(5, { options: ['a', 'a', 'b'], correctAnswer: 'a' }), // duplicated options
          q(6, { explanation: '' }), // no explanation
        ],
      }),
      reply({ rechazado: false, preguntas: [q(1), q(7, { questionText: 'PREGUNTA número 1!' }), q(8)] }),
      batch(100, 0),
      reply({ rechazado: false, preguntas: 'not an array' }),
    ];
    let call = 0;
    const generator = createBedrockTopicGenerator({ config: configured, send: async () => responses[call++] });
    const result = await generator(request());
    assert.equal(result.status, 'ok');
    if (result.status === 'ok') {
      assert.equal(result.questions.length, 2);
      // 9 candidates: 5 invalid format + 2 repeats of question 1 are discarded.
      assert.equal(result.discarded, 7);
    }
  });

  describe('cross-verification', () => {
    const isVerify = (cmd: ConverseCommand) => promptOf(cmd).includes('"respuestas"');
    /** Answers for question ids 0..23 (question k has correct answer `A${k}`); `wrong` ids get a different option. */
    const verifyReply = (wrong: Set<number>, total = 24) =>
      reply({
        respuestas: Array.from({ length: total }, (_, id) => ({ id, answer: wrong.has(id) ? `B${id}` : `A${id}` })),
      });
    const verifyingGenerator = (verify: (cmd: ConverseCommand) => Promise<ConverseCommandOutput>) => {
      let call = 0;
      const verifyCalls: ConverseCommand[] = [];
      const generator = createBedrockTopicGenerator({
        config: configured,
        verifyAnswers: true,
        send: async cmd => {
          if (isVerify(cmd)) {
            verifyCalls.push(cmd);
            return verify(cmd);
          }
          return batch(call++ * 6);
        },
      });
      return { generator, verifyCalls };
    };

    it('keeps only the questions whose independent answer matches (17.2, 17.3)', async () => {
      const wrong = new Set([0, 5, 23]);
      const { generator, verifyCalls } = verifyingGenerator(async () => verifyReply(wrong));
      const result = await generator(request());
      assert.equal(verifyCalls.length, 1);
      assert.ok(!promptOf(verifyCalls[0]).includes('correctAnswer'), 'solution is not sent to the verifier');
      assert.equal(result.status, 'ok');
      if (result.status === 'ok') {
        assert.equal(result.questions.length, 21);
        assert.equal(result.discarded, 3);
        const texts = result.questions.map(x => x.questionText);
        for (const id of wrong) assert.ok(!texts.includes(`Pregunta número ${id}`));
        assert.equal(decideTopicOutcome(result.questions.length), 'ready');
      }
    });

    it('fewer than 8 surviving questions lead to the game bank (17.4)', async () => {
      const wrong = new Set(Array.from({ length: 20 }, (_, i) => i));
      const { generator } = verifyingGenerator(async () => verifyReply(wrong));
      const result = await generator(request());
      assert.equal(result.status, 'ok');
      if (result.status === 'ok') {
        assert.equal(result.questions.length, 4);
        assert.equal(result.discarded, 20);
        assert.equal(decideTopicOutcome(result.questions.length), 'bank');
      }
    });

    it('a verification that fails returns unavailable so the room uses the bank (17.5)', async () => {
      const { generator } = verifyingGenerator(async () => {
        throw new Error('throttled');
      });
      assert.deepEqual(await generator(request()), { status: 'unavailable', reason: 'error', calledBedrock: true });

      const { generator: garbled } = verifyingGenerator(async () => reply({ otra: 1 }));
      assert.deepEqual(await garbled(request()), { status: 'unavailable', reason: 'error', calledBedrock: true });
    });

    it('a verification that does not finish before the deadline is aborted (17.5)', async () => {
      const controller = new AbortController();
      const { generator } = verifyingGenerator(
        (_cmd) =>
          new Promise<ConverseCommandOutput>((_resolve, reject) => {
            controller.signal.addEventListener('abort', () => reject(new Error('aborted')));
            setTimeout(() => controller.abort(), 10);
          })
      );
      const result = await generator(request(controller.signal));
      assert.deepEqual(result, { status: 'unavailable', reason: 'aborted', calledBedrock: true });
    });

    it('does not call the verifier when verification is off', async () => {
      let verifyCalls = 0;
      let call = 0;
      const generator = createBedrockTopicGenerator({
        config: configured,
        send: async cmd => {
          if (isVerify(cmd)) verifyCalls++;
          return batch(call++ * 6);
        },
      });
      const result = await generator(request());
      assert.equal(result.status, 'ok');
      assert.equal(verifyCalls, 0);
    });
  });});
