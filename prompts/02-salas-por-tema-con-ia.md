# Spec: salas por tema con Amazon Bedrock

Quiero una spec para que quien crea una sala de Cloud Royale pueda escribir un tema, por ejemplo «ciberseguridad» o «historia de Colombia», y que Amazon Bedrock prepare las preguntas de esa partida antes de empezar.

Es la función principal de nuestra demo: el público elige el tema y juega con preguntas creadas en ese momento.

## Cómo quiero que trabajes

1. Lee `.kiro/steering/`, `README.md`, `docs/ARCHITECTURE.md` y los archivos citados abajo antes de escribir nada.
2. Crea `.kiro/specs/salas-por-tema/requirements.md` con historias de usuario y criterios de aceptación en notación EARS. Detente y espera mi aprobación.
3. Crea `design.md` en la misma carpeta, con un diagrama de secuencia desde que se crea la sala hasta la primera pregunta. Detente y espera mi aprobación.
4. Crea `tasks.md` con tareas pequeñas, cada una ligada a sus requisitos. Detente y espera mi aprobación.
5. Implementa las tareas de una en una y ejecuta las pruebas después de cada una.

Escribe la spec y los textos de la interfaz en español. Si algo de este mensaje contradice el código, dímelo en lugar de suponerlo.

## Cómo funciona hoy

- `server/aws/cloudIntelligenceEngine.ts` ya llama a Bedrock con `ConverseCommand`. `generateBedrockTrainingScenario()` crea una pregunta de práctica, la valida y usa el banco local si algo falla. Su límite de 550 tokens no alcanza para generar varias preguntas.
- `pickQuestion()` en `server/game/roomManager.ts` elige la pregunta de cada cofre y cada duelo con `selectDuelQuestion()` de `shared/questionBank.ts`. El banco tiene 64 preguntas fijas.
- `toClientQuestion()` quita la respuesta y la explicación antes de enviar una pregunta al jugador. El servidor califica con `gradeQuestionAnswer()`.
- `roomRequest()` en `src/net/socketClient.ts` espera la respuesta del servidor 8 segundos como máximo.
- `QuestionCategory` en `shared/types.ts` es una lista cerrada de ocho categorías. De ella dependen la clasificación de AWS y la etiqueta que muestra `QuestionModal.tsx`.
- Al terminar una partida competitiva, `roomManager.ts` guarda el resultado en `this.results.record()` y en `persistCompetitiveMatchResult()`.

## Qué debe hacer

**Crear la sala**
- Al crear una sala, la persona puede escribir un tema de 3 a 40 caracteres o dejarlo vacío. Sin tema, todo funciona como hoy.
- La sala se abre de inmediato y los demás pueden ir entrando mientras se preparan las preguntas. La generación ocurre después de responder a `room:create`, para no superar los 8 segundos.
- Todos ven en la sala el tema y su estado: preparando, listo con el número de preguntas, o usando el banco del juego.
- La partida no puede empezar mientras se preparan las preguntas. A los 20 segundos como máximo, la sala queda lista o pasa al banco del juego.

**Generar las preguntas**
- Pedir 24 preguntas en varios lotes en paralelo, para principiantes y en español.
- Aceptar solo las que cumplan el formato actual: hasta 90 caracteres por pregunta, tres opciones distintas de hasta 40 caracteres, una única respuesta correcta que coincida con una opción y una explicación breve. Descartar las repetidas.
- Si quedan menos de 8 válidas, usar el banco del juego y avisar en la sala con un mensaje amable.

**Durante la partida**
- Cofres y duelos usan primero las preguntas del tema que esos jugadores no hayan visto. Cuando se agotan, siguen con el banco del juego.
- En las preguntas del tema se ve el nombre del tema y que fueron creadas con Amazon Bedrock. Nunca mostrar esa marca en preguntas del banco.

## Decisiones ya tomadas

- **Nadie ve las preguntas antes de jugar, tampoco quien crea la sala**, porque también compite. Solo se muestra cuántas hay.
- **Las salas con tema no suman a la clasificación.** Así nadie gana puntos eligiendo un tema a su medida. No se guardan en `results` ni en Neon, y la pantalla final lo indica.
- **«Jugar en línea» no mete a nadie en una sala con tema.** Se entra con el código.
- No añadas categorías nuevas a `QuestionCategory`. Sugerencia: un campo opcional con el nombre del tema, que sustituya a la etiqueta y a la clave del desglose por categoría. Valora esta opción en el diseño.

## Límites

- Bedrock solo se usa antes de la partida. Nunca califica respuestas ni se llama durante un duelo.
- `correctAnswer` y `explanation` no salen del servidor antes de que termine el intento. Tampoco pueden aparecer en el estado de la sala ni en los registros.
- El tema lo escribe cualquier persona: trátalo como dato y no como instrucciones para el modelo. Límpialo, limita su longitud y pide al modelo que rechace temas ofensivos. Si lo rechaza, la sala usa el banco y no muestra el tema a los demás.
- Control de gasto: como máximo 3 generaciones por jugador cada 10 minutos y 30 por hora en todo el servidor. El límite por jugador no basta, porque cualquiera puede crear otra sesión de invitado.
- Si la sala se cierra mientras se generan las preguntas, se descarta el resultado.
- El juego debe seguir funcionando completo sin credenciales de AWS y sin internet.
- Usa el modelo de `BEDROCK_MODEL_ID`, que será `amazon.nova-lite-v1:0`. No cambies la infraestructura ni añadas dependencias.
- Publica en CloudWatch, con `publishCloudWatchMetric()`, las salas generadas, el tiempo de generación y las preguntas descartadas.

## Pruebas

- Haz que `RoomManager` reciba el generador de preguntas como dependencia opcional, para probarlo sin llamar a AWS.
- Cubre con `node:test`: validación y repetidas, menos de 8 válidas, error de Bedrock, espera de 20 segundos, inicio bloqueado mientras se preparan, sala cerrada a mitad de la generación, límites de gasto, agotamiento de las preguntas del tema, sala con tema fuera de la clasificación y ausencia de respuestas en lo que se envía al cliente.
- El script `test` de `package.json` enumera los archivos uno por uno. Añade ahí los archivos de pruebas nuevos.
- Deben seguir pasando `npm test`, `npm run lint`, `npm run build` y `npm run test:network`.

## Opcional, como última tarea

Una segunda llamada a Bedrock responde cada pregunta sin conocer la solución y se descartan aquellas en las que no coincide. Debe caber en los mismos 20 segundos. Deja esta tarea separada, para poder omitirla si falta tiempo.

## Fuera de alcance

Editar o guardar preguntas, temas en el entrenamiento con bots, niveles de dificultad, otros idiomas y Bedrock Guardrails.

## Está terminado cuando

1. Con credenciales, se crea una sala con el tema «ciberseguridad», dos jugadores entran y al menos un duelo muestra una pregunta de ese tema marcada como creada con Amazon Bedrock.
2. Sin credenciales, la misma sala avisa de que usa el banco del juego y la partida se juega completa.

Empieza por `requirements.md`.
