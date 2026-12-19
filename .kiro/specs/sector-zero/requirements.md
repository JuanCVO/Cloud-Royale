# Requirements Document

> [Prompt de referencia](../../../prompts/base/02-sector-zero.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Sector Zero y geometría compartida**

Sector Zero es la referencia espacial de REQ-01. Una salida es un punto de aparición. Un portal es un extremo de una conexión bidireccional. El plano lógico y la vista 3D usan escalas distintas.

## Glossary

- Una **salida** es la posición inicial de un participante.
- Un **portal** es uno de los dos extremos de una conexión bidireccional.

## Requirements

### Requirement 1: Distribución de regiones

**User Story:** Como jugador, quiero reconocer el distrito donde estoy y localizar recursos.

#### Acceptance Criteria

- **1.1** CUANDO se cargue `MAP_DATA`, EL MAPA DEBERÁ definir nueve regiones en una superficie de 2400 × 2400 y asignar categoría mixta al centro.
- **1.2** CUANDO se enumeren los recursos, EL MAPA DEBERÁ contener 24 cofres normales, cuatro raros, ocho estaciones, 16 cristales y cuatro extremos de portal.

### Requirement 2: Aparición y navegación

**User Story:** Como participante, quiero comenzar lejos de los rivales y poder desplazarme sin atravesar edificios.

#### Acceptance Criteria

- **2.1** CUANDO se preparen las 30 salidas, CADA SALIDA DEBERÁ quedar libre de obstáculos, a más de 260 unidades de las demás y a más de 80 de cada cofre.
- **2.2** CUANDO se resuelva un movimiento, EL MOTOR DEBERÁ respetar los límites y los obstáculos usando el radio del jugador.
- **2.3** SI un obstáculo corta el camino directo, LA NAVEGACIÓN DEBERÁ evaluar rutas intermedias usando los mismos obstáculos.

### Requirement 3: Conversión de coordenadas

**User Story:** Como desarrolladora del cliente, quiero proyectar puntos del plano en Three.js sin desalinear el minimapa.

#### Acceptance Criteria

- **3.1** CUANDO se convierta el punto lógico (1200, 1200), LA PROYECCIÓN DEBERÁ devolver X y Z iguales a cero.
- **3.2** CUANDO se invierta la proyección de un punto del plano, LA CONVERSIÓN DEBERÁ recuperar sus coordenadas dentro de la tolerancia numérica de la prueba.
