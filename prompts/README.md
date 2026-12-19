# Prompts y especificaciones de Cloud Royale

Este índice reúne las **ocho etapas principales** del proyecto (en orden de dependencias técnicas) y las **dos funciones complementarias**: [Entrar con QR](01-entrar-con-qr.md) y [Salas por tema con IA](02-salas-por-tema-con-ia.md).

[Ver pruebas ejecutadas y cómo exportar las sesiones de Kiro](../docs/VERIFICACION_KIROTHON.md)

## Del prompt a la implementación

La columna central remite a los identificadores REQ del [documento general de requisitos](../.kiro/specs/requirements.md), junto con el [diseño general](../.kiro/specs/design.md) y el [plan de cinco fases](../.kiro/specs/tasks.md) en formato de Kiro.

| Prompt de referencia | REQ | Especificación por función |
| --- | --- | --- |
| [01 · Proyecto local e invitados](base/01-base-e-invitados.md) | 04, 06 | [Requisitos](../.kiro/specs/base-e-invitados/requirements.md) · [Diseño](../.kiro/specs/base-e-invitados/design.md) · [Tareas](../.kiro/specs/base-e-invitados/tasks.md) |
| [02 · Sector Zero](base/02-sector-zero.md) | 01 | [Requisitos](../.kiro/specs/sector-zero/requirements.md) · [Diseño](../.kiro/specs/sector-zero/design.md) · [Tareas](../.kiro/specs/sector-zero/tasks.md) |
| [03 · Salas y bots](base/03-salas-y-entrenamiento.md) | 04 | [Requisitos](../.kiro/specs/salas-y-entrenamiento/requirements.md) · [Diseño](../.kiro/specs/salas-y-entrenamiento/design.md) · [Tareas](../.kiro/specs/salas-y-entrenamiento/tasks.md) |
| [04 · Preguntas, cofres y tormenta](base/04-preguntas-y-supervivencia.md) | 02, 03 | [Requisitos](../.kiro/specs/preguntas-y-supervivencia/requirements.md) · [Diseño](../.kiro/specs/preguntas-y-supervivencia/design.md) · [Tareas](../.kiro/specs/preguntas-y-supervivencia/tasks.md) |
| [05 · Arena 3D y controles](base/05-arena-3d.md) | 01, 02, 03, 04 | [Requisitos](../.kiro/specs/arena-3d/requirements.md) · [Diseño](../.kiro/specs/arena-3d/design.md) · [Tareas](../.kiro/specs/arena-3d/tasks.md) |
| [06 · Resultados y clasificación](base/06-resultados-y-clasificacion.md) | 05 | [Requisitos](../.kiro/specs/resultados-y-clasificacion/requirements.md) · [Diseño](../.kiro/specs/resultados-y-clasificacion/design.md) · [Tareas](../.kiro/specs/resultados-y-clasificacion/tasks.md) |
| [07 · Práctica e informes](base/07-practica-e-informes.md) | 06 | [Requisitos](../.kiro/specs/practica-e-informes/requirements.md) · [Diseño](../.kiro/specs/practica-e-informes/design.md) · [Tareas](../.kiro/specs/practica-e-informes/tasks.md) |
| [08 · Despliegue y verificación](base/08-despliegue-y-verificacion.md) | 06 | [Requisitos](../.kiro/specs/despliegue-y-verificacion/requirements.md) · [Diseño](../.kiro/specs/despliegue-y-verificacion/design.md) · [Tareas](../.kiro/specs/despliegue-y-verificacion/tasks.md) |

En cada carpeta, `requirements.md` contiene historias y criterios EARS en español. `design.md` explica cómo se conectan los componentes, sus límites y las pruebas. `tasks.md` usa números locales para enlazar los criterios. Las marcas `[x]` describen tareas implementadas y verificables en el código; las casillas abiertas proponen comprobaciones adicionales. Las ejecuciones documentadas están en el [registro de verificación](../docs/VERIFICACION_KIROTHON.md).

**Ejemplo de lectura.** Para comprobar que un segundo envío no gana un duelo, abre el criterio 2.2 de [Preguntas y supervivencia](../.kiro/specs/preguntas-y-supervivencia/requirements.md), sigue la tarea 2 hasta `handleSubmitAnswer` en [RoomManager](../server/game/roomManager.ts) y consulta la primera prueba de [roomManager.test.ts](../server/game/roomManager.test.ts).

## Usar los prompts en Kiro

### Flujo Requirements-First

Escribe el contenido en español y conserva los encabezados de la plantilla de Kiro en inglés. En `tasks.md`, mantén `# Implementation Plan:`, `## Overview`, `## Tasks`, `## Notes` y `## Task Dependency Graph`. Si cambias la numeración, actualiza también las listas de tareas de cada grupo en `waves`.

1. Las reglas del proyecto están en [game-rules.md](../.kiro/steering/game-rules.md) y [aws-standards.md](../.kiro/steering/aws-standards.md). La [portada](../docs/PORTADA.md) documenta el arte y [Skin](../Skin/README.md) documenta el personaje.
2. En **Specs** selecciona **+**, **Feature** y **Requirements-First**. Pega desde «Prompt para Kiro» hasta el final del archivo de la etapa y sigue el [flujo oficial de Kiro](https://kiro.dev/docs/specs/feature-specs/requirements-first/).
3. Revisa primero los criterios, después el diseño y por último las tareas. Conserva cada sesión y sus cambios antes de avanzar.
4. Sigue el orden de la tabla para respetar las dependencias técnicas entre módulos.

### Revisión contra el código

Abre la carpeta de la función en `.kiro/specs/`. Para validar un requisito frente a la implementación, puedes usar este mensaje en el chat de Kiro:

> Revisa la spec de preguntas-y-supervivencia, en particular el criterio 2.2. Sigue el flujo desde duel:answer en server.ts hasta handleSubmitAnswer en server/game/roomManager.ts. Identifica la condición que impide responder dos veces, señala la prueba que lo cubre y ejecuta npm test. Separa lo que leíste del código de lo que observaste al probarlo. Devuélveme archivos, resultados y cualquier laguna de cobertura. Mantén los archivos sin cambios.

## Funciones complementarias con Specs

| Prompt | Alcance | Carpeta de Spec |
| --- | --- | --- |
| [01 · Entrar con QR](01-entrar-con-qr.md) | Acceso directo a salas mediante código QR y enlace `?sala=` | `.kiro/specs/entrar-con-qr/` |
| [02 · Salas por tema con Amazon Bedrock](02-salas-por-tema-con-ia.md) | Generación de preguntas por tema con Amazon Bedrock y fallback local | `.kiro/specs/salas-por-tema/` |

Cada prompt incluye sus requisitos, límites técnicos y las pruebas que debe superar antes de integrarse a `main`.
