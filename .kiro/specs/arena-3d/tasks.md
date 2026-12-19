# Implementation Plan: Arena 3D, Kestrel 07 y controles

## Overview

> [Prompt de referencia](../../../prompts/base/05-arena-3d.md) · [Guía y alcance](../../../prompts/README.md)

Integrar el mapa y los personajes en la escena, conectar controles e indicadores y probar la partida en distintos dispositivos.

## Tasks

- [x] 1. Construir distritos y orientación visual
  - Usar el plano compartido en edificios, carteles y minimapa. Comprobar las 30 líneas de visión iniciales.
  - _Requirements: 1.1, 1.3_

- [x] 2. Conectar a Kestrel 07 y sus cuatro trajes
  - Integrar vista previa, modelo local y biblioteca de rivales. Probar poses independientes.
  - _Requirements: 2.1, 2.2_

- [x] 3. Implementar cámaras, controles y espectador
  - Conectar teclado, arrastre y botones a `ArenaBridge` y guardar la cámara preferida.
  - _Requirements: 1.1, 1.2, 3.1, 3.3, 3.4_

- [x] 4. Mostrar e interrumpir controles durante preguntas
  - Conectar `QuestionModal` al intento activo y liberar la captura al abrir un diálogo.
  - _Requirements: 3.2_

- [x] 5. Desacoplar escena y panel de indicadores
  - Distribuir el estado de cada ciclo a la escena, aplicar predicción local y limitar las actualizaciones del HUD.
  - _Requirements: 4.1_

- [x] 6. Adaptar gráficos y preferencias
  - Seleccionar motor de renderizado y recuperar ajustes válidos de audio y cámara.
  - _Requirements: 4.2, 4.3_

- [ ] 7. Ensayar en portátil y celular
  - Probar giro, palanca, lectura de preguntas y modo espectador en ambas orientaciones. Registrar dispositivo y motor efectivo.
  - _Requirements: 1.2, 3.1, 3.2, 3.4, 4.2_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3"] },
    { "id": 2, "tasks": ["4", "5"] },
    { "id": 3, "tasks": ["6"] },
    { "id": 4, "tasks": ["7"] }
  ]
}
```
