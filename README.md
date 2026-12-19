# Cloud Royale · The Last Architect

Battle royale de preguntas en español para Kirothon. Busca rivales en las nueve regiones de Sector Zero, abre cofres y sobrevive al cierre de la tormenta. Dos jugadores que se encuentran reciben la misma pregunta. Gana quien quede en pie.

![Ilustración de Sector Zero](public/assets/sector-zero.png)

## Prompts y specs de la Kirothon

El [índice de prompts y specs](prompts/README.md) organiza las especificaciones del juego en ocho etapas técnicas junto con las funciones de entrada con QR y salas por tema con Bedrock. La [guía de verificación](docs/VERIFICACION_KIROTHON.md) recoge las pruebas locales y explica cómo exportar las sesiones de Kiro. El diseño del mapa Sector Zero y del personaje Kestrel 07 (`Skin/`) se apoyó en Google AI Studio.

## Jugar en local

Usa Node.js 24 y npm. Desde la raíz del proyecto ejecuta lo siguiente.

```sh
npm ci
npm run dev
```

Abre [localhost:3000](http://localhost:3000). El servidor incluye la página, la API y Socket.IO. Puedes jugar sin crear un archivo `.env`.

- **Kestrel 07** junto a tu nombre abre una vista previa de los cuatro trajes de `Skin`. También puedes cambiar de traje dentro de la sala.
- **Jugar ahora** inicia una partida con cinco bots. Desde **Entrenamiento** puedes elegir entre uno y siete o resolver preguntas por tema.
- **Crear sala** genera un código de seis caracteres. En otra pestaña usa otro nombre, pulsa **Unirse con código** y marca que estás listo. El anfitrión puede iniciar la partida cuando todos estén listos.
- **En línea** en el selector junto a **Jugar ahora** busca una sala abierta o crea una nueva si no hay cupo. Las salas competitivas admiten de 2 a 30 personas. Cada participante tiene un punto de salida distinto.

## Salas por tema

Al crear una sala competitiva puedes escribir un tema de 3 a 40 caracteres, por ejemplo «ciberseguridad». La sala se abre al instante y el servidor pide a Amazon Bedrock 24 preguntas en español para principiantes. Mientras se preparan, la sala muestra «Preparando preguntas» y no se puede iniciar. A los 20 segundos como máximo la sala queda con las preguntas del tema o con el banco del juego.

- Bedrock se usa solo antes de la partida. Nunca califica respuestas ni se llama durante un duelo. El servidor califica con `gradeQuestionAnswer()` y envía la solución únicamente después del intento.
- El modelo es el que indica `BEDROCK_MODEL_ID`. Sin región de AWS ni modelo configurados, la sala usa el banco del juego sin llamar a Bedrock.
- Si hay menos de 8 preguntas válidas, el tema se rechaza o Bedrock falla, la sala sigue abierta y juega con las 64 preguntas del banco.
- El gasto está limitado a 3 generaciones por jugador cada 10 minutos y 30 en todo el servidor cada hora. Superado el límite, la sala usa el banco del juego.
- Las salas por tema solo se unen con el código. No aparecen en **En línea** ni en la lista de salas.
- Estas partidas no suman a la clasificación y no se guardan en Neon. La pantalla final lo indica. Las preguntas viven solo en la memoria del servidor.

## Cámara y orientación

La partida empieza en primera persona a la altura del visor de Kestrel 07. Pulsa **V** o toca el botón de cámara para cambiar a la vista aérea. El juego recuerda tu selección. En **Configuración → Audio y Cámara** puedes ajustar el campo de visión, la sensibilidad de giro y el movimiento de cámara. El zoom se aplica en la vista aérea.

El haz de luz señala el reactor central. En los cruces, los carteles indican el distrito al que entras. El cono del minimapa muestra hacia dónde miras. Los rombos con un signo de pregunta identifican los cofres.

## Controles

| Acción | Control |
| --- | --- |
| Moverte | WASD o palanca táctil. En primera persona, W avanza hacia donde miras |
| Mirar en primera persona | Haz clic en el mapa y mueve el ratón. También puedes arrastrar en pantalla o girar con ← y → |
| Cambiar cámara | V o botón de cámara |
| Soltar el cursor | Esc. Se libera automáticamente al recibir una pregunta o abrir el menú |
| Abrir un cofre | Acércate y responde correctamente a su pregunta |
| Iniciar un duelo | Acércate a un rival sin una pared de por medio |
| Responder | Toca una opción o pulsa 1, 2 o 3 |
| Reforzar escudo | Q o botón de escudo, cuesta 20 de energía |
| Impulsarte | Shift o botón de impulso, cuesta 15 de energía |
| Abrir el menú | P o botón de pausa. La partida sigue en curso |

Hay 64 preguntas de nivel inicial sobre la nube, internet, programación, seguridad y matemáticas. Tienes 15 segundos para elegir entre tres opciones.

La flecha indica el rival disponible más cercano. El servidor concede un intento a cada jugador y aplica 35 de daño al rival del primero que acierte. El escudo absorbe el daño antes que la vida. Si ambos fallan o se acaba el tiempo sin aciertos, nadie recibe daño del duelo. Al terminar la pregunta hay 4,2 segundos para reposicionarte. Los jugadores eliminados pueden seguir la partida como espectadores.

Hay 24 cofres dorados y cuatro violetas cerca del centro. Los dorados suman hasta 25 de vida, 25 de escudo y 15 de energía. Los violetas dan el doble. Solo recibes el botín si aciertas. Mientras respondes, el cofre está reservado para ti y la tormenta sigue activa. Si fallas, se acaba el tiempo o eliges **Dejar cofre**, el cofre queda disponible y puedes volver a intentarlo después de alejarte. Cada cofre se consume una vez por partida y permanece disponible si tienes todo al máximo.

## Demo y servicios

La cuenta de invitado se conserva mientras mantengas la pestaña y el nombre. Sin Neon, el servidor mantiene en memoria los últimos 4000 resultados competitivos individuales y el último entrenamiento de hasta 1000 jugadores. Se pierden al reiniciar el servidor. El entrenamiento nunca suma puntos competitivos.

Para utilizar integraciones, copia `.env.example` a `.env`. Los secretos se leen en el servidor. La interfaz muestra preguntas del banco local y un informe basado en el desempeño si Amazon Bedrock no está disponible.

| Componente | Configuración |
| --- | --- |
| API y Socket.IO en EC2 | Dockerfile y docker-compose.yml. Configura APP_URL con el origen del cliente si tiene dominio propio. |
| Cliente en Amplify | VITE_API_URL apunta a la API pública HTTPS. VITE_SOCKET_URL es opcional si usa el mismo origen. |
| Amazon Bedrock | AWS_REGION y BEDROCK_MODEL_ID, con acceso desde el rol del servidor. Se usa para práctica, análisis posterior y para preparar las preguntas de las salas por tema antes de la partida. Nunca califica respuestas durante el juego. |
| Secrets Manager | AWS_REGION y AWS_SECRET_NAME |
| CloudWatch | Métricas de servidor en producción cuando hay región configurada |
| S3 y CloudFront | VITE_ASSETS_URL para la portada en assets/sector-zero.png. Se conserva una copia local. |
| Neon PostgreSQL | DATABASE_URL y [migración](drizzle/0000_initial_schema.sql) para la clasificación persistente |

Consulta [Arquitectura](docs/ARCHITECTURE.md), [Despliegue en AWS](docs/AWS_DEPLOYMENT.md), [Neon](docs/NEON_SETUP.md) y [arte de portada](docs/PORTADA.md). La autenticación de juego es de invitado. Los recursos de Cognito del CDK no habilitan por sí solos el inicio de sesión.

## Verificación

```sh
npm test
npm run lint
npm run build
npm run test:network
npm run test:network -- --royale
npm run preview
```

La prueba de red inicia un servidor aislado con las integraciones externas desactivadas. Dos clientes completan una partida competitiva y uno juega contra un bot. Se comprueban los cofres, el ganador, el perfil, la clasificación, la práctica y el informe. Luego se llena una sala con 30 clientes y se comprueba el rechazo del intento 31. Con la opción `--royale` los 30 participantes se mueven y resuelven preguntas hasta la última eliminación. La vista previa sirve la compilación y el servidor de juego juntos en el puerto 3000. Detén el servidor de desarrollo si ya ocupa ese puerto.
