# Requirements Document

> [Prompt de referencia](../../../prompts/base/04-preguntas-y-supervivencia.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Preguntas, cofres y supervivencia**

REQ-02 y REQ-03 definen dos intentos distintos. El duelo es compartido por una pareja. El cofre es individual y reserva un recurso de la sala. El servidor decide el resultado y usa su propio reloj.

## Glossary

- Un **intento** agrupa una pregunta, su identificador y el plazo de respuesta.
- Una **reserva** da acceso exclusivo a un cofre mientras se resuelve el intento.

## Requirements

### Requirement 1: Banco y entrega

**User Story:** Como rival, quiero que las oportunidades de responder sean iguales para los dos.

#### Acceptance Criteria

- **1.1** CUANDO se seleccione una tarjeta, EL MOTOR DEBERÁ usar el banco de 64 preguntas de ocho categorías con tres opciones y 15 segundos por intento.
- **1.2** MIENTRAS queden tarjetas nuevas para los implicados, EL MOTOR DEBERÁ excluir los identificadores que ya hayan visto.
- **1.3** CUANDO se publique una pregunta de partida, EL SERVIDOR DEBERÁ omitir `correctAnswer` y `explanation` y enviarla solo a los participantes del intento.

### Requirement 2: Duelo

**User Story:** Como participante, quiero resolver un encuentro con un único intento por persona.

#### Acceptance Criteria

- **2.1** CUANDO haya rivales libres con camino visible a 155 unidades o menos, EL MOTOR DEBERÁ priorizar la pareja más cercana y compartir identificador, opciones y vencimiento.
- **2.2** SI se repite la respuesta de un participante o se recibe un identificador ajeno, EL SERVIDOR DEBERÁ ignorar el envío.
- **2.3** CUANDO se reciba el primer acierto antes del vencimiento, EL MOTOR DEBERÁ resolver una vez y aplicar 35 de daño, descontando primero el escudo.
- **2.4** SI ambos fallan o vence el plazo sin acierto, EL MOTOR DEBERÁ terminar el duelo sin daño de combate.
- **2.5** MIENTRAS esté activo el duelo, EL MOTOR DEBERÁ bloquear movimiento, habilidades y daño de tormenta para la pareja. Al resolverlo deberá impedir otro duelo durante 4200 ms.

### Requirement 3: Cofres

**User Story:** Como exploradora, quiero recuperar recursos si contesto correctamente.

#### Acceptance Criteria

- **3.1** CUANDO un jugador disponible se acerque a 48 unidades o menos de un cofre libre y útil, EL MOTOR DEBERÁ reservarlo para ese jugador y mantener el daño de tormenta.
- **3.2** CUANDO el jugador acierte, EL MOTOR DEBERÁ consumir el cofre una vez y sumar hasta 25 de vida, 25 de escudo y 15 de energía, con cantidades dobles para los raros y respetando los máximos.
- **3.3** SI el jugador falla, abandona el intento o agota el plazo, EL MOTOR DEBERÁ liberar el cofre sin premio y exigir que salga del radio antes de volver a intentarlo.

### Requirement 4: Supervivencia

**User Story:** Como jugador, quiero saber qué recursos gastar y cuándo regresar al centro.

#### Acceptance Criteria

- **4.1** CUANDO empiece una partida, EL MOTOR DEBERÁ asignar 100 de vida, 0 de escudo y 20 de energía, con máximos de 100, 50 y 100 respectivamente.
- **4.2** SI la energía es insuficiente o la habilidad se está recargando, EL MOTOR DEBERÁ rechazar su uso sin descontar recursos.
- **4.3** CUANDO se use un cristal, una estación o un portal, EL MOTOR DEBERÁ aplicar su efecto y esperar 28 segundos por cristal, 25 por estación o 6 por jugador para volver a usar un portal.
- **4.4** CUANDO transcurran 300 segundos tras cinco fases de 60 segundos, LA TORMENTA DEBERÁ entrar en muerte súbita y reducir el radio hasta un mínimo de 40.
- **4.5** CUANDO quede como máximo un participante vivo, EL SERVIDOR DEBERÁ detener el ciclo y construir el resultado con el orden de eliminación.
- **4.6** CUANDO se active el refuerzo, EL MOTOR DEBERÁ descontar 20 de energía, sumar hasta 15 de escudo y comenzar una recarga de 7 segundos.
- **4.7** CUANDO se active el impulso, EL MOTOR DEBERÁ descontar 15 de energía, avanzar hasta 175 unidades respetando obstáculos y comenzar una recarga de 5 segundos.
