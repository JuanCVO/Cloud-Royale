# Diseño · Preguntas, cofres y supervivencia

## Overview

> [Prompt de referencia](../../../prompts/base/04-preguntas-y-supervivencia.md) · [Guía y alcance](../../../prompts/README.md)

El servidor crea los intentos, aplica el plazo de respuesta y administra las reservas. Un duelo involucra a dos jugadores y un cofre a uno.

## Architecture

```mermaid
sequenceDiagram
    participant A as Rival A
    participant R as RoomManager
    participant B as Rival B
    R->>R: Reservar pareja y fijar expiresAt
    R->>A: duel:question
    R->>B: duel:question
    A->>R: duel:answer incorrecta
    R-->>A: duel:miss
    B->>R: duel:answer
    alt Acierto recibido a tiempo
        R->>R: Liberar pareja y aplicar daño a A
    else Segundo fallo o vencimiento
        R->>R: Liberar pareja sin daño
    end
    R-->>A: duel:result
    R-->>B: duel:result
```

## Components and Interfaces

`shared/questionBank.ts` separa `QuestionRecord` de `ClientQuestionPayload`. `pickQuestion` alterna aleatoriamente entre categoría regional y mezcla. `selectDuelQuestion` prioriza tarjetas nuevas de la categoría, después cualquier nueva y finalmente el banco completo. `shuffleOptions` trabaja sobre una copia. En un duelo se unen los historiales antes de elegir. El generador de sumas deterministas se prueba aparte.

`server/game/roomManager.ts` reserva la pareja antes de intentar el siguiente emparejamiento. `answered` registra quién respondió. `resolveDuel` quita ambos bloqueos antes de resolver daño y eliminaciones. Un acierto del banco fácil en duelo aporta diez de energía. El escudo absorbe también el daño de la tormenta.

Un cofre tiene su propio `attemptId`. `checkChest` descarta máximos completos, reservas y cofres abiertos. `chest:answer` con texto vacío significa abandonar. `chest:result` distingue `opened`, `incorrect`, `expired` y `skipped`. Al abandonar se devuelven vacías la respuesta y la explicación. `lastChestId` evita la reapertura inmediata. Bots y humanos usan el mismo reloj.

## Data Models

Un `Duel` guarda la pareja, el identificador, la pregunta, el plazo y el conjunto de jugadores que respondieron. Un intento de cofre guarda el nodo reservado. Los valores de habilidades y tormenta se aplican a partir del reloj del servidor.

| Acción | Efecto | Espera |
| --- | --- | --- |
| Escudo | Hasta +15 por 20 de energía | 7 s |
| Impulso | Hasta 175 unidades en ocho pasos con colisiones por 15 de energía | 5 s |
| Cristal | Energía según nodo | 28 s por nodo |
| Estación | Hasta +35 de vida | 25 s por estación |
| Portal | Transporte al destino asociado con desplazamiento de salida | 6 s por jugador |

`shared/rules.ts` interpola radios de 1750 a 1750, 1100, 700, 400 y 160. El daño exterior por segundo es 0, 2, 5, 8 y 12. En muerte súbita el radio baja cuatro unidades por segundo y el daño sube a 18. El duelo suspende ese daño y el cofre lo mantiene.

## Correctness Properties

### Property 1: Un intento por participante

Para un mismo duelo, repetir una respuesta o enviar un identificador ajeno debe dejar sin cambios la vida y el escudo de los rivales.

**Validates: Requirements 2.2, 2.3**

## Error Handling

Si vence el plazo del duelo sin acierto, el servidor libera a la pareja sin daño de combate. Si caduca un intento de cofre, el recurso queda disponible y el jugador debe salir del radio para reintentar.

## Testing Strategy

`shared/rules.test.ts` cubre banco, proyección de preguntas, absorción, tormenta y cálculo de puntos. `server/game/roomManager.test.ts` usa un reloj controlado para comprobar exclusión, duplicados, fallos, tiempos, botín, bots y eliminación. Caso de control para `applyDamageWithShield` con 100 de vida y 20 de escudo frente a 35 de daño, resultado de 85 de vida y cero de escudo.
