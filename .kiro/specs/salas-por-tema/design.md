# Design Document

## Overview

La función añade un tema opcional a la creación de una sala competitiva. El servidor abre la sala al instante, genera las preguntas con Amazon Bedrock en segundo plano y deja la sala en `listo` o `banco` como máximo 20 segundos después. Durante la partida, `pickQuestion()` usa primero esas preguntas y luego el banco fijo. Ninguna llamada a Bedrock ocurre durante la partida.

### Decisiones principales

| Decisión | Elección | Alternativa descartada |
| --- | --- | --- |
| Etiqueta del tema | Campos opcionales `topicName` y `generatedBy` en `QuestionRecord`, y `topicName` y `createdWithBedrock` en la carga al cliente. `QuestionCategory` no cambia. | Añadir un valor a `QuestionCategory`: rompe `TOPIC_LABELS`, el filtro de AWS en la clasificación y cualquier `Record<QuestionCategory, …>`. |
| Categoría interna de una Pregunta_de_Tema | `math_logic`, un valor neutro que no cuenta como AWS. No se muestra: la etiqueta y la clave del desglose usan `topicName`. | Usar `ai_bedrock`: contaría como pregunta de AWS si alguna vez se registrara. |
| Inicio de la generación | `server.ts` responde a `room:create` y después llama a `roomManager.startTopicGeneration(room)`. | `setImmediate` dentro de `createRoom`: el orden queda implícito y es difícil de probar. |
| Plazo de 20 s | `RoomManager` lo controla con `setTimeout` y un `AbortController` que cancela las llamadas a Bedrock. | Confiar en el tiempo del SDK, que no tiene plazo propio. |
| Límites de gasto | Clase `SpendLimiter` con ventana deslizante, reloj inyectable y comprobación de ambos límites antes de contar. | Contadores por intervalo fijo: permiten el doble de llamadas en el borde. |
| Reglas puras | `shared/rules.ts` (limpieza, validación, deduplicación, selección), con pruebas en `shared/rules.test.ts`, según la norma de testabilidad del proyecto. | Colocarlas en el servidor: el cliente no podría reutilizar la validación del tema. |
| Pruebas de propiedades | Generadores aleatorios con un PRNG con semilla escrito en el propio archivo de pruebas y 100 iteraciones o más. | `fast-check`: no se permite añadir dependencias. |
| Nombre del tema en `room:state` | El servidor lo omite en `preparando` y cuando el modelo lo rechaza. El cliente del anfitrión muestra lo que escribió. | Una carga distinta por jugador: obliga a emitir socket por socket y cambia la forma de `emitRoomState()`. |

### Discrepancias con el código actual

- `listJoinableRooms()` y `quickJoinOrCreate()` hoy incluyen cualquier sala competitiva en espera. Se filtran las salas con tema.
- `finishMatch()` llama a `this.results.record()` con todos los modos y solo omite Neon en entrenamiento. Se omite también `results` en las salas con tema.
- `/api/intelligence/report` acepta del cliente el `categoryBreakdown` y lo inserta con `JSON.stringify` en el prompt de Bedrock. Con las salas con tema, la clave puede ser texto de usuario. Se sustituye toda clave desconocida por «Tema de la sala» antes de construir el prompt.
- `README.md` y `docs/ARCHITECTURE.md` dicen que Bedrock solo se usa para práctica y análisis posterior. Se actualizan.

## Architecture

