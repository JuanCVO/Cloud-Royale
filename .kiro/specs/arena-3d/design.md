# Diseño · Arena 3D, Kestrel 07 y controles

## Overview

> [Prompt de referencia](../../../prompts/base/05-arena-3d.md) · [Guía y alcance](../../../prompts/README.md)

La escena, el minimapa y el panel de indicadores comparten el estado de la partida. Cada vista se actualiza al ritmo que necesita.

## Architecture

```mermaid
flowchart TD
    S["Socket.IO · match:tick"] --> D["dispatchMatchTick"]
    D --> A["Arena3DCanvas"]
    D --> M["Minimap"]
    S --> H["Zustand · HUD cada 150 ms o más"]
    H --> U["GameHud"]
    I["Teclado, ratón y toque"] --> A
    A --> P["Rapier y corrección local"]
    A --> R["player:input / ability:use"]
```

`src/App.tsx` carga `Arena3DCanvas` bajo demanda. `src/net/socketClient.ts` distribuye las instantáneas a `subscribeMatchTicks` en `src/store/gameStore.ts`. `rapierClientPhysics.ts` proyecta los obstáculos compartidos y permite predecir el desplazamiento. El servidor corrige la posición. El movimiento remoto se interpola entre actualizaciones.

## Components and Interfaces

`WorldGeometry3D.tsx`, `districts.ts` y `Wayfinding.tsx` conectan edificios, carteles y referencias visuales. `kestrel.ts` prepara el personaje local y la biblioteca de rivales a partir de `Skin/src/character/`. `KestrelPreview.tsx` y `OutfitSelector.tsx` presentan las paletas. `cameraControls.ts` determina la orientación inicial y la proyección. `lookInput.ts` controla captura y arrastre.

`GameHud.tsx` utiliza `ArenaBridge` para la palanca, las habilidades y el cambio de espectador. `QuestionModal.tsx` presenta un intento de tipo cofre o duelo. `duel:miss` deja bloqueado el envío hasta la resolución. El resultado del cofre omitido cierra la ventana.

## Data Models

`MatchTickPayload` contiene los datos del mundo y de los participantes. `HudSnapshot` conserva los indicadores que muestra React. `SettingsState` incluye la cámara elegida y los ajustes de audio y gráficos.

## Correctness Properties

### Property 1: Independencia de las poses

Dos rivales con el mismo traje pueden compartir geometría. Animar el esqueleto de uno debe dejar intacta la pose del otro.

**Validates: Requirements 2.2**

## Error Handling

`rendererFactory.ts` prueba el motor elegido según las capacidades de `AdaptiveGraphicsEngine.ts`. Si la vía WebGPU falla se crea un renderizador WebGL 2. `SettingsModal.tsx` y `PerformanceOverlay.tsx` exponen ajustes y telemetría. Una lectura inválida de `cloud_royale_ui_prefs_v2` recupera valores por defecto.

## Testing Strategy

`src/game3d/arena.test.ts` cubre dirección, proyección, visibilidad y captura del cursor. `src/game3d/kestrel.test.ts` comprueba geometría y poses en CPU. `Skin/src/character/animationMath.test.ts` valida articulaciones, ciclos y preferencias. Estas pruebas dejan pendiente medir fluidez y legibilidad en dispositivos físicos.
