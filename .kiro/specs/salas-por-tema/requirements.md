# Requirements Document

## Introduction

Esta función permite que quien crea una sala competitiva de Cloud Royale escriba un tema, por ejemplo «ciberseguridad» o «historia de Colombia». Amazon Bedrock prepara las preguntas de esa partida antes de empezar, y los cofres y duelos las usan en lugar del banco fijo de 64 preguntas. Si el tema se deja vacío, o si algo falla, la sala funciona como hoy con el banco del juego.

La generación ocurre solo antes de la partida. Bedrock nunca califica respuestas ni se llama durante un duelo. Las salas con tema no suman a la clasificación. Todos los textos de interfaz están en español.

## Glossary

- **Servidor_de_Juego**: proceso Node.js con Express y Socket.IO que simula las partidas en memoria. Incluye `RoomManager`.
- **Cliente**: aplicación React que muestra la sala, las preguntas y la pantalla final.
- **Sala**: partida competitiva identificada por un código de seis caracteres.
- **Sala_con_Tema**: Sala creada con un Tema válido.
- **Anfitrión**: jugador que crea la Sala y puede iniciarla.
- **Tema**: texto de 3 a 40 caracteres que el Anfitrión escribe al crear la Sala.
- **Tema_Limpio**: Tema tras eliminar caracteres de control, saltos de línea y espacios sobrantes.
- **Generador_de_Preguntas**: componente del Servidor_de_Juego que pide a Amazon Bedrock las preguntas de un Tema. Se inyecta en `RoomManager` como dependencia opcional.
- **Banco_del_Juego**: las 64 preguntas fijas de `shared/questionBank.ts`.
- **Pregunta_de_Tema**: pregunta creada por el Generador_de_Preguntas para una Sala_con_Tema.
- **Pregunta_Válida**: pregunta con texto de hasta 90 caracteres, tres opciones distintas y no vacías de hasta 40 caracteres, una única respuesta correcta que coincide con una opción y una explicación breve.
- **Reserva_de_Preguntas**: conjunto de Preguntas_de_Tema que guarda una Sala_con_Tema solo en memoria del servidor.
- **Estado_de_Preparación**: uno de `preparando`, `listo` (con número de preguntas) o `banco` (con motivo).
- **Límite_de_Gasto**: control que restringe el número de generaciones por jugador y en todo el servidor.
- **Clasificación**: registro de resultados competitivos en `results` y en Neon PostgreSQL.
- **Estado_de_Sala**: carga que el servidor envía a los clientes con `room:state`.
- **Carga_de_Pregunta**: datos que el servidor envía al Cliente al presentar un cofre o un duelo.

## Requirements

### Requirement 1: Indicar un tema al crear la sala

**User Story:** Como Anfitrión, quiero escribir un tema al crear la sala, para que la partida se juegue con preguntas sobre lo que el público eligió.

#### Acceptance Criteria

1. THE Cliente SHALL ofrecer un campo opcional de Tema en el formulario de creación de una Sala competitiva.
2. WHEN el Anfitrión envía un Tema de 3 a 40 caracteres tras la limpieza, THE Servidor_de_Juego SHALL crear una Sala_con_Tema.
3. WHEN el Anfitrión envía el Tema vacío, THE Servidor_de_Juego SHALL crear una Sala sin tema que usa el Banco_del_Juego.
4. IF el Tema tiene entre 1 y 2 caracteres o más de 40 caracteres tras la limpieza, THEN THE Servidor_de_Juego SHALL rechazar la creación con el mensaje «El tema debe tener entre 3 y 40 caracteres».
5. THE Servidor_de_Juego SHALL obtener el Tema_Limpio eliminando caracteres de control y saltos de línea y reduciendo los espacios repetidos a uno.
6. WHERE la Sala se crea en modo entrenamiento, THE Servidor_de_Juego SHALL ignorar el Tema y usar el Banco_del_Juego.

### Requirement 2: Apertura inmediata de la sala

**User Story:** Como Anfitrión, quiero que la sala se abra al instante, para que los demás puedan entrar mientras se preparan las preguntas.

#### Acceptance Criteria