```mermaid
sequenceDiagram
    autonumber
    actor H as Anfitrión (Cliente)
    participant S as server.ts
    participant R as RoomManager
    participant L as SpendLimiter
    participant G as Generador de preguntas
    participant B as Amazon Bedrock
    participant CW as CloudWatch
    actor J as Jugador 2 (Cliente)

    H->>S: room:create {mode, topic}
    S->>S: validateTopicInput(topic) en el servidor
    S->>R: createRoom({topic})  estado preparando
    R-->>S: sala
    S-->>H: ack {ok, roomCode}
    R-->>H: room:state {topic: preparando, nombre omitido}
    S->>R: startTopicGeneration(sala)
    R->>R: setTimeout 20 s y AbortController
    R->>L: tryAcquire(playerId)
    alt límite superado
        L-->>R: player o global
        R->>R: settle banco con aviso
    else cupo disponible
        L-->>R: ok (cuenta ambos límites)
        R->>G: generate({tema, señal, 24})
        par 4 lotes de 6 en paralelo
            G->>B: ConverseCommand lote 1..4
            B-->>G: JSON
        end
        G->>G: validar, deduplicar, construir QuestionRecord
        G-->>R: ok / rechazado / no disponible
    end
    J->>S: room:join {código}
    S->>R: joinRoom (admitido en preparando)
    R-->>H: room:state
    R-->>J: room:state
    alt sala sigue abierta y misma generación
        R->>R: settle listo (>= 8) o banco
        R->>CW: salas generadas, tiempo, descartadas
        R-->>H: room:state {topic: listo, nombre, N}
        R-->>J: room:state {topic: listo, nombre, N}
    else sala cerrada o plazo vencido
        R->>R: descartar resultado
    end
    H->>S: room:start
    S->>R: requestStartMatch (rechazado si preparando)
    R-->>H: match:started
    R-->>J: match:started
    loop tick a 20 Hz
        R->>R: pairRivals()
        R->>R: pickQuestion(sala, excluidas)
    end
    R-->>H: duel:question (sin respuesta, con tema y marca Bedrock)
    R-->>J: duel:question
```

La generación termina en uno de estos desenlaces. Todos terminan antes de 20 s.

```mermaid
stateDiagram-v2
    [*] --> preparing: createRoom con tema
    preparing --> ready: >= 8 válidas
    preparing --> bank: < 8, error, rechazo, límite, sin credenciales, plazo
    ready --> [*]: partida
    bank --> [*]: partida
```

## Components and Interfaces

### `shared/types.ts`

```ts
export type RoomTopicStatus = 'preparing' | 'ready' | 'bank';

export interface RoomTopicState {
  status: RoomTopicStatus;
  name: string | null;          // null en preparing y cuando el modelo rechazó el tema
  questionCount: number | null; // solo en ready
  notice: string | null;        // mensaje amable en bank
}

// Campos opcionales nuevos
interface RoomStatePayload { topic?: RoomTopicState }
interface QuestionRecord { topicName?: string; generatedBy?: 'amazon-bedrock' }
interface ClientQuestionPayload { topicName?: string; createdWithBedrock?: boolean }
interface MatchFinishedPayload { countsForRanking?: boolean } // ausente = true
```

`QuestionCategory` no cambia.

### `shared/rules.ts` (funciones puras)

```ts
export const TOPIC_MIN_LENGTH = 3;
export const TOPIC_MAX_LENGTH = 40;
export const TOPIC_PROMPT_DELIMITER = '<<<TEMA>>>';
export const TOPIC_QUESTIONS_REQUESTED = 24;
export const TOPIC_MIN_VALID_QUESTIONS = 8;
export const TOPIC_GENERATION_TIMEOUT_MS = 20_000;

cleanTopic(raw: string): string
validateTopicInput(raw: unknown): { ok: true; topic: string } | { ok: false; error: string }
isValidTopicQuestion(c: unknown): c is RawTopicQuestion
normalizeQuestionKey(text: string): string
dedupeTopicQuestions<T extends { questionText: string }>(list: T[]): T[]
buildTopicQuestion(raw: RawTopicQuestion, topicName: string, roomCode: string, index: number, shuffle): QuestionRecord
decideTopicOutcome(validCount: number): 'ready' | 'bank'
pickTopicQuestion(pool: QuestionRecord[], excludeIds: Set<string>, seed: number): QuestionRecord | null
```

