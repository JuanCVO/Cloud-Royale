# Cloud Royale · Verificación y registro de Kirothon

## Estructura documentada del proyecto

El repositorio organiza el juego, las [reglas de steering](../.kiro/steering/), los [documentos generales de especificaciones](../.kiro/specs/requirements.md), las [ocho specs modulares con sus prompts](../prompts/README.md), el [arte de portada](PORTADA.md) y los prompts de [QR](../prompts/01-entrar-con-qr.md) y [salas temáticas](../prompts/02-salas-por-tema-con-ia.md).

## Comprobaciones locales ejecutadas

La ejecución local utilizó Windows, Node.js 24 y las dependencias del repositorio. La compilación de prueba se ejecutó en un directorio temporal para conservar `dist/`.

| Comando | Resultado observado |
| --- | --- |
| `npm test` | 30 pruebas superadas, 0 fallidas, 0 omitidas. Se emitió un aviso de obsolescencia de `require("three")`. |
| `npm run lint` | `tsc --noEmit` terminó con código 0. El proyecto raíz excluye los directorios independientes de infraestructura y Lambda. |
| `npm run build -- --outDir <directorio-temporal>` | Vite transformó 1753 módulos. Finalizó con avisos por fragmentos mayores de 500 kB y por la ruta externa de salida. |
| `npm run test:network` | Partida competitiva de dos personas, entrenamiento, perfil, clasificación e informe local. Se comprobaron 30 salidas, 30 posiciones finales y el rechazo del intento 31. |
| `npm run test:network -- --royale` | Partida completa con 30 clientes de prueba, 29 eliminaciones y un ganador. Se observaron 104 duelos y 10 cofres abiertos en 90 segundos. |

Los tiempos, los duelos y los cofres varían entre partidas. [La prueba de red](../server/game/smoke.ts) ejecuta un servidor local sin usar Neon ni AWS y simula clientes Socket.IO. Las pruebas visuales en equipos reales y las validaciones con servicios externos de AWS se ejecutan sobre el despliegue en vivo.

## Cómo conservar evidencia de una sesión de Kiro

1. **Antes de iniciar**, registra el estado con `git rev-parse HEAD` y `git status --short`, y anota el objetivo de la sesión.
2. **Durante la sesión**, guarda el prompt enviado, las decisiones de revisión y los archivos generados. En Kiro IDE, revisa el historial de la carpeta para localizar sesiones disponibles ([guía de historial de Kiro](https://kiro.dev/docs/ide/chat/)).
3. **Al terminar**, en Kiro IDE haz clic derecho en la pestaña del chat y elige **Export Chat**. El ZIP conserva los metadatos y la conversación en `session.json` y `messages.jsonl` ([guía oficial de exportación](https://kiro.dev/docs/ide/chat/chat-export/)). Si utilizas Kiro CLI, puedes guardar el hilo activo con `/transcript save sesion.md` ([referencia de comandos](https://kiro.dev/docs/cli/reference/slash-commands/)).
4. **Relaciona el cambio con su prueba**. Registra el criterio, el comando, el resultado, el commit final y la demostración. Antes de compartir una copia, revisa que no contenga datos personales, tokens ni secretos.

## Plantilla de registro por sesión

Duplica la tabla por sesión y completa los campos verificados.

| Dato | Registro |
| --- | --- |
| Fecha, zona horaria y participantes | |
| Objetivo de la sesión | |
| Commit inicial | |
| Prompt enviado y sesión exportada | |
| Spec, criterios y tareas trabajadas | |
| Archivos modificados y decisiones de revisión | |
| Pruebas ejecutadas y resultado observado | |
| Commit final | |
| Captura o grabación de la demostración | |
| Observaciones | |

Para **QR**, la validación incluye una prueba con un portátil y dos celulares. Para **salas temáticas**, incluye mostrar una pregunta generada con Amazon Bedrock y comprobar también el comportamiento sin credenciales.
