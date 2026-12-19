# Implementation Plan: Resultados, perfil y clasificación

## Overview

> [Prompt de referencia](../../../prompts/base/06-resultados-y-clasificacion.md) · [Guía y alcance](../../../prompts/README.md)

Calcular los resultados, mantener separados el historial local y la práctica, y comprobar la clasificación con y sin Neon.

## Tasks

- [x] 1. Calcular y presentar las posiciones finales
  - Conectar `calculateMatchScore` con `finishMatch` y `ResultsScreen.tsx`.
  - _Requirements: 1.1, 1.2_

- [x] 2. Separar práctica y resultados competitivos
  - Acotar las dos colecciones de `SessionResults` y excluir bots de los acumulados.
  - _Requirements: 2.1, 2.2_

- [x] 3. Crear el esquema y la transacción de cierre
  - Definir las siete tablas, comprobar `matchId` y actualizar estadísticas de humanos en la misma transacción.
  - _Requirements: 4.1_

- [x] 4. Integrar seis vistas y el perfil
  - Conectar `LeaderboardScreen.tsx` y `ProfileScreen.tsx` con las fuentes persistente y local.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 4.2_

- [x] 5. Comprobar puntuación y aislamiento en memoria
  - Probar la ventana de siete días, el cálculo acumulado y que practicar no aumente las partidas competitivas.
  - _Requirements: 1.1, 2.2, 3.2, 3.3, 3.4_

- [ ] 6. Validar idempotencia y reversión en Neon de pruebas
  - Aplicar la migración en un entorno aislado, repetir un identificador y comprobar que un fallo parcial deja intactos los totales.
  - _Requirements: 4.1, 4.2_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4"] },
    { "id": 3, "tasks": ["5"] },
    { "id": 4, "tasks": ["6"] }
  ]
}
```