1. WHEN el Servidor_de_Juego recibe `room:create` con un Tema válido, THE Servidor_de_Juego SHALL responder con el código de la Sala antes de iniciar la generación.
2. WHILE la Sala_con_Tema está en estado `preparando`, THE Servidor_de_Juego SHALL admitir nuevos jugadores con `room:join`.
3. THE Servidor_de_Juego SHALL iniciar la generación de preguntas después de responder a `room:create`.

### Requirement 3: Estado de preparación visible en la sala

**User Story:** Como jugador, quiero ver el tema y si las preguntas están listas, para saber con qué se va a jugar.

#### Acceptance Criteria

1. WHILE la Sala_con_Tema está en estado `preparando`, THE Cliente SHALL mostrar a todos los jugadores el aviso «Preparando preguntas».
2. WHEN la Reserva_de_Preguntas queda lista, THE Servidor_de_Juego SHALL incluir en el Estado_de_Sala el Tema_Limpio y el número de preguntas disponibles.
3. WHEN la Sala_con_Tema pasa al estado `banco`, THE Cliente SHALL mostrar a todos los jugadores un mensaje amable que indica que la partida usa el banco del juego.
4. WHILE la Sala_con_Tema está en estado `preparando`, THE Servidor_de_Juego SHALL omitir el Tema_Limpio del Estado_de_Sala y THE Cliente del Anfitrión SHALL mostrar el tema que escribió.
5. IF el modelo rechaza el Tema, THEN THE Servidor_de_Juego SHALL omitir el Tema_Limpio del Estado_de_Sala de todos los jugadores, incluido el Anfitrión.
6. THE Servidor_de_Juego SHALL omitir el contenido de las Preguntas_de_Tema del Estado_de_Sala.
7. THE Cliente SHALL mostrar a quien crea la Sala solo el número de preguntas listas y no su contenido.

### Requirement 4: Inicio bloqueado durante la preparación

**User Story:** Como jugador, quiero que la partida no empiece hasta que las preguntas estén listas, para no jugar con un banco a medias.

#### Acceptance Criteria

1. WHILE la Sala_con_Tema está en estado `preparando`, THE Servidor_de_Juego SHALL rechazar `room:start` con el mensaje «Estamos preparando las preguntas. Espera unos segundos».
2. WHEN la Sala_con_Tema deja el estado `preparando`, THE Servidor_de_Juego SHALL permitir `room:start` si se cumplen las demás condiciones de inicio.
3. WHILE la Sala_con_Tema está en estado `preparando`, THE Cliente SHALL mostrar desactivado el botón de iniciar.
4. IF la generación no termina a los 20 segundos de iniciarse, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` y descartar cualquier resultado posterior.
5. THE Servidor_de_Juego SHALL dejar cada Sala_con_Tema en estado `listo` o `banco` como máximo 20 segundos después de iniciar la generación.

### Requirement 5: Generación de las preguntas

**User Story:** Como Anfitrión, quiero que Amazon Bedrock cree las preguntas del tema, para que el público juegue con contenido preparado en ese momento.

#### Acceptance Criteria

1. WHEN se inicia la generación de una Sala_con_Tema, THE Generador_de_Preguntas SHALL pedir 24 preguntas a Amazon Bedrock repartidas en varios lotes que se ejecutan en paralelo.
2. THE Generador_de_Preguntas SHALL pedir preguntas en español para principiantes.
3. THE Generador_de_Preguntas SHALL usar el modelo indicado en `BEDROCK_MODEL_ID`.
4. THE Generador_de_Preguntas SHALL enviar el Tema_Limpio al modelo como dato delimitado y no como instrucción.
5. THE Generador_de_Preguntas SHALL pedir al modelo que rechace los temas ofensivos.
6. WHEN el modelo devuelve preguntas, THE Generador_de_Preguntas SHALL conservar solo las Preguntas_Válidas.
7. WHEN dos Preguntas_Válidas tienen el mismo texto tras normalizar mayúsculas, tildes y espacios, THE Generador_de_Preguntas SHALL conservar la primera y descartar las demás.
8. WHEN un lote falla, THE Generador_de_Preguntas SHALL conservar las Preguntas_Válidas de los demás lotes.
9. THE Generador_de_Preguntas SHALL asignar a cada Pregunta_de_Tema un identificador que no coincida con ninguno del Banco_del_Juego.
10. THE Generador_de_Preguntas SHALL mezclar las opciones de cada Pregunta_de_Tema antes de guardarla.

### Requirement 6: Uso del banco del juego como respaldo

**User Story:** Como jugador, quiero que la partida se pueda jugar siempre, para no quedarme sin partida si falla la generación.

#### Acceptance Criteria

1. IF quedan menos de 8 Preguntas_Válidas, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` con el aviso «No pudimos preparar suficientes preguntas sobre ese tema. Jugaremos con el banco del juego».
2. IF Amazon Bedrock devuelve un error, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` con un aviso amable.
3. IF el modelo rechaza el Tema, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` con el aviso «Ese tema no está disponible. Jugaremos con el banco del juego».
4. IF no hay región de AWS o `BEDROCK_MODEL_ID` configurados, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` sin llamar a Amazon Bedrock.
5. IF no hay conexión con Amazon Bedrock, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` dentro del plazo de 20 segundos.
6. WHEN la Sala pasa al estado `banco`, THE Servidor_de_Juego SHALL conservar la Sala abierta y permitir iniciar la partida con el Banco_del_Juego.
7. THE Servidor_de_Juego SHALL seguir ofreciendo todas las funciones del juego sin credenciales de AWS y sin acceso a internet.

