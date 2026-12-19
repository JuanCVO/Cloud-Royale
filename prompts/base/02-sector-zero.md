# 02 · Sector Zero y geometría compartida

> Guía de implementación · [Spec de referencia](../../.kiro/specs/sector-zero/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Quiero diseñar el tablero de Cloud Royale antes de conectar las partidas. Necesito que el servidor, la arena 3D y el minimapa estén de acuerdo sobre dónde hay una pared, un cofre y una salida. Parte de la base TypeScript de la primera etapa.

## El mapa

Divide 2400 × 2400 unidades en una cuadrícula de 75 × 75 casillas de 32. Coloca nueve distritos en tres filas, de oeste a este.

| Fila | Oeste | Centro | Este |
| --- | --- | --- | --- |
| Norte | Compute City | Bedrock Lab | Storage Valley |
| Media | Network District | Cloud Nexus | Database City |
| Sur | Security Fortress | Logic Arena | DevOps Factory |

Quiero un reactor como referencia en Cloud Nexus. Cada distrito exterior tendrá una especialidad de preguntas, tres cofres normales y una estación de salud. En el centro habrá cuatro cofres raros. Reparte 16 cristales, dos pares de portales diagonales y 30 puntos de salida distintos. Cada salida debe quedar a más de 260 unidades de cualquier otra y a más de 80 de cada cofre.

## Geometría y comprobaciones

Guarda las posiciones en `shared/mapData.ts`. Usa un círculo de radio 16 para cada jugador, rectángulos para los obstáculos y un método común para resolver colisiones. Los bots necesitarán saber si pueden caminar en línea recta y qué punto intermedio tomar cuando encuentren una esquina.

En `shared/world3d.ts` convierte el plano en una arena de 120 × 120 unidades, con el centro en el origen. Quiero pruebas de ida y vuelta, bordes del mapa, salidas despejadas y cofres fuera de los muros. La recompensa y la representación visual vendrán después.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/sector-zero/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
