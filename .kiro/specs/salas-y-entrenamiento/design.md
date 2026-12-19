# Diseño · Salas, sincronización y entrenamiento con bots

## Overview

> [Prompt de referencia](../../../prompts/base/03-salas-y-entrenamiento.md) · [Guía y alcance](../../../prompts/README.md)

La sala competitiva comprueba la preparación de los jugadores antes de iniciar la cuenta atrás. En entrenamiento se pasa directamente a la simulación.

## Architecture

```mermaid
stateDiagram-v2
    [*] --> waiting: competitive
    [*] --> playing: training
    waiting --> countdown: inicio autorizado
    countdown --> waiting: salida
    countdown --> playing: pasan 3 s
    playing --> finished: queda como máximo un superviviente
    finished --> [*]: sala vacía
    waiting --> [*]: sala vacía
    playing --> [*]: salida del humano en práctica
```

## Components and Interfaces

`server.ts` toma la identidad del socket y valida el cuerpo. `RoomManager` asocia códigos con salas y sockets con participantes. `room:create`, `room:join`, `room:quick_play` y `room:start` responden mediante confirmación. `roomRequest` en `src/net/socketClient.ts` espera hasta ocho segundos. `room:ready` y `room:skin` actualizan `room:state`. Si sale el anfitrión en espera se elige a otro humano disponible.

`match:started` identifica mapa, sala y modo. Cada 50 ms, `tickRoom` integra las direcciones de `player:input` con velocidad base de 220 unidades por segundo, resuelve colisiones y emite `MatchTickPayload` por `match:tick`. Los bots escogen rutas con `nextWaypoint`. `TrainingSetupScreen.tsx` configura la cantidad y `src/App.tsx` atiende el acceso directo.

## Data Models

`RoomStatePayload` comunica el código, modo, estado, anfitrión, participantes y cuenta regresiva. `MatchTickPayload` contiene el estado del mundo, la tormenta y las posiciones de los participantes.

## Correctness Properties

### Property 1: Salidas únicas

Para cualquier sala de hasta 30 participantes, el número de coordenadas iniciales distintas debe coincidir con el número de jugadores.

**Validates: Requirements 3.1**

## Error Handling

En competición un corte libera el cofre y anula la entrada de movimiento. `joinRoom` comprueba una identidad desconectada antes de rechazar entradas nuevas. Si continúa en duelo, reenvía su pregunta. Salir deliberadamente con rivales vivos provoca eliminación. En entrenamiento la salida destruye la sala privada.

## Testing Strategy

`server/game/smoke.ts` abre sesiones y sockets locales, inicia partidas y comprueba 30 posiciones iniciales únicas, traje del anfitrión y rechazo del cliente 31. Para probar la recuperación conviene interrumpir el transporte conservando el token. Recargar toda la pestaña pierde el estado en memoria.
