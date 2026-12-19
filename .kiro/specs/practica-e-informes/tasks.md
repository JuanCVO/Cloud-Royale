# Implementation Plan: Práctica individual e informes con Bedrock

## Overview

> [Prompt de referencia](../../../prompts/base/07-practica-e-informes.md) · [Guía y alcance](../../../prompts/README.md)

Conectar el ejercicio individual y el informe de rendimiento a las rutas protegidas y comprobar que el juego funciona sin Bedrock.

## Tasks

- [x] 1. Definir las rutas protegidas
  - Validar el portador de la sesión, el tema y la estructura del resultado en `server.ts`.
  - _Requirements: 1.1, 2.1, 3.1_

- [x] 2. Generar y presentar el ejercicio individual
  - Integrar `generateBedrockTrainingScenario` con el selector y la corrección en `TrainingSetupScreen.tsx`.
  - _Requirements: 1.1, 1.2, 1.3, 2.3_

- [x] 3. Construir el informe y su alternativa local
  - Integrar `generatePostMatchReport` con `ResultsScreen.tsx` y etiquetar el origen.
  - _Requirements: 2.1, 2.2, 2.3_

- [x] 4. Mantener la partida independiente del modelo
  - Calificar en `RoomManager` y comprobar ejercicio e informe en la prueba de red sin configuración externa.
  - _Requirements: 3.2, 3.3_

- [ ] 5. Cubrir respuestas defectuosas mediante un cliente simulado
  - Probar opciones duplicadas, respuesta ausente, JSON incompleto y error de servicio.
  - _Requirements: 1.2, 2.2, 3.3_

- [ ] 6. Validar la ruta de éxito en un entorno AWS autorizado
  - Comprobar una pregunta y un informe con `generatedBy` igual a `amazon-bedrock` y registrar el modelo utilizado.
  - _Requirements: 1.1, 2.1, 2.3_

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
    { "id": 5, "tasks": ["6"] }
  ]
}
```
