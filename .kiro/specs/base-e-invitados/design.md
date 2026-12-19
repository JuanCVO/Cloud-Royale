# Diseño · Proyecto local y acceso de invitados

## Overview

> [Prompt de referencia](../../../prompts/base/01-base-e-invitados.md) · [Guía y alcance](../../../prompts/README.md)

El menú solicita una identidad de invitado para acceder con la misma sesión a la API y a Socket.IO.

## Architecture

`server.ts` crea un servidor HTTP compartido. En desarrollo monta Vite como middleware. En producción o vista previa sirve la compilación. `src/main.tsx` monta `App.tsx`, que elige la pantalla desde `src/store/gameStore.ts`. `TitleScreen.tsx` mantiene el nombre, el diálogo activo y la acción en curso. El catálogo proviene de `Skin/src/character/characterConfig.ts` a través de `shared/rules.ts`.

La ilustración tiene su propio [prompt de portada](../../../docs/PORTADA.md). Los botones y textos siguen siendo elementos de la interfaz. La variable pública `VITE_ASSETS_URL` permite cambiar el origen de los recursos.

## Components and Interfaces

```mermaid
sequenceDiagram
    participant U as Menú
    participant C as socketClient
    participant A as Express
    participant S as Socket.IO
    U->>C: authenticateGuest(nombre, traje)
    alt Usuario conectado con el mismo nombre
        C-->>U: Identidad existente
    else Nueva sesión
        C->>A: POST /api/auth/guest
        A-->>C: token y player
        C->>S: handshake con auth.token
        S->>S: Verificar hash y expiración
        S-->>C: Conexión o error
    end
```

## Data Models

`server/auth/authService.ts` genera tokens aleatorios y guarda la sesión por HMAC-SHA256 durante 24 horas. La clave de respaldo se genera al arrancar el proceso. La verificación consulta memoria incluso cuando se registra la sesión en Neon. Reiniciar el proceso pierde esas sesiones. `PATCH /api/auth/skin` permite actualizar el traje con autorización.

`VerifiedSession` identifica al jugador con `playerId`, `username`, `skinId`, `authProvider` y `expiresAt`.

## Correctness Properties

### Property 1: Validez de la sesión

Un token ausente, desconocido o vencido debe producir el rechazo del intento de conexión antes de aceptar eventos de juego.

**Validates: Requirements 3.3**

## Error Handling

La API valida el cuerpo con Zod antes de limpiar el nombre. El límite bruto es 24 caracteres. `sanitizeNickname` limita el resultado a 18. `src/net/socketClient.ts` limita la petición de invitado a ocho segundos. El menú libera la acción en curso al finalizar. Los ajustes pueden ir a `localStorage`, el token permanece en el estado de JavaScript.

## Testing Strategy

`shared/rules.test.ts` prueba el saneamiento. `server/game/smoke.ts` utiliza sesiones reales contra el servidor local. Comprobar expiración y rechazo de un token requiere casos adicionales.
