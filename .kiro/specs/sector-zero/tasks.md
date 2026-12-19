# Implementation Plan: Sector Zero y geometría compartida

## Overview

> [Prompt de referencia](../../../prompts/base/02-sector-zero.md) · [Guía y alcance](../../../prompts/README.md)

Definir el plano que comparten el servidor y el cliente, distribuir los recursos y verificar la navegación entre distritos.

## Tasks

- [x] 1. Definir el plano, los distritos y las categorías
  - Publicar `MAP_DATA` y `getRegionAt` en `shared/mapData.ts`.
  - _Requirements: 1.1_

- [x] 2. Distribuir recursos y salidas
  - Separar extremos con `targetId`, marcar los cofres centrales como raros y verificar las distancias entre salidas.
  - _Requirements: 1.2, 2.1_

- [x] 3. Resolver movimiento y rutas
  - Compartir las pruebas círculo-rectángulo con la navegación de `server/game/navigation.ts`.
  - _Requirements: 2.2, 2.3_

- [x] 4. Convertir el mapa al espacio de Three.js
  - Implementar la escala 1:20 en `shared/world3d.ts` y validar la conversión inversa en `shared/rules.test.ts`.
  - _Requirements: 3.1, 3.2_

- [ ] 5. Recorrer los dos circuitos de portales en una partida
  - Confirmar el destino de cada extremo y el regreso después de que termine el tiempo de espera.
  - _Requirements: 1.2, 2.2_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3", "4"] },
    { "id": 3, "tasks": ["5"] }
  ]
}
```