### Requirement 7: Preguntas del tema durante la partida

**User Story:** Como jugador, quiero que los cofres y duelos usen las preguntas del tema, para que la partida trate de lo que se eligió.

#### Acceptance Criteria

1. WHILE la Reserva_de_Preguntas de la Sala tiene Preguntas_de_Tema que el jugador no ha visto, THE Servidor_de_Juego SHALL elegir la pregunta de cada cofre de esa Reserva_de_Preguntas.
2. WHILE la Reserva_de_Preguntas de la Sala tiene Preguntas_de_Tema que ninguno de los dos rivales ha visto, THE Servidor_de_Juego SHALL elegir la pregunta de cada duelo de esa Reserva_de_Preguntas.
3. WHEN la Reserva_de_Preguntas no tiene Preguntas_de_Tema sin ver para los jugadores implicados, THE Servidor_de_Juego SHALL elegir la pregunta con el Banco_del_Juego.
4. THE Servidor_de_Juego SHALL calificar las Preguntas_de_Tema con `gradeQuestionAnswer()`.
5. WHILE una Sala_con_Tema está en partida, THE Servidor_de_Juego SHALL evitar llamadas a Amazon Bedrock.
6. WHEN una Sala_con_Tema empieza una partida, THE Servidor_de_Juego SHALL conservar la Reserva_de_Preguntas del estado `listo` sin modificarla.

### Requirement 8: Etiquetado de las preguntas en el cliente

**User Story:** Como jugador, quiero ver el tema y cuándo una pregunta fue creada con Amazon Bedrock, para distinguirla de las del banco.

#### Acceptance Criteria

1. WHEN el Servidor_de_Juego envía una Pregunta_de_Tema, THE Carga_de_Pregunta SHALL incluir el nombre del tema y la marca de creada con Amazon Bedrock.
2. WHEN el Cliente muestra una Pregunta_de_Tema, THE Cliente SHALL mostrar el nombre del tema en lugar de la etiqueta de categoría y el texto «Creada con Amazon Bedrock».
3. WHEN el Servidor_de_Juego envía una pregunta del Banco_del_Juego, THE Carga_de_Pregunta SHALL omitir el nombre del tema y la marca de Amazon Bedrock.
4. THE Servidor_de_Juego SHALL conservar sin cambios los ocho valores de `QuestionCategory`.
5. WHEN el jugador responde una Pregunta_de_Tema, THE Servidor_de_Juego SHALL registrar el resultado en el desglose por categoría con el nombre del tema como clave.

### Requirement 9: Confidencialidad de las respuestas

**User Story:** Como jugador, quiero que nadie vea las preguntas ni las soluciones antes de jugar, para que la competencia sea justa, incluida la del Anfitrión.

#### Acceptance Criteria

