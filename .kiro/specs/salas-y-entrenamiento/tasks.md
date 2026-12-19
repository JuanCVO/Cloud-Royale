# Implementation Plan: Salas, sincronización y entrenamiento con bots

## Overview

> [Prompt de referencia](../../../prompts/base/03-salas-y-entrenamiento.md) · [Guía y alcance](../../../prompts/README.md)

Conectar la sala de espera con la partida en tiempo real y comprobar el entrenamiento, la capacidad y la reconexión.

## Tasks

- [x] 1. Conectar creación, ingreso y juego rápido
  - Implementar las operaciones de `RoomManager` y los mensajes de error en el menú.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 2. Sincronizar la sala y la cuenta regresiva
  - Integrar `LobbyScreen.tsx` con `setReady`, `setSkin`, `requestStartMatch` y `leaveCurrentRoom`.
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 3. Ejecutar la simulación y recuperar sesiones desconectadas
  - Repartir salidas, normalizar entradas y restaurar el vínculo del socket mediante `joinRoom`.
  - _Requirements: 3.1, 3.2_

- [x] 4. Iniciar la práctica privada
  - Conectar selector, acceso directo, nombres [BOT] y navegación al mismo motor.
  - _Requirements: 4.1, 4.2_

- [x] 5. Comprobar la capacidad por Socket.IO
  - Ejecutar la prueba de red con 30 clientes, verificar el rechazo del siguiente y comparar las posiciones.
  - _Requirements: 1.3, 3.1_

- [ ] 6. Verificar cambios de anfitrión y reconexión con reloj controlado
  - Cubrir salida durante la cuenta, reingreso antes del límite y pérdida de conexión superior a 20 segundos.
  - _Requirements: 2.2, 2.3, 3.2_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5", "6"] }
  ]
}
```
