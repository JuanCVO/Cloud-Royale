# Diseño · Sector Zero y geometría compartida

## Overview

> [Prompt de referencia](../../../prompts/base/02-sector-zero.md) · [Guía y alcance](../../../prompts/README.md)

El servidor opera en coordenadas del plano. La arena convierte esas posiciones al espacio de Three.js y el minimapa las proyecta en su propia superficie.

## Architecture

```mermaid
flowchart LR
    M["MAP_DATA"] --> C["resolveCircleMapCollision"]
    M --> N["clearPath y nextWaypoint"]
    M --> P["shared/world3d.ts"]
    M --> H["Minimapa"]
    C --> R["RoomManager"]
    N --> R
    P --> G["WorldGeometry3D"]
```

## Components and Interfaces

Los portales Alpha comunican noroeste y sureste. Beta conecta noreste y suroeste. `getRegionAt` resuelve el distrito a partir del plano.

`X = (x − 1200) / 20` y `Z = (y − 1200) / 20`. La altura Y se obtiene con `groundHeightAt`. El relieve del centro no cambia la colisión en el plano. En `server/game/navigation.ts` se comprueba el camino con un radio configurable. Un duelo comprueba la visibilidad con radio 2 y el movimiento usa radio 16.

## Data Models

`shared/types.ts` describe `MapDefinition`, `RegionDefinition` y cada nodo del mundo. `shared/mapData.ts` conserva el inventario estático. La apertura de cofres y los temporizadores pertenecen a cada partida. Así dos salas pueden usar la misma geometría sin compartir botín.

| Fila del mapa | Oeste | Centro | Este |
| --- | --- | --- | --- |
| Norte | Compute City | Bedrock Lab | Storage Valley |
| Media | Network District | Cloud Nexus | Database City |
| Sur | Security Fortress | Logic Arena | DevOps Factory |

## Correctness Properties

### Property 1: Conversión reversible

El centro lógico debe proyectarse al origen. Convertir cualquier punto al espacio 3D y devolverlo al plano debe recuperar el punto de partida dentro de la tolerancia numérica.

**Validates: Requirements 3.1, 3.2**

## Error Handling

Si el movimiento propuesto deja al jugador fuera de los límites o dentro de un obstáculo, `resolveCircleMapCollision` ajusta su posición. Ante un camino bloqueado, `nextWaypoint` busca un punto intermedio.

## Testing Strategy

Un cambio de escala debe conservar el centro y la transformación inversa. `shared/rules.test.ts` comprueba los conteos principales, los límites, la separación y los obstáculos en los puntos de aparición y cofres. `src/game3d/arena.test.ts` comprueba el espacio frontal de cada salida y los carteles de cruce. Un punto libre por sí solo no garantiza que exista una ruta completa entre dos destinos.