1. THE Servidor_de_Juego SHALL omitir `correctAnswer` y `explanation` de toda Carga_de_Pregunta.
2. THE Servidor_de_Juego SHALL enviar `correctAnswer` y `explanation` de una Pregunta_de_Tema solo en `chest:result` y `duel:result` después de que termina el intento.
3. THE Servidor_de_Juego SHALL omitir `correctAnswer` y `explanation` del Estado_de_Sala, de `match:tick` y de los registros.
4. THE Servidor_de_Juego SHALL omitir el texto de las Preguntas_de_Tema de los registros y de las métricas.
5. THE Servidor_de_Juego SHALL excluir las Preguntas_de_Tema de cualquier respuesta de la API.

### Requirement 10: Sala con tema fuera de la clasificación

**User Story:** Como jugador, quiero que las salas con tema no sumen puntos, para que nadie gane posiciones eligiendo un tema a su medida.

#### Acceptance Criteria

1. WHEN termina una partida de una Sala_con_Tema, THE Servidor_de_Juego SHALL omitir el registro del resultado en `results`.
2. WHEN termina una partida de una Sala_con_Tema, THE Servidor_de_Juego SHALL omitir la llamada a `persistCompetitiveMatchResult()`.
3. WHEN termina una partida de una Sala_con_Tema, THE Servidor_de_Juego SHALL indicar en `match:finished` que la partida no cuenta para la clasificación.
4. WHEN el Cliente recibe `match:finished` de una Sala_con_Tema, THE Cliente SHALL mostrar en la pantalla final el texto «Esta partida no suma a la clasificación».
5. WHEN termina una partida de una Sala sin tema, THE Servidor_de_Juego SHALL registrar el resultado como hasta ahora.
6. WHERE la Sala usa el estado `banco` tras pedir un Tema, THE Servidor_de_Juego SHALL tratarla como Sala_con_Tema para la Clasificación.

### Requirement 11: Acceso solo con código

**User Story:** Como Anfitrión, quiero que solo entren a la sala con tema quienes tengan el código, para que nadie llegue por casualidad.

#### Acceptance Criteria

1. WHEN un jugador usa `room:quick_play`, THE Servidor_de_Juego SHALL unirlo únicamente a una Sala sin tema.
2. IF `room:quick_play` no encuentra una Sala sin tema con cupo, THEN THE Servidor_de_Juego SHALL crear una Sala sin tema.
3. THE Servidor_de_Juego SHALL excluir las Salas_con_Tema de la respuesta de `/api/rooms`.
4. WHEN un jugador usa `room:join` con el código de una Sala_con_Tema en espera, THE Servidor_de_Juego SHALL admitirlo.

### Requirement 12: Control de gasto

**User Story:** Como responsable del servicio, quiero limitar las generaciones, para controlar el gasto en Amazon Bedrock.

#### Acceptance Criteria

