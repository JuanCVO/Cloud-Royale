# Requirements Document

> [Prompt de referencia](../../../prompts/base/03-salas-y-entrenamiento.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Salas, sincronización y entrenamiento con bots**

REQ-04 abarca la espera, el inicio y la simulación de cada sala. Una sala competitiva puede esperar con una persona. El mínimo de dos se exige al iniciar. El entrenamiento es privado.

## Glossary

- El **anfitrión** puede iniciar la cuenta regresiva de la sala competitiva.
- Un **bot** es un rival del entrenamiento controlado por el servidor.

## Requirements

### Requirement 1: Encontrar una sala

**User Story:** Como invitado, quiero entrar con un código o encontrar una sala disponible.

#### Acceptance Criteria

- **1.1** CUANDO se cree una sala competitiva, EL SERVIDOR DEBERÁ asignar un código de seis caracteres y marcar al anfitrión como listo.
- **1.2** CUANDO llegue una solicitud de ingreso, EL SERVIDOR DEBERÁ limpiar los espacios exteriores y convertir el código a mayúsculas.
- **1.3** SI una persona nueva intenta entrar a una sala inexistente, privada, iniciada, finalizada o llena, EL SERVIDOR DEBERÁ rechazar el ingreso con un mensaje.
- **1.4** CUANDO alguien elija juego rápido, EL SERVIDOR DEBERÁ buscar una competitiva en espera con cupo o crearla.

### Requirement 2: Inicio sincronizado

**User Story:** Como anfitrión, quiero saber cuándo todos están listos y salir al mismo tiempo.

#### Acceptance Criteria

- **2.1** CUANDO cambie la preparación o el traje en espera, EL SERVIDOR DEBERÁ difundir el estado actualizado de la sala.
- **2.2** SOLO SI lo solicita el anfitrión en espera con 2 a 30 participantes listos, EL SERVIDOR DEBERÁ iniciar la cuenta competitiva de tres segundos.
- **2.3** SI alguien sale durante la cuenta, EL SERVIDOR DEBERÁ cancelarla y devolver la sala a espera.

### Requirement 3: Partida en memoria

**User Story:** Como participante, quiero que todos veamos una partida coherente incluso tras un corte breve.

#### Acceptance Criteria

- **3.1** CUANDO comience la partida, EL SERVIDOR DEBERÁ repartir salidas sin repetir y simular el movimiento a 20 Hz en memoria con una velocidad base de 220 unidades por segundo.
- **3.2** SI un jugador pierde conexión durante la competición, EL SERVIDOR DEBERÁ permitir la reasociación de su identidad y aplicar la eliminación por desconexión al superar 20 segundos si la partida continúa y sigue vivo.

### Requirement 4: Entrenamiento

**User Story:** Como principiante, quiero comenzar una partida privada cuando estoy solo.

#### Acceptance Criteria

- **4.1** CUANDO se solicite entrenamiento, EL SERVIDOR DEBERÁ iniciar de inmediato con uno a siete rivales [BOT] y usar cinco por defecto.
- **4.2** CUANDO se abra `?autostart=1`, EL CLIENTE DEBERÁ intentar crear una práctica con cinco bots una vez al montar la aplicación.
