# Requirements Document

> [Prompt de referencia](../../../prompts/base/05-arena-3d.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Arena 3D, Kestrel 07 y controles**

La arena convierte la geometría de REQ-01 y los eventos de REQ-02 a REQ-04 en una partida navegable. El HUD es el panel superpuesto que muestra recursos y estado. La simulación de la sala conserva la autoridad sobre el juego.

## Glossary

- **HUD** muestra recursos y estado de la partida sobre la escena.
- **Predicción local** estima el movimiento entre dos actualizaciones del servidor.

## Requirements

### Requirement 1: Orientación y cámara

**User Story:** Como jugador nuevo, quiero saber hacia dónde avanzo y qué distrito tengo delante.

#### Acceptance Criteria

- **1.1** CUANDO se entre por primera vez sin preferencias, LA CÁMARA DEBERÁ situarse a la altura del visor y alinear el avance con la dirección horizontal de la mirada.
- **1.2** CUANDO se pulse V o el control equivalente, EL CLIENTE DEBERÁ alternar entre primera persona y vista aérea y guardar la selección si hay almacenamiento disponible.
- **1.3** CUANDO se cambie de dirección, EL MINIMAPA DEBERÁ reflejar la orientación del visor y los carteles de cruce deberán identificar el distrito de destino.

### Requirement 2: Personaje y rivales

**User Story:** Como participante, quiero reconocer mi traje en el menú, la sala y la partida.

#### Acceptance Criteria

- **2.1** CUANDO se abra el selector, LA INTERFAZ DEBERÁ ofrecer una vista previa de las cuatro paletas de Kestrel 07.
- **2.2** CUANDO una sala tenga 30 jugadores, EL CLIENTE DEBERÁ compartir geometría por traje entre los 29 rivales y mantener un esqueleto independiente para cada uno.

### Requirement 3: Interacción

**User Story:** Como jugadora de celular o portátil, quiero moverme, responder y observar con los controles disponibles.

#### Acceptance Criteria

- **3.1** MIENTRAS el personaje esté libre, EL CLIENTE DEBERÁ aceptar movimiento por teclado o palanca táctil y activar escudo e impulso mediante teclas o botones.
- **3.2** CUANDO se abra una pregunta, EL CLIENTE DEBERÁ liberar el puntero, mostrar el tiempo y permitir responder por opción o tecla numérica.
- **3.3** CUANDO el jugador abra el menú de pausa, EL CLIENTE DEBERÁ suspender los controles locales sin detener la simulación compartida.
- **3.4** CUANDO se elimine al jugador y queden rivales vivos, EL CLIENTE DEBERÁ permitir cambiar el objetivo observado.

### Requirement 4: Actualización y compatibilidad

**User Story:** Como participante, quiero poder ajustar el rendimiento a mi equipo.

#### Acceptance Criteria

- **4.1** CUANDO llegue `match:tick`, EL CLIENTE DEBERÁ enviar la actualización a la escena y espaciar las actualizaciones periódicas del HUD de React al menos 150 ms.
- **4.2** SI falla la inicialización de WebGPU, EL CLIENTE DEBERÁ intentar WebGL 2.
- **4.3** CUANDO se cambien ajustes de audio, cámara o calidad, EL CLIENTE DEBERÁ conservar las preferencias cuando el navegador lo permita.
