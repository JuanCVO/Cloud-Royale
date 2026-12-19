# 05 · Arena 3D, Kestrel 07 y controles

> Guía de implementación · [Spec de referencia](../../.kiro/specs/arena-3d/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Ya puedo jugar por Socket.IO. Ahora quiero entrar a Sector Zero en primera persona y reconocer dónde estoy sin abrir un tutorial. Construye la vista con Three.js y React Three Fiber usando el mapa y los eventos de las etapas anteriores.

## Lo que verá el jugador

- Distingue los nueve distritos con arquitectura, colores y carteles que indiquen el destino de cada cruce. Usa el haz del reactor como referencia, un minimapa con cono de visión, rombos para cofres y una guía al rival más cercano.
- Integra a Kestrel 07 con cuatro trajes, `arctic`, `shadow`, `desert` y `cobalt`. Reutiliza el modelo de `Skin/src/character/` si está disponible. Si partes de una carpeta sin recursos, crea allí un personaje original articulado con visor, armadura y animaciones. Comparte la geometría por traje y mantén poses independientes. Permite previsualizar el traje desde el menú y cambiarlo en la sala.
- Empieza a la altura del visor. V o el botón de cámara cambia a vista aérea. Quiero WASD, giro por ratón o arrastre, palanca táctil, Q para escudo y Mayús para impulso. Al abrir una pregunta libera el cursor, muestra tiempo y tres opciones y acepta toque o teclas 1, 2 y 3.
- Muestra recursos, zona y supervivientes. P abre el menú y la partida continúa. Al ser eliminado quiero poder seguir a distintos jugadores vivos.

## Rendimiento y validación

Aplica predicción local con Rapier y corrige con los datos del servidor. Interpola rivales. Evita renderizar React en cada fotograma. Añade ajustes de audio, cámara y gráficos persistentes, WebGPU cuando esté disponible y retorno a WebGL 2. Quiero ver métricas si las activo.

Prueba matemáticas de cámara, orientación de carteles, las 30 vistas iniciales y la independencia de 29 rivales. Distingue las pruebas de geometría en CPU de lo que realmente se ensaye en navegadores y celulares.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/arena-3d/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
