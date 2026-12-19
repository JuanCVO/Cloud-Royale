# Implementation Plan: Salas por tema con Amazon Bedrock

## Overview

El plan avanza de las reglas puras al servidor y después al cliente. Cada tarea termina con `npm test` en verde. Las propiedades se prueban con `node:test` y un PRNG con semilla (sin añadir dependencias) y al menos 100 iteraciones. La verificación cruzada (requisito 17) queda como última tarea, separada, para poder omitirla.

## Tasks

- [x] 1. Tipos y reglas puras compartidas
  - [x] 1.1 Añadir los tipos opcionales a `shared/types.ts`
    - Añadir `RoomTopicStatus`, `RoomTopicState`, `topic?` en `RoomStatePayload`, `topicName?` y `generatedBy?` en `QuestionRecord`, `topicName?` y `createdWithBedrock?` en `ClientQuestionPayload` y `countsForRanking?` en `MatchFinishedPayload`.
    - No modificar `QuestionCategory`.
    - _Requirements: 3.2, 8.1, 8.4, 10.3_
  - [x] 1.2 Implementar en `shared/rules.ts` las constantes y funciones puras del tema
    - `cleanTopic`, `validateTopicInput`, `isValidTopicQuestion`, `normalizeQuestionKey`, `dedupeTopicQuestions`, `buildTopicQuestion`, `decideTopicOutcome`, `pickTopicQuestion`.
    - Constantes: longitudes del tema, delimitador, 24 preguntas pedidas, mínimo de 8 y plazo de 20 s.
    - _Requirements: 1.2, 1.4, 1.5, 5.6, 5.7, 5.9, 5.10, 6.1, 7.1, 7.2, 7.3, 13.3_
  - [x] 1.3 Actualizar `toClientQuestion()` en `shared/questionBank.ts`
    - Copiar `topicName` y fijar `createdWithBedrock: true` solo si `generatedBy === 'amazon-bedrock'`.
    - No copiar nunca `correctAnswer` ni `explanation`.
    - _Requirements: 8.1, 8.3, 9.1_
  - [x] 1.4 Escribir la prueba de la propiedad 1 en `shared/rules.test.ts`
    - **Property 1: Limpieza y validación del tema**
    - **Validates: Requirements 1.2, 1.4, 1.5, 13.3**
  - [x] 1.5 Escribir la prueba de la propiedad 2 en `shared/rules.test.ts`
    - **Property 2: Aceptación de preguntas por formato**
    - **Validates: Requirements 5.6**
  - [x] 1.6 Escribir la prueba de la propiedad 3 en `shared/rules.test.ts`
    - **Property 3: Deduplicación**
    - **Validates: Requirements 5.7**
  - [x] 1.7 Escribir la prueba de la propiedad 4 en `shared/rules.test.ts`
    - **Property 4: Construcción de las preguntas del tema**
    - **Validates: Requirements 5.9, 5.10**
  - [x] 1.8 Escribir la prueba de la propiedad 5 en `shared/rules.test.ts`
    - **Property 5: Umbral de preguntas válidas**
    - **Validates: Requirements 6.1**
  - [x] 1.9 Escribir la prueba de la propiedad 6 en `shared/rules.test.ts`
    - **Property 6: Selección de preguntas del tema**
    - **Validates: Requirements 7.1, 7.2, 7.3**
  - [x] 1.10 Escribir la prueba de la propiedad 8 en `shared/rules.test.ts`
    - **Property 8: Etiquetado de la carga de pregunta**
    - **Validates: Requirements 8.1, 8.3, 9.1**

- [x] 2. Límites de gasto
  - [x] 2.1 Crear `server/game/spendLimiter.ts`
    - Clase `SpendLimiter` con ventana deslizante, reloj inyectable, 3 por jugador en 10 minutos y 30 globales en 60 minutos.
    - Contar en ambos límites solo cuando devuelve `ok` y limpiar jugadores sin marcas.
    - _Requirements: 12.1, 12.2, 12.3, 12.4_
  - [x] 2.2 Escribir `server/game/spendLimiter.test.ts` y añadirlo al script `test` de `package.json`
    - **Property 7: Límites de gasto**, contra un modelo de referencia.
    - **Validates: Requirements 12.1, 12.2, 12.4**
    - Incluir el caso de varias sesiones de invitado que agotan el límite global.
    - _Requirements: 12.1, 12.2, 12.4, 16.3_

- [x] 3. Punto de control: reglas y límites
  - Ejecutar `npm test` y comprobar que pasan las pruebas de las secciones 1 y 2. Preguntar al usuario si surge alguna duda.

