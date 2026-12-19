# Diseño · Resultados, perfil y clasificación

## Overview

> [Prompt de referencia](../../../prompts/base/06-resultados-y-clasificacion.md) · [Guía y alcance](../../../prompts/README.md)

La posición final, la puntuación y las estadísticas se calculan al cerrar la partida. La API consulta el historial disponible para construir el perfil y la clasificación.

## Architecture

```mermaid
flowchart TD
    F["finishMatch"] --> S["Calcular posiciones y score"]
    S --> M["SessionResults.record"]
    M --> T{"Competitiva sin procesar"}
    T -->|Sí| D["persistCompetitiveMatchResult"]
    D --> E["match:finished"]
    T -->|No| E
    E --> R["ResultsScreen"]
```

`shared/rules.ts` calcula puntos y nivel. Por ejemplo, un segundo puesto con dos eliminaciones y 460 puntos brutos por preguntas suma 300 + 100 + 420 = 820. El orden final depende de la supervivencia. El puntaje sirve para el acumulado.

## Components and Interfaces

`GET /api/leaderboard?tab=weekly` usa una ventana móvil. `global` y `score` ordenan por puntaje, `victories` por victorias, `accuracy` por proporción acumulada y `aws` por aciertos del subconjunto de categorías. `GET /api/profile/:playerId` devuelve `profile` y `practice`. Una consulta persistente exitosa con cero filas sigue siendo válida. En caso de error se elige memoria sin fusionar las dos fuentes.

## Data Models

`server/game/sessionResults.ts` mantiene una lista acotada y un mapa por `playerId` para la última práctica. Al reiniciar se pierden ambos. `server/db/schema.ts` y `drizzle/0000_initial_schema.sql` definen siete tablas.

| Tablas | Uso |
| --- | --- |
| `players`, `player_sessions` | Identidad, avatar y hash de sesión |
| `questions` | Banco de preguntas |
| `matches`, `match_players` | Cabecera de partida y resultado por persona |
| `question_attempts`, `player_stats` | Intentos individuales y acumulados |

## Correctness Properties

### Property 1: Aislamiento del entrenamiento

Añadir una práctica al historial de un jugador debe mantener intactos su puntaje competitivo y su número de partidas clasificadas.

**Validates: Requirements 2.2**

## Error Handling

`server/db/client.ts` distingue lectura HTTP y transacciones. Antes de insertar, busca `matchId`. La operación excluye bots y filtra intentos por identidad humana. `room.matchPersisted` evita repetir la llamada desde la sala y `persistedToNeon` comunica el resultado. Un fallo de escritura deja la copia del proceso. La versión consultada carece de una cola de reintentos.

## Testing Strategy

`shared/rules.test.ts` comprueba la fórmula. `server/game/roomManager.test.ts` cubre la clasificación local y `server/game/smoke.ts` comprueba perfil y práctica por HTTP. La repetición de una transacción en PostgreSQL requiere una base de pruebas separada.
