# Requirements Document

> [Prompt de referencia](../../../prompts/base/01-base-e-invitados.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Proyecto local y acceso de invitados**

Una persona puede elegir su identidad en el navegador e iniciar una sesión sin depender de servicios externos. Esta etapa define el acceso común a las salas de REQ-04 y la base local de REQ-06.

## Glossary

- Una **sesión de invitado** vincula una identidad temporal con el jugador.
- El **token** permite al servidor identificar la sesión al abrir la conexión.

## Requirements

### Requirement 1: Arranque local

**User Story:** Como organizadora de la demo, quiero abrir el juego desde un solo proceso para preparar el portátil sin credenciales.

#### Acceptance Criteria

- **1.1** CUANDO se inicie `npm run dev` sin `PORT`, EL SERVIDOR DEBERÁ servir la aplicación, la API y Socket.IO por el puerto 3000.
- **1.2** CUANDO se ejecute `npm run preview` después de compilar, EL SERVIDOR DEBERÁ servir el contenido de `dist/` junto con la API.
- **1.3** SI faltan las variables de integración, EL SERVIDOR DEBERÁ permitir la sesión local e informar su configuración en `/api/health`.

### Requirement 2: Identidad y portada

**User Story:** Como participante, quiero escoger un nombre y un traje antes de decidir cómo jugar.

#### Acceptance Criteria

- **2.1** CUANDO se abra el menú sin usuario, LA INTERFAZ DEBERÁ proponer un nombre Nova seguido de cuatro dígitos y permitir editarlo.
- **2.2** CUANDO se solicite una sesión, EL SERVIDOR DEBERÁ limpiar caracteres, compactar espacios, limitar el nombre a 18 caracteres y rechazar un resultado con menos de dos.
- **2.3** SI el traje pedido al crear la sesión no pertenece al catálogo, EL SERVIDOR DEBERÁ asignar la primera paleta disponible.

### Requirement 3: Sesión de invitado

**User Story:** Como jugador, quiero volver al menú y entrar a otra partida mientras siga conectado.

#### Acceptance Criteria

- **3.1** CUANDO se cree un invitado válido, LA API DEBERÁ entregar un token con vencimiento a las 24 horas y los datos del jugador con el proveedor `guest-session`.
- **3.2** MIENTRAS la conexión siga activa con idéntico nombre y token en memoria, EL CLIENTE DEBERÁ reutilizar la sesión.
- **3.3** SI la conexión Socket.IO presenta un token ausente, desconocido o vencido, EL SERVIDOR DEBERÁ rechazarla.