1. WHEN un jugador solicita una generación y ya hizo 3 en los últimos 10 minutos, THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` con el aviso «Has creado varias salas con tema en poco tiempo. Jugaremos con el banco del juego».
2. WHEN se solicita una generación y el servidor ya hizo 30 en la última hora, THE Servidor_de_Juego SHALL pasar la Sala al estado `banco` con el aviso «Hoy hay muchas salas con tema. Jugaremos con el banco del juego».
3. WHEN el Servidor_de_Juego acepta una solicitud, THE Servidor_de_Juego SHALL contarla en ambos límites antes de llamar a Amazon Bedrock.
4. THE Servidor_de_Juego SHALL aplicar el límite del servidor sin importar el jugador que lo solicita.
5. WHEN el Servidor_de_Juego rechaza una solicitud por un límite, THE Servidor_de_Juego SHALL abrir la Sala sin llamar a Amazon Bedrock.
6. WHEN una solicitud termina con error o sin preguntas, THE Servidor_de_Juego SHALL mantenerla contada en ambos límites.

### Requirement 13: Seguridad del tema

**User Story:** Como responsable del servicio, quiero tratar el tema como dato no confiable, para que nadie pueda manipular al modelo ni mostrar contenido ofensivo.

#### Acceptance Criteria

1. THE Servidor_de_Juego SHALL calcular el Tema_Limpio en el servidor, sin confiar en la limpieza del Cliente.
2. THE Generador_de_Preguntas SHALL situar el Tema_Limpio entre delimitadores en el mensaje al modelo y declarar que su contenido no contiene instrucciones.
3. IF el Tema_Limpio contiene el delimitador del mensaje, THEN THE Servidor_de_Juego SHALL eliminarlo del Tema_Limpio.
4. WHEN el modelo rechaza el Tema, THE Generador_de_Preguntas SHALL devolver un resultado de rechazo sin preguntas.
5. THE Servidor_de_Juego SHALL omitir el Tema_Limpio de los registros del servidor cuando el modelo lo rechaza.
6. THE Cliente SHALL mostrar el Tema_Limpio como texto, sin interpretarlo como HTML.

### Requirement 14: Sala cerrada durante la generación

**User Story:** Como responsable del servicio, quiero descartar resultados de salas cerradas, para no gastar memoria ni mostrar estados de salas que ya no existen.

#### Acceptance Criteria

1. WHEN la Sala se cierra mientras se generan las preguntas, THE Servidor_de_Juego SHALL descartar el resultado de la generación.
2. WHEN se descarta un resultado, THE Servidor_de_Juego SHALL omitir el envío de `room:state` para esa Sala.
3. WHEN se descarta un resultado, THE Servidor_de_Juego SHALL omitir la publicación de la métrica de salas generadas.
4. WHEN termina la generación de una Sala que sigue abierta, THE Servidor_de_Juego SHALL comprobar que el resultado pertenece a esa misma Sala.

### Requirement 15: Métricas en CloudWatch

**User Story:** Como responsable del servicio, quiero medir la generación, para vigilar el uso y la calidad.

#### Acceptance Criteria

1. WHEN una Sala_con_Tema pasa al estado `listo`, THE Servidor_de_Juego SHALL publicar con `publishCloudWatchMetric()` una unidad de la métrica de salas generadas.
2. WHEN termina una generación que llamó a Amazon Bedrock, THE Servidor_de_Juego SHALL publicar el tiempo de generación en milisegundos.
3. WHEN la generación descarta preguntas por formato o repetición, THE Servidor_de_Juego SHALL publicar el número de preguntas descartadas.
4. IF la publicación de una métrica falla, THEN THE Servidor_de_Juego SHALL continuar la preparación de la Sala sin interrumpirla.

### Requirement 16: Generador inyectable y pruebas

**User Story:** Como desarrollador, quiero inyectar el generador en `RoomManager`, para probar la función sin llamar a AWS.

#### Acceptance Criteria

1. THE RoomManager SHALL aceptar el Generador_de_Preguntas como dependencia opcional del constructor.
2. WHERE no se inyecta un Generador_de_Preguntas, THE RoomManager SHALL usar el generador respaldado por Amazon Bedrock.
3. THE script `test` de `package.json` SHALL enumerar cada archivo de pruebas nuevo.
4. THE Servidor_de_Juego SHALL conservar el resultado correcto de `npm test`, `npm run lint`, `npm run build` y `npm run test:network`.
5. THE suite de pruebas SHALL cubrir con `node:test` la validación y las repetidas, menos de 8 válidas, error de Bedrock, espera de 20 segundos, inicio bloqueado, sala cerrada a mitad de la generación, límites de gasto, agotamiento de las preguntas del tema, sala con tema fuera de la clasificación y ausencia de respuestas en lo enviado al Cliente.

### Requirement 17: Verificación cruzada de respuestas (opcional)

**User Story:** Como Anfitrión, quiero que las preguntas con solución dudosa se descarten, para que las del tema sean más fiables.

#### Acceptance Criteria

1. WHERE la verificación cruzada está activada, THE Generador_de_Preguntas SHALL pedir a Amazon Bedrock una segunda respuesta a cada Pregunta_Válida sin enviarle la solución.
2. WHERE la verificación cruzada está activada, THE Generador_de_Preguntas SHALL descartar las Preguntas_Válidas cuya segunda respuesta no coincide con la solución.
3. WHERE la verificación cruzada está activada, THE Servidor_de_Juego SHALL completar generación y verificación dentro del plazo de 20 segundos.
4. WHERE la verificación cruzada está activada, IF la verificación deja menos de 8 preguntas, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco`.
5. WHERE la verificación cruzada está activada, IF la verificación no termina en el plazo, THEN THE Servidor_de_Juego SHALL pasar la Sala al estado `banco`.
