# Implementation Plan: Preguntas, cofres y supervivencia

## Overview

> [Prompt de referencia](../../../prompts/base/04-preguntas-y-supervivencia.md) · [Guía y alcance](../../../prompts/README.md)

Integrar el banco de preguntas con los duelos y cofres. Resolver los efectos de la tormenta, las eliminaciones y el cierre de la partida.

## Tasks

- [x] 1. Preparar y filtrar el banco local
  - Validar identificadores, opciones, solución única y ausencia de campos privados en `toClientQuestion`.
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Emparejar rivales y validar envíos
  - Implementar `pairRivals` y `handleSubmitAnswer` con exclusión de intentos ya respondidos.
  - _Requirements: 2.1, 2.2_

- [x] 3. Resolver el duelo una sola vez
  - Aplicar daño y recuperación en `resolveDuel`. Probar dos fallos y vencimiento.
  - _Requirements: 2.3, 2.4, 2.5_

- [x] 4. Reservar y liberar cofres
  - Implementar `checkChest` y `resolveChest`. Probar dos jugadores, límites de recursos, reintentos y demora de bots.
  - _Requirements: 3.1, 3.2, 3.3_

- [x] 5. Gestionar habilidades, consumibles y tormenta
  - Conectar `executeAbility`, `movePlayer` y `computeStormState` al ciclo de sala.
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.6, 4.7_

- [x] 6. Cerrar la partida
  - Emitir `match:finished` con posiciones únicas y cubrir el resultado en `roomManager.test.ts` y `smoke.ts`.
  - _Requirements: 4.5_

- [ ] 7. Contrastar cofre y duelo fuera de la zona
  - Comparar con reloj controlado el daño recibido durante cada tipo de pregunta y al volver al movimiento.
  - _Requirements: 2.5, 3.1, 4.4_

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
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7"] }
  ]
}
```