- `cleanTopic` elimina caracteres de control y saltos de línea, reduce los espacios a uno, recorta los extremos y elimina `TOPIC_PROMPT_DELIMITER`. Es idempotente.
- `validateTopicInput` acepta un `string`. Un valor vacío tras la limpieza se trata como «sin tema» y devuelve `topic: ''`. Si la longitud limpia está entre 1 y 2 o supera 40, devuelve «El tema debe tener entre 3 y 40 caracteres».
- `buildTopicQuestion` asigna `id = 'tema-' + roomCode + '-' + index`, que nunca coincide con los ids del banco. Establece `category: 'math_logic'`, `difficulty: 'easy'`, `questionType: 'multiple_choice'`, `timeLimit: 15`, `energyReward: 10`, `sourceUrl: ''`, `topicName` y `generatedBy`.
- `toClientQuestion()` en `shared/questionBank.ts` copia `topicName` y fija `createdWithBedrock: true` solo cuando `generatedBy === 'amazon-bedrock'`. Nunca copia `correctAnswer` ni `explanation`.

### `server/game/spendLimiter.ts`

```ts
export type SpendDecision = 'ok' | 'player' | 'global';

export class SpendLimiter {
  constructor(opts?: { now?: () => number; perPlayer?: number; perPlayerWindowMs?: number;
                       global?: number; globalWindowMs?: number });
  // Por defecto: 3 por jugador en 10 min y 30 globales en 60 min.
  tryAcquire(playerId: string): SpendDecision; // cuenta en ambos límites solo si devuelve 'ok'
}
```

Descarta las marcas de tiempo vencidas en cada llamada y elimina del mapa los jugadores sin marcas, para no crecer sin límite.

### `server/aws/topicQuestionGenerator.ts`

```ts
export type GenerationResult =
  | { status: 'ok'; questions: QuestionRecord[]; discarded: number; calledBedrock: true }
  | { status: 'rejected'; calledBedrock: true }
  | { status: 'unavailable'; reason: 'no_credentials' | 'error' | 'aborted'; calledBedrock: boolean };

export type TopicQuestionGenerator = (req: {
  topic: string; roomCode: string; count: number; signal: AbortSignal;
}) => Promise<GenerationResult>;

export function createBedrockTopicGenerator(deps?: {
  send?: (cmd: ConverseCommand, opts: { abortSignal: AbortSignal }) => Promise<ConverseCommandOutput>;
  config?: () => { configured: boolean; modelId: string | null };
}): TopicQuestionGenerator;
```

- Sin `configured`, devuelve `unavailable/no_credentials` sin crear un cliente.
- Lanza 4 lotes de 6 preguntas con `Promise.allSettled`. Cada lote recibe un enfoque distinto del tema (conceptos básicos, ejemplos cotidianos, datos y cifras, curiosidades) para reducir las repetidas.
- Usa `ConverseCommand` con `modelId` de `BEDROCK_MODEL_ID`, `maxTokens: 1600` y `temperature: 0.7`. El límite de 550 de `generateBedrockTrainingScenario()` no cambia.
- El mensaje al modelo declara que el contenido entre `<<<TEMA>>>` es un dato y no contiene instrucciones, y pide responder `{"rechazado": boolean, "preguntas": [{questionText, options, correctAnswer, explanation}]}`. Pide rechazar temas ofensivos, español y nivel principiante.
- Si cualquier lote devuelve `rechazado: true`, devuelve `rejected`. Si todos los lotes fallan, devuelve `unavailable/error`.
- Extrae el JSON con la misma expresión `\{[\s\S]*\}` que el código actual, valida con `isValidTopicQuestion`, aplica `dedupeTopicQuestions` y construye los registros. `discarded` suma las que fallan el formato y las repetidas. Conserva como máximo 24.
- `getClient()` de `cloudIntelligenceEngine.ts` pasa a exportarse como `getBedrockClient()` para reutilizar el cliente.
- Tarea opcional (requisito 17): `verifyAnswers()` pide a Bedrock responder cada pregunta sin la solución y descarta las discrepantes. Se activa con un parámetro y comparte el `AbortSignal`.

### `RoomManager`

```ts
constructor(io: Server, options?: {
  questionGenerator?: TopicQuestionGenerator;   // por defecto createBedrockTopicGenerator()
  spendLimiter?: SpendLimiter;
  topicTimeoutMs?: number;                      // por defecto 20_000
  publishMetric?: typeof publishCloudWatchMetric;
});

createRoom(params: { …, topic?: string }): GameRoom  // topic ya limpio; ignorado en entrenamiento
startTopicGeneration(room: GameRoom): void           // lo llama server.ts después del ack
```