- [x] 4. Generador de preguntas con Amazon Bedrock
  - [x] 4.1 Preparar `cloudIntelligenceEngine.ts`
    - Exportar `getBedrockClient()` a partir de `getClient()`.
    - En `generatePostMatchReport()`, sustituir toda clave de `categoryBreakdown` fuera de `TOPIC_LABELS` por «Tema de la sala» antes de armar el prompt y las listas.
    - _Requirements: 13.1, 5.3_
  - [x] 4.2 Crear `server/aws/topicQuestionGenerator.ts`
    - Implementar `createBedrockTopicGenerator()` con 4 lotes de 6 en paralelo, `ConverseCommand`, `maxTokens` de 1600 y `abortSignal`.
    - Delimitar el tema con `<<<TEMA>>>`, declarar que es un dato, pedir español para principiantes y rechazo de temas ofensivos.
    - Devolver `ok`, `rejected` o `unavailable`, y el número de descartadas.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 6.2, 6.3, 6.4, 13.2, 13.4_
  - [x] 4.3 Escribir `server/aws/topicQuestionGenerator.test.ts` y añadirlo al script `test`
    - Cliente falso: 4 llamadas de 6 que arrancan en paralelo, modelo de `BEDROCK_MODEL_ID`, tema solo entre delimitadores, lote fallido, rechazo, sin credenciales sin crear cliente y descarte por formato y repetición.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.8, 6.2, 6.3, 6.4, 13.2, 13.4, 16.3_

- [x] 5. Sala con tema en `RoomManager`
  - [x] 5.1 Añadir las opciones del constructor y el estado del tema
    - `options.questionGenerator`, `spendLimiter`, `topicTimeoutMs`, `publishMetric`, con valores por defecto.
    - Campo `topic` en `GameRoom` y `emitRoomState()` con `RoomTopicState` sin las preguntas y con el nombre oculto en `preparing` o tras un rechazo.
    - _Requirements: 3.2, 3.4, 3.5, 3.6, 16.1, 16.2_
  - [x] 5.2 Implementar `createRoom({ topic })` y `startTopicGeneration()`
    - Crear la sala en `preparing` y ejecutar límite, plazo de 20 s con `AbortController`, generador, decisión, avisos y métricas.
    - Descartar el resultado si la sala se cerró o cambió `generationId`.
    - Ignorar el tema en entrenamiento.
    - _Requirements: 1.2, 1.3, 1.6, 2.1, 2.3, 3.2, 3.3, 4.4, 4.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 12.1, 12.2, 12.3, 12.5, 12.6, 13.5, 14.1, 14.2, 14.3, 14.4, 15.1, 15.2, 15.3, 15.4_
  - [x] 5.3 Bloquear el inicio y limitar el acceso
    - `requestStartMatch()` rechaza en `preparing` con el mensaje del requisito 4.1.
    - `listJoinableRooms()` y `quickJoinOrCreate()` omiten las salas con tema. `joinRoom()` las admite con código, también en `preparing`.
    - _Requirements: 2.2, 4.1, 4.2, 11.1, 11.2, 11.3, 11.4_
  - [x] 5.4 Elegir las preguntas del tema en `pickQuestion()`
    - Pasar la sala a `pickQuestion()`, usar `pickTopicQuestion()` con la reserva en `ready` y volver a `selectDuelQuestion()` cuando devuelve `null`.
    - Usar `topicName ?? category` como clave en `recordCategoryOutcome()`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.5_
  - [x] 5.5 Excluir las salas con tema de la clasificación en `finishMatch()`
    - Omitir `results.record()` y `persistCompetitiveMatchResult()` si hay `room.topic` y enviar `countsForRanking: false`. Mantener el comportamiento actual en salas sin tema y en entrenamiento.
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.6_
  - [x] 5.6 Cancelar la generación al cerrar la sala
    - `destroyRoom()` aborta la llamada y anula `generationId`. Comprobar que el cambio de anfitrión en `preparing` mantiene la generación.
    - _Requirements: 14.1, 14.2, 14.3_
  - [x] 5.7 Crear `server/game/topicRooms.test.ts` con las pruebas de preparación y añadirlo al script `test`
    - Con generador falso y temporizadores simulados: respuesta antes de generar, unirse en `preparing`, `ready` con número, inicio bloqueado y permitido, plazo de 20 s, sala cerrada a mitad, menos de 8 válidas, error de Bedrock, rechazo con nombre oculto, límites de gasto, métricas y generación sin llamadas durante la partida.
    - **Property 9: Estado de sala sin contenido de preguntas**
    - **Validates: Requirements 3.6, 9.3**
    - _Requirements: 2.1, 2.2, 2.3, 3.2, 3.4, 3.5, 4.1, 4.2, 4.4, 4.5, 6.1, 6.2, 6.3, 6.6, 7.5, 12.1, 12.2, 12.5, 12.6, 14.1, 14.2, 14.3, 15.1, 15.2, 15.3, 15.4, 16.3, 16.5_
  - [x] 5.8 Añadir a `topicRooms.test.ts` las pruebas de partida
    - Agotamiento de las preguntas del tema y paso al banco, sala con tema fuera de `results` y de Neon, sala sin tema registrada, `quick_play` y `/api/rooms` sin salas con tema, `correctAnswer` y `explanation` solo en `chest:result` y `duel:result`, y ausencia de respuestas y de texto de preguntas en los registros.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 8.3, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5, 10.1, 10.2, 10.3, 10.5, 10.6, 11.1, 11.2, 11.3, 11.4, 16.5_

