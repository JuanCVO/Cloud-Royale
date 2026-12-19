# Requirements Document

> [Prompt de referencia](../../../prompts/base/06-resultados-y-clasificacion.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Resultados, perfil y clasificación**

REQ-05 separa la posición en una partida de la clasificación acumulada. Hay dos fuentes de resultados competitivos, el proceso actual y Neon PostgreSQL. La última práctica se consulta por separado en memoria.

## Glossary

- El **puesto** indica el orden de supervivencia dentro de una partida.
- La **clasificación** compara el rendimiento competitivo acumulado de los jugadores.

## Requirements

### Requirement 1: Resultado final

**User Story:** Como participante, quiero leer el resultado de mi partida y entender el puntaje.

#### Acceptance Criteria

- **1.1** CUANDO se cierre la partida, EL SERVIDOR DEBERÁ calcular 500, 300 y 150 puntos para los tres primeros puestos, 50 por eliminación y entre 0 y 420 por preguntas.
- **1.2** CUANDO llegue `match:finished`, LA INTERFAZ DEBERÁ mostrar el ganador, la duración y las posiciones e identificar entrenamiento, resultado de sesión o registro persistente.

### Requirement 2: Historial local

**User Story:** Como jugador, quiero practicar sin cambiar mi posición competitiva.

#### Acceptance Criteria

- **2.1** CUANDO se registren resultados en memoria, EL HISTORIAL DEBERÁ omitir bots y mantener hasta 4000 resultados individuales competitivos.
- **2.2** CUANDO termine un entrenamiento, EL SISTEMA DEBERÁ conservar por separado la última práctica humana de hasta 1000 jugadores y omitir la escritura competitiva.

### Requirement 3: Clasificación y perfil

**User Story:** Como concursante, quiero comparar mi rendimiento por distintos criterios.

#### Acceptance Criteria

- **3.1** CUANDO se consulte la clasificación, LA API DEBERÁ devolver hasta 50 entradas por vista y elegir Global ante una pestaña desconocida.
- **3.2** CUANDO se consulte Semanal, LA API DEBERÁ limitar los resultados a los últimos siete días.
- **3.3** CUANDO se calcule precisión, EL SISTEMA DEBERÁ dividir los aciertos acumulados por el total de intentos aplicable y devolver cero si no hay respuestas.
- **3.4** CUANDO se consulte AWS, LA API DEBERÁ ordenar por aciertos en cómputo, IA, almacenamiento, redes y seguridad.

### Requirement 4: Persistencia opcional

**User Story:** Como organizador, quiero conservar partidas competitivas sin duplicar estadísticas.

#### Acceptance Criteria

- **4.1** CUANDO haya conexión a Neon y se cierre una competición, EL SERVIDOR DEBERÁ guardar en una transacción la partida, participantes humanos, intentos y acumulados, omitiendo una partida ya registrada.
- **4.2** SI la consulta de clasificación o perfil falla o falta configuración, LA API DEBERÁ responder desde el historial en memoria indicando `databaseConfigured=false`.
