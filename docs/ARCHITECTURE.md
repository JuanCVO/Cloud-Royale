# Arquitectura de Cloud Royale

## Cliente y servidor

React y Three.js dibujan Sector Zero con React Three Fiber. El cliente recibe el estado de la sala por Socket.IO. El mundo utiliza las coordenadas y colisiones de `shared/mapData.ts`. La predicción local con Rapier se corrige con las posiciones del servidor. El minimapa usa el mismo flujo de datos y el panel de juego actualiza sus indicadores cada 150 ms.

Express gestiona las sesiones de invitado y la API. `server/game/roomManager.ts` simula cada partida en memoria a 20 Hz. El servidor valida movimiento, energía, escudo, cofres, tormenta y eliminaciones. Hay un único servidor de juego por conjunto de salas.

Cada sala competitiva admite de 2 a 30 personas. El servidor reparte puntos de salida sin repetir. La vista previa y el jugador local utilizan el modelo Kestrel 07 de `Skin/src/character`. Los rivales usan la misma geometría agrupada en una malla animada por jugador y compartida por traje.

## Cofres

Al entrar en el radio de un cofre disponible, el servidor reserva el cofre y envía `chest:question` solo a ese jugador. Acepta un único `chest:answer` con el identificador del intento. La respuesta correcta consume el cofre y aplica la recompensa que comunica `chest:result`. Un fallo, abandono, desconexión o vencimiento libera la reserva. El jugador debe alejarse para reintentar. El servidor bloquea el movimiento, las habilidades y los duelos durante el intento, y mantiene el daño de tormenta.

## Duelos

1. El servidor ordena por distancia los pares disponibles a un máximo de 155 unidades del mapa. Descarta parejas con obstáculos entre ellas y reserva a cada participante para un solo duelo.
2. Ambos reciben `duel:question` con el mismo identificador, opciones y vencimiento. La solución y la explicación se quedan en el servidor. Durante el duelo se detienen el movimiento, las habilidades y el daño de tormenta para los dos jugadores.
3. El servidor acepta un solo `duel:answer` por participante y pregunta. Si alguien falla, recibe `duel:miss` mientras la otra persona conserva su intento. El primer acierto recibido antes de la fecha límite resuelve el duelo.
4. `duel:result` comunica la solución, el daño y cuánto absorbió el escudo. El servidor otorga 4,2 segundos para moverse antes de otro duelo.
5. Al quedar una sola persona o bot con vida, el servidor emite `match:finished`. La posición se determina por el orden inverso de eliminación.

## Salas por tema

Quien crea una sala competitiva puede indicar un tema. `room:create` responde con el código antes de generar nada y después `RoomManager.startTopicGeneration()` pide 24 preguntas a Bedrock en cuatro lotes paralelos. El tema se limpia en el servidor y se envía al modelo como dato delimitado.

1. La sala pasa por `preparando` y termina en `listo` o `banco` como máximo 20 segundos después. Mientras prepara, `room:start` se rechaza.
2. `SpendLimiter` admite 3 generaciones por jugador cada 10 minutos y 30 en el servidor cada hora, con ventana deslizante. Si se supera alguno, la sala usa el banco sin llamar a Bedrock.
3. Con menos de 8 preguntas válidas, un rechazo del tema, un error o la falta de credenciales, la sala usa el banco del juego.
4. Las preguntas viven solo en la memoria del servidor. `room:state`, los registros y la API no incluyen su texto, y `correctAnswer` y `explanation` solo salen en `chest:result` y `duel:result`.
5. Durante la partida no hay llamadas a Bedrock. Los cofres y duelos eligen primero preguntas del tema que los jugadores no hayan visto y luego del banco.
6. Estas salas no se listan en `/api/rooms` ni en `room:quick_play`. Al terminar no se escribe en `results` ni se llama a `persistCompetitiveMatchResult()`, y `match:finished` indica que no cuentan para la clasificación.

## Persistencia y servicios

- Neon PostgreSQL y Drizzle guardan resultados competitivos por partida, sin escribir cada movimiento. Cuando las consultas no están disponibles, la API usa el historial acotado del proceso en `server/game/sessionResults.ts`. Los bots quedan fuera de la clasificación. La última práctica se muestra por separado.
- Amazon Bedrock puede generar ejercicios y análisis al terminar una partida, y las preguntas de las salas por tema antes de empezarla. El juego evalúa las respuestas con `gradeQuestionAnswer()`, sin depender de la latencia del modelo.
- El modelo de Bedrock es el de `BEDROCK_MODEL_ID`. Sin región o modelo configurados, el servidor no llama a Bedrock y el juego sigue funcionando con el banco fijo.
- La aplicación puede servirse desde el servidor Node en EC2 detrás de Nginx o desde Amplify con la API y Socket.IO en EC2. La portada admite distribución por CloudFront desde S3.
- El servidor permite cargar secretos desde Secrets Manager y enviar métricas a CloudWatch. El estado de las integraciones se consulta en `/api/health`.
- La plantilla CDK incluye recursos de Cognito y Lambda. El cliente utiliza sesiones de invitado. La función de mantenimiento del CDK todavía usa un controlador de ejemplo y requiere empaquetar el código de Lambda antes de usarla.

Consulta [la guía de despliegue](AWS_DEPLOYMENT.md) para la configuración del entorno.
