# Implementation Plan: Proyecto local y acceso de invitados

## Overview

> [Prompt de referencia](../../../prompts/base/01-base-e-invitados.md) · [Guía y alcance](../../../prompts/README.md)

Preparar el servidor local y la portada, enlazar las sesiones de invitado y comprobar los rechazos de autenticación.

## Tasks

- [x] 1. Configurar la aplicación TypeScript y su servidor HTTP
  - Definir los scripts en `package.json` y alternar Vite y archivos compilados en `server.ts`.
  - _Requirements: 1.1, 1.2_

- [x] 2. Publicar el estado de las integraciones opcionales
  - Responder a `GET /api/health` aunque falten las variables externas.
  - _Requirements: 1.3_

- [x] 3. Construir la portada y validar la identidad
  - Conectar `TitleScreen` con el catálogo y probar `sanitizeNickname` en `shared/rules.test.ts`.
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 4. Autenticar las peticiones y la conexión en tiempo real
  - Enlazar `createGuestSession`, `authenticateGuest` y `verifyBearerToken` sin persistir el token en el navegador.
  - _Requirements: 3.1, 3.2, 3.3_

- [ ] 5. Probar las rutas de rechazo y la caducidad
  - Verificar una entrada que queda vacía tras la limpieza y el rechazo de conexiones sin sesión o con sesión de más de 24 horas.
  - _Requirements: 2.2, 3.3_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4"] },
    { "id": 3, "tasks": ["5"] }
  ]
}
```
