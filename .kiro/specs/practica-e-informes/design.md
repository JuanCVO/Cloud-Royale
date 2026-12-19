# Diseño · Práctica individual e informes con Bedrock

## Overview

> [Prompt de referencia](../../../prompts/base/07-practica-e-informes.md) · [Guía y alcance](../../../prompts/README.md)

La API ofrece dos operaciones independientes del ciclo de la partida. Una entrega un ejercicio y la otra interpreta el resultado del jugador.

## Architecture

```mermaid
sequenceDiagram
    participant C as Pantalla
    participant A as API
    participant E as cloudIntelligenceEngine
    participant B as Amazon Bedrock
    C->>A: POST con token y datos
    A->>E: Petición validada
    opt Región y modelo configurados
        E->>B: ConverseCommand
        B-->>E: Texto o error
    end
    alt JSON aceptado
        E-->>A: amazon-bedrock
    else Sin respuesta válida
        E-->>A: validated-bank o deterministic-fallback
    end
    A-->>C: Contenido y generatedBy
```

## Components and Interfaces

| Ruta POST | Entrada | Respuesta |
| --- | --- | --- |
| `/api/intelligence/training-scenario` | `topic` validado en `server.ts` | `challenge` con opciones, respuesta y explicación para práctica individual |
| `/api/intelligence/report` | Estadísticas `MatchPlayerResult` verificadas en su formato | `report` con resumen, fortalezas, debilidades, ruta y consejo |

Ambas rutas consultan `verifyBearerToken` y validan el cuerpo con Zod. Un cuerpo inválido recibe HTTP 400. El informe se basa en las estadísticas enviadas por el navegador y no modifica el marcador.

`TrainingSetupScreen.tsx` compara la elección con la solución recibida. Para los duelos y cofres, `toClientQuestion` omite la solución y la explicación. `ResultsScreen.tsx` solicita el informe al mostrar la posición propia. El motor acepta un resumen y una lista `recommendedPath`. Completa fortalezas y debilidades ausentes con el desglose por categoría.

## Data Models

`BedrockTrainingChallenge` agrupa escenario, pregunta, opciones, respuesta y explicación. `PostMatchIntelligenceReport` contiene el resumen y las recomendaciones. El campo `generatedBy` distingue el origen en ambos casos.

## Correctness Properties

### Property 1: Origen del contenido

Cuando falta la configuración del modelo, el ejercicio debe indicar `validated-bank` y el informe `deterministic-fallback`.

**Validates: Requirements 2.3, 3.3**

## Error Handling

`server/aws/cloudIntelligenceEngine.ts` contiene los dos prompts de ejecución de la aplicación. El límite es 550 tokens. La temperatura del ejercicio es 0,5 y la del informe 0,35. Para la práctica se comprueban pregunta, opciones y coincidencia exacta de la respuesta. `architecture_scenario` recurre a cómputo, almacenamiento, redes o seguridad. El ejercicio local lleva `modelId: null`.

Si la invocación falla o el contenido no supera la validación, el servidor recurre al banco o al informe calculado a partir de las estadísticas.

## Testing Strategy

`server/game/smoke.ts` desactiva las integraciones, solicita `networking` y comprueba que el informe se identifica como `deterministic-fallback`. Quedan separados los casos de JSON malformado, la respuesta sin opciones válidas y la invocación con un modelo real.