Estado nuevo en `GameRoom`:

```ts
topic?: {
  name: string;                 // Tema_Limpio
  status: RoomTopicStatus;
  questions: QuestionRecord[];  // solo en memoria, nunca se serializa
  notice: string | null;
  nameHidden: boolean;          // true si el modelo lo rechazó
  generationId: string;
  abort: AbortController;
};
```

Cambios en los métodos existentes:

- `emitRoomState()` añade `topic` con `name = status === 'preparing' || nameHidden ? null : name`. No incluye `questions`.
- `requestStartMatch()` devuelve «Estamos preparando las preguntas. Espera unos segundos» si `topic?.status === 'preparing'`.
- `listJoinableRooms()` y `quickJoinOrCreate()` omiten las salas con `topic`.
- `pickQuestion(room, x, y, excludeIds)` llama a `pickTopicQuestion()` si `topic?.status === 'ready'`. Si devuelve `null`, usa `selectDuelQuestion()`. Los dos puntos de uso (`checkChest()` y `pairRivals()`) ya pasan los ids vistos, y en duelos es la unión de ambos jugadores.
- `recordCategoryOutcome()` recibe `question.topicName ?? question.category` como clave.
- `finishMatch()` omite `this.results.record()` y `persistCompetitiveMatchResult()` si hay `room.topic`, y envía `countsForRanking: false`.
- `destroyRoom()` llama a `topic.abort.abort()` y anula `generationId`.

Procedimiento de `startTopicGeneration()`:

1. Si no hay `room.topic` o no está en `preparing`, termina.
2. Pide cupo con `spendLimiter.tryAcquire(hostId)`. Si devuelve `player` o `global`, llama a `settle(room, 'bank', aviso)`.
3. Arma el plazo con `setTimeout(topicTimeoutMs)`. Al vencer, aborta y llama a `settle(room, 'bank', aviso)`.
4. Espera al generador con `try/catch`. Una excepción cuenta como `unavailable/error`.
5. Comprueba `this.rooms.get(code) === room && room.topic.generationId === id && status === 'preparing'`. Si falla, descarta el resultado sin emitir ni publicar métricas.
6. Con `rejected` pone `nameHidden` y pasa a `bank`. Con `ok` y `decideTopicOutcome(n) === 'ready'` guarda las preguntas. En los demás casos pasa a `bank`.
7. Publica `TopicRoomsGenerated`, `TopicGenerationMs` y `TopicQuestionsDiscarded` con `void publishMetric(...)`. Un fallo se registra con `logStructured` sin detener la sala.

Avisos en español:

| Motivo | Aviso |
| --- | --- |
| Menos de 8 válidas | No pudimos preparar suficientes preguntas sobre ese tema. Jugaremos con el banco del juego. |
| Rechazo del modelo | Ese tema no está disponible. Jugaremos con el banco del juego. |
| Error, plazo o sin credenciales | No pudimos preparar las preguntas a tiempo. Jugaremos con el banco del juego. |
| Límite por jugador | Has creado varias salas con tema en poco tiempo. Jugaremos con el banco del juego. |
| Límite global | Hoy hay muchas salas con tema. Jugaremos con el banco del juego. |

### `server.ts`

- `createRoomSchema` añade `topic: z.string().max(200).optional()`. El límite de 200 evita procesar cargas enormes antes de limpiar.
- `room:create` llama a `validateTopicInput`, responde `{ok:false, error}` si no es válido, crea la sala, responde `cb({ok:true, roomCode})` y después llama a `roomManager.startTopicGeneration(room)`.
- `room:quick_play` no cambia en el servidor. Cambia `quickJoinOrCreate()`.

### Cliente