- [x] 6. Conexión en `server.ts`
  - [x] 6.1 Añadir el tema a `room:create`
    - `createRoomSchema` acepta `topic` de hasta 200 caracteres. Llamar a `validateTopicInput()`, responder el error, crear la sala, responder el ack y después llamar a `startTopicGeneration()`.
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 2.1, 2.3, 13.1_

- [x] 7. Interfaz del cliente en español
  - [x] 7.1 Enviar el tema desde el cliente
    - `emitCreateRoom` acepta `topic?`. Añadir `hostTopicDraft` a `gameStore.ts` y limpiarlo al salir de la sala.
    - _Requirements: 1.1, 3.4_
  - [x] 7.2 Añadir el campo del tema en `TitleScreen.tsx`
    - Campo «Tema de la partida (opcional)» con `maxLength={40}` y la ayuda «Déjalo vacío para jugar con el banco del juego». Mostrar el error del servidor si el tema no es válido.
    - _Requirements: 1.1, 1.4_
  - [x] 7.3 Mostrar el estado del tema en `LobbyScreen.tsx`
    - «Preparando preguntas…», «Preguntas listas: N» con el tema, o el aviso del servidor. Mostrar al anfitrión el tema que escribió mientras se prepara y desactivar el botón de iniciar en `preparing`. No mostrar contenido de preguntas.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.7, 4.3_
  - [x] 7.4 Etiquetar las preguntas en `QuestionModal.tsx`
    - Con `topicName`, mostrar el tema en lugar de la etiqueta de categoría y «Creada con Amazon Bedrock». Sin `topicName`, conservar el comportamiento actual.
    - _Requirements: 8.2, 8.3, 13.6_
  - [x] 7.5 Indicar en `ResultsScreen.tsx` que la partida no suma
    - Con `countsForRanking === false`, mostrar «Esta partida no suma a la clasificación» en lugar del texto actual de registro.
    - _Requirements: 10.4_

- [x] 8. Punto de control: servidor y cliente
  - Ejecutar `npm test`, `npm run lint` y `npm run build`. Preguntar al usuario si surge alguna duda.

- [x] 9. Documentación
  - [x] 9.1 Actualizar `README.md` y `docs/ARCHITECTURE.md`
    - Explicar las salas con tema, que Bedrock se usa antes de la partida, los límites de gasto, que no suman a la clasificación y que el modelo es `BEDROCK_MODEL_ID`.
    - _Requirements: 6.7, 12.1, 12.2_

- [x] 10. Verificación final
  - [x] 10.1 Ejecutar `npm test`, `npm run lint`, `npm run build` y `npm run test:network`
    - Confirmar que `test:network` sigue pasando sin credenciales.
    - _Requirements: 6.7, 16.4_
  - [x] 10.2 Comprobar a mano los criterios de terminado
    - Sin credenciales: crear la sala «ciberseguridad», ver el aviso del banco del juego y jugar la partida completa.
    - Con credenciales: dos jugadores entran y al menos un duelo muestra una pregunta del tema con «Creada con Amazon Bedrock».
    - Revisar los criterios de interfaz 1.1, 3.1, 3.7, 4.3, 8.2 y 10.4.
    - _Requirements: 1.1, 3.1, 3.7, 4.3, 6.7, 8.2, 10.4_

- [x] 11. Verificación cruzada de respuestas (opcional)
  - [x] 11.1 Implementar `verifyAnswers()` en `topicQuestionGenerator.ts`
    - Segunda llamada a Bedrock que responde cada pregunta sin la solución y descarta las discrepantes. Compartir el `AbortSignal` y el plazo de 20 s.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  - [x] 11.2 Probar la verificación cruzada
    - Cliente falso: se conservan solo las coincidentes, quedan menos de 8 y pasa a `bank`, y la verificación que no termina en plazo pasa a `bank`.
    - _Requirements: 17.2, 17.3, 17.4, 17.5_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4", "1.5", "1.6", "1.7", "1.8", "1.9", "1.10", "2.1", "4.1"] },
    { "id": 3, "tasks": ["2.2", "4.2", "5.1"] },
    { "id": 4, "tasks": ["3", "4.3", "5.2"] },
    { "id": 5, "tasks": ["5.3"] },
    { "id": 6, "tasks": ["5.4"] },
    { "id": 7, "tasks": ["5.5"] },
    { "id": 8, "tasks": ["5.6"] },
    { "id": 9, "tasks": ["5.7", "6.1", "7.1"] },
    { "id": 10, "tasks": ["5.8", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 11, "tasks": ["8", "9.1"] },
    { "id": 12, "tasks": ["10.1", "10.2"] },
    { "id": 13, "tasks": ["11.1"] },
    { "id": 14, "tasks": ["11.2"] }
  ]
}
```
