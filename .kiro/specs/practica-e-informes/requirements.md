# Requirements Document

> [Prompt de referencia](../../../prompts/base/07-practica-e-informes.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Práctica individual e informes con Bedrock**

Esta parte de REQ-06 ofrece una actividad individual desde Entrenamiento y un informe a partir de un resultado. La selección de práctica está limitada a valores conocidos. Las salas con tema libre pertenecen a la propuesta de la Kirothon.

## Glossary

- Un **ejercicio** es una pregunta individual que se resuelve fuera de la partida.
- El **informe** resume el resultado personal y propone temas para practicar.

## Requirements

### Requirement 1: Ejercicio individual

**User Story:** Como principiante, quiero resolver una pregunta de un tema que elija y aprender de la respuesta.

#### Acceptance Criteria

- **1.1** CUANDO una sesión válida solicite práctica, LA API DEBERÁ aceptar una de las ocho categorías o `architecture_scenario` y entregar un ejercicio.
- **1.2** SI la pregunta generada supera 90 caracteres, las opciones no son tres textos distintos y no vacíos de hasta 40 caracteres o la respuesta no está entre ellas, EL SERVIDOR DEBERÁ recurrir al banco.
- **1.3** CUANDO se elija una opción, LA PANTALLA DE ENTRENAMIENTO DEBERÁ indicar el resultado y la explicación sin registrar puntos competitivos.

### Requirement 2: Informe personal

**User Story:** Como jugador, quiero saber qué me conviene repasar después de una partida.

#### Acceptance Criteria

- **2.1** CUANDO se muestre un resultado propio con sesión, EL CLIENTE DEBERÁ solicitar el informe con las estadísticas del participante.
- **2.2** SI falta un informe válido del modelo, EL SERVIDOR DEBERÁ construir un resumen local clasificando como fortalezas las categorías con intentos y al menos 70 % de aciertos.
- **2.3** CUANDO se entregue un ejercicio o informe, LA INTERFAZ DEBERÁ distinguir el contenido del modelo de la alternativa local.

### Requirement 3: Separación de responsabilidades

**User Story:** Como organizador, quiero jugar sin que la disponibilidad de un modelo afecte un duelo.

#### Acceptance Criteria

- **3.1** SI la sesión no es válida, LA API DEBERÁ rechazar las dos rutas de inteligencia con HTTP 401.
- **3.2** MIENTRAS se resuelvan preguntas de partida, EL SERVIDOR DEBERÁ calificar los intentos con las reglas locales sin consultar a Bedrock.
- **3.3** SI faltan región o modelo o falla la invocación, EL SERVIDOR DEBERÁ ofrecer el contenido local correspondiente.