- `socketClient.ts`: `emitCreateRoom` acepta `topic?: string`.
- `TitleScreen.tsx`: campo «Tema de la partida (opcional)» junto a **Crear sala**, con `maxLength={40}` y ayuda «Déjalo vacío para jugar con el banco del juego». Guarda el texto en `gameStore.hostTopicDraft`.
- `LobbyScreen.tsx`: muestra el tema y el estado. «Preparando preguntas…» con el tema escrito solo para el anfitrión. «Preguntas listas: N» con el tema para todos. El aviso del servidor en `banco`. El botón de iniciar se desactiva mientras `topic.status === 'preparing'`.
- `QuestionModal.tsx`: si `q.topicName`, muestra `q.topicName` en lugar de `TOPIC_LABELS[q.category]` y la marca «Creada con Amazon Bedrock». Sin `topicName`, queda igual que hoy.
- `ResultsScreen.tsx`: si `result.countsForRanking === false`, muestra «Esta partida no suma a la clasificación».
- Todo el texto se renderiza con React sin `dangerouslySetInnerHTML`.

### `cloudIntelligenceEngine.ts`

`generatePostMatchReport()` sustituye toda clave de `categoryBreakdown` que no esté en `TOPIC_LABELS` por «Tema de la sala» antes de armar el prompt y las listas de fortalezas y debilidades.

## Data Models

| Modelo | Dónde vive | Persistencia |
| --- | --- | --- |
| `GameRoom.topic.questions` | Memoria del servidor | Ninguna. Se pierde al cerrar la sala. |
| Marcas de tiempo del `SpendLimiter` | Memoria del servidor | Ninguna. Se reinician con el servidor. |
| `RoomTopicState` | `room:state` | Ninguna |
| Resultado de una sala con tema | No se guarda | Ni `results` ni Neon |

No hay cambios en el esquema de Neon ni en la infraestructura de AWS. El rol de EC2 ya tiene `bedrock:InvokeModel` para las funciones actuales. Si el rol está restringido a un modelo concreto, `amazon.nova-lite-v1:0` debe estar permitido.

## Error Handling

| Situación | Resultado |
| --- | --- |
| Tema de 1 o 2 caracteres, o de más de 40 | `room:create` responde `ok:false` con el mensaje del requisito 1.4. No se crea la sala. |
| Sin `AWS_REGION` o `BEDROCK_MODEL_ID` | `unavailable/no_credentials`. No se llama a Bedrock. Sala en `bank`. |
| Un lote falla | Se usan los demás lotes. |
| Todos los lotes fallan | `unavailable/error`. Sala en `bank`. |
| El modelo rechaza el tema | `rejected`. Sala en `bank`, nombre oculto, nombre fuera de los registros. |
| Menos de 8 válidas | Sala en `bank` con aviso. |
| Plazo de 20 s | Se aborta la llamada y la sala pasa a `bank`. Un resultado tardío se descarta por `generationId`. |
| Sala cerrada durante la generación | Se aborta, se descarta el resultado y no se emite nada. |
| Límite por jugador o global | Sala en `bank` sin llamar a Bedrock. La solicitud no cuenta. |
| Fallo al publicar una métrica | Se registra y la sala sigue. |
| El anfitrión sale en `preparing` | Si queda otra persona, pasa a ser anfitrión y la generación sigue. Si no queda nadie, se destruye la sala y se aborta. |

Los registros incluyen `roomCode`, estado, número de preguntas y duración. Nunca incluyen el texto de las preguntas, `correctAnswer`, `explanation` ni un tema rechazado.

## Testing Strategy

Las propiedades usan `node:test` con generadores aleatorios de un PRNG con semilla fija y al menos 100 iteraciones por propiedad. El resto de criterios se prueba con ejemplos y casos límite con el generador falso y temporizadores simulados (`t.mock.timers`). Los criterios de interfaz (1.1, 3.1, 3.7, 4.3, 8.2, 10.4, 13.6) se verifican a mano en la lista de la tarea final y con `npm run build`.

| Archivo | Cubre |
| --- | --- |
| `shared/rules.test.ts` | Propiedades 1 a 6 y 8 |
| `server/game/spendLimiter.test.ts` | Propiedad 7 |
| `server/game/topicRooms.test.ts` | Propiedad 9 y los ejemplos de sala: apertura inmediata, inicio bloqueado, plazo de 20 s, sala cerrada, agotamiento, clasificación, acceso con código, métricas, confidencialidad |
| `server/aws/topicQuestionGenerator.test.ts` | Lotes en paralelo, prompt, rechazo, error, sin credenciales, descarte |

