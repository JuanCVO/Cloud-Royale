# 01 · Proyecto local y acceso de invitados

> Guía de implementación · [Spec de referencia](../../.kiro/specs/base-e-invitados/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Quiero crear desde una carpeta vacía **Cloud Royale · The Last Architect**, un juego web de preguntas en español. En la demo, una persona abre el juego, elige nombre y traje y puede jugar sin registrarse. Primero dejemos lista la entrada al juego.

## Qué necesito

- Usa Node.js 24, npm y TypeScript. Sirve React 19 y Vite desde Express con Socket.IO en el mismo puerto 3000. Usa Tailwind CSS y Zustand. Separa `src/`, `server/` y `shared/`. Incluye el archivo de bloqueo de npm.
- Quiero una portada con el menú a la izquierda y el personaje a la derecha. El título y los controles van en HTML. Si dispones de la ilustración de Sector Zero, úsala en `public/assets/sector-zero.png`. Si falta, deja el menú utilizable e indica qué recurso falta.
- Propón un nombre tipo Nova1234. Permite editarlo, elegir una de cuatro paletas de Kestrel 07 y acceder a jugar, crear sala, unirse con código, entrenamiento, perfil, clasificación y configuración. La vista 3D y las partidas vendrán en etapas posteriores.
- Al elegir una acción que requiera identidad, crea la sesión con `POST /api/auth/guest`. Limpia el nombre en el servidor y acepta un resultado de 2 a 18 caracteres. Devuelve una identidad y un token de invitado válido durante 24 horas. Verifícalo al abrir Socket.IO. Si ya tengo una conexión con el mismo nombre, reutilízala. En el cliente mantén el token solo en memoria.
- Quiero poder desarrollar, compilar, previsualizar, comprobar tipos y ejecutar pruebas con npm. Debe arrancar sin archivo de secretos, sin AWS y sin base de datos.

## Cómo lo probaré

Desde una instalación limpia abriré el menú, probaré un nombre vacío y otro con tildes, y verificaré que un socket sin sesión sea rechazado. Comprueba que `GET /api/health` responde y que un fallo de conexión permite reintentar. Usa `node:test` para la limpieza de nombres. Deja los servicios y partidas pendientes claramente identificados.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/base-e-invitados/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
