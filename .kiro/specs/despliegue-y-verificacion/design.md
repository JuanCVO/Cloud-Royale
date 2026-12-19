# Diseño · Despliegue y verificación de la demo

## Overview

> [Prompt de referencia](../../../prompts/base/08-despliegue-y-verificacion.md) · [Guía y alcance](../../../prompts/README.md)

El mismo servidor Node gestiona la API y los eventos de juego. Puede servir también la interfaz compilada o recibir conexiones desde el cliente publicado en Amplify.

## Architecture

```mermaid
flowchart LR
    B["Navegador"] --> N["Nginx HTTP en 80"]
    N --> E["Node y Socket.IO en 3000"]
    B -.-> A["Cliente opcional en Amplify"]
    B -.-> F["CloudFront con OAC"]
    F --> S["S3 privado"]
    E -.-> D["Neon"]
    E -.-> W["Secrets Manager, Bedrock y CloudWatch"]
```

`Dockerfile` compila con `npm ci` y copia el paquete de ejecución. `docker-compose.yml` usa `.env` para el servidor y monta `nginx/nginx.conf`. El proxy incluido escucha HTTP. El puerto 443 declarado en la red de EC2 requiere una terminación TLS configurada aparte. `amplify.yml` define compilación y artefactos. La reescritura de rutas de la SPA se documenta para la consola.

## Components and Interfaces

- `infrastructure/lib/cloud-royale-stack.ts` define los recursos y las salidas de CDK. Cognito dispone de un grupo y un cliente. El inicio del juego usa `/api/auth/guest`.
- La regla de EventBridge se programa cada seis horas. La función del stack usa `Code.fromInline` con una respuesta de ejemplo. `lambda/leaderboard-maintenance.ts` y `lambda/post-match-report.ts` existen como fuentes separadas. El informe del juego se sirve en Express.
- `server/aws/secretsManager.ts` conserva las variables presentes y lee una lista limitada de claves. `server/aws/cloudwatch.ts` condiciona la publicación a región y producción. Entre las métricas solicitadas figuran `ApiResponseTimeMs`, `ConnectedPlayers` y `ActiveMatches`.
- `src/main.tsx` activa la portada remota tras cargarla. `src/index.css` conserva `/assets/sector-zero.png`. Las variables `VITE_` se usan para orígenes públicos. `APP_URL` corresponde al origen del cliente aceptado por el servidor.

## Data Models

`GET /api/health` devuelve el estado general, el entorno, las estadísticas del servidor y un objeto `integrations`. Cada integración tiene sus propios campos. Para Neon se distingue la configuración de la conexión comprobada.

## Correctness Properties

### Property 1: Aislamiento de las partidas de prueba

Las dos variantes de la prueba de red deben apuntar a un servidor local aislado y dejar sin configurar las integraciones de AWS y Neon.

**Validates: Requirements 4.1, 4.2**

## Error Handling

Si la portada remota no carga, se mantiene la imagen local. Si falla la consulta del secreto, el servidor conserva las variables de entorno que ya tenía. El diagnóstico permite comprobar qué integraciones quedaron disponibles.

## Testing Strategy

`server/game/smoke.ts` inicia un servidor hijo con un puerto local aleatorio y las integraciones externas desactivadas. Usa el banco en el proceso de prueba para resolver preguntas recibidas por los clientes. El modo normal comprueba la sala llena y la salida de invitados. El modo extendido envía movimientos y respuestas. Ambos cierran sockets y proceso al terminar.

El script `lint` ejecuta `tsc --noEmit` con la configuración raíz. `infrastructure` y `lambda` quedan fuera de esa comprobación. Las pruebas con 30 sockets no miden el rendimiento gráfico de 30 dispositivos.

Ver [despliegue](../../../docs/AWS_DEPLOYMENT.md), [Neon](../../../docs/NEON_SETUP.md) y [costos](../../../docs/COST_CONTROL.md).