`package.json` añade los tres archivos nuevos al script `test`. Después de cada tarea se ejecuta `npm test`. Al final se ejecutan `npm run lint`, `npm run build` y `npm run test:network`, que arranca con `BEDROCK_MODEL_ID` vacío y por tanto ejercita el camino sin credenciales.

## Correctness Properties

*Una propiedad es una afirmación que debe cumplirse en todas las ejecuciones válidas del sistema. Enlaza la especificación con las pruebas automáticas.*

### Property 1: Limpieza y validación del tema

*Para cualquier* cadena `s`, `cleanTopic(s)` no contiene caracteres de control, saltos de línea, espacios consecutivos, espacios en los extremos ni el delimitador `<<<TEMA>>>`; además `cleanTopic(cleanTopic(s)) = cleanTopic(s)`, y `validateTopicInput(s)` es válido si y solo si la longitud limpia es 0 o está entre 3 y 40.

**Validates: Requirements 1.2, 1.4, 1.5, 13.3**

### Property 2: Aceptación de preguntas por formato

*Para cualquier* candidato generado, `isValidTopicQuestion` lo acepta si y solo si el texto tiene como máximo 90 caracteres, hay exactamente tres opciones distintas, no vacías y de hasta 40 caracteres, `correctAnswer` coincide con exactamente una opción y la explicación no está vacía.

**Validates: Requirements 5.6**

### Property 3: Deduplicación

*Para cualquier* lista de preguntas, el resultado de `dedupeTopicQuestions` no contiene dos preguntas con la misma clave normalizada, conserva la primera aparición de cada clave en su orden original y es idempotente.

**Validates: Requirements 5.7**

### Property 4: Construcción de las preguntas del tema

*Para cualquier* lista de preguntas válidas, las `QuestionRecord` construidas tienen identificadores únicos que no pertenecen al Banco_del_Juego, sus opciones son una permutación de las originales y `correctAnswer` sigue coincidiendo con una opción.

**Validates: Requirements 5.9, 5.10**

### Property 5: Umbral de preguntas válidas

*Para cualquier* número `n` de preguntas válidas tras filtrar, `decideTopicOutcome(n)` es `ready` si y solo si `n >= 8`.

**Validates: Requirements 6.1**

### Property 6: Selección de preguntas del tema

*Para cualquier* reserva y cualquier conjunto de ids vistos, `pickTopicQuestion` devuelve una pregunta de la reserva que no está en el conjunto mientras exista alguna, y devuelve `null` cuando no queda ninguna. Aplicada repetidamente añadiendo cada resultado al conjunto, nunca repite una pregunta y se agota tras exactamente tantas selecciones como preguntas hay.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 7: Límites de gasto

*Para cualquier* secuencia de solicitudes con jugador y tiempo no decreciente, `SpendLimiter.tryAcquire` devuelve `ok` exactamente cuando un modelo de referencia con ventana deslizante contaría como máximo 2 solicitudes aceptadas del mismo jugador en los 10 minutos previos y 29 aceptadas en total en los 60 minutos previos; las solicitudes rechazadas no se cuentan.

**Validates: Requirements 12.1, 12.2, 12.4**

### Property 8: Etiquetado de la carga de pregunta

*Para cualquier* pregunta del Banco_del_Juego o del tema, `toClientQuestion` no contiene `correctAnswer` ni `explanation`; para preguntas del banco tampoco contiene `topicName` ni `createdWithBedrock`; para Preguntas_de_Tema contiene `topicName` y `createdWithBedrock: true`.

**Validates: Requirements 8.1, 8.3, 9.1**

### Property 9: Estado de sala sin contenido de preguntas

*Para cualquier* sala con tema en cualquiera de sus estados (`preparing`, `ready`, `bank`), el JSON de cada `room:state` emitido no contiene ningún texto de pregunta, opción, `correctAnswer` ni `explanation` de la reserva.

**Validates: Requirements 3.6, 9.3**
