# 04 · Preguntas, cofres y supervivencia

> Guía de implementación · [Spec de referencia](../../.kiro/specs/preguntas-y-supervivencia/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Quiero que en Cloud Royale se gane por conocimiento. Cuando dos rivales se cruzan sin una pared en medio, a los dos les aparece la misma pregunta. El primero que acierte causa daño. Si se esconden, una tormenta los obliga a moverse.

## Reglas de la partida

- Prepara 64 preguntas fáciles en español, ocho por categoría de los distritos exteriores. Cada una tendrá tres opciones distintas, una solución, explicación, fuente y límite de 15 segundos. Combina preguntas de la zona y mixtas. Evita repetirlas mientras queden nuevas.
- Empareja primero a los rivales libres más cercanos, hasta 155 unidades y con línea de visión. Mezcla las opciones una sola vez. Solo la pareja ve el intento. El servidor acepta una respuesta por persona y nunca envía la solución o la explicación en la pregunta.
- Un acierto a tiempo quita 35, primero de escudo y luego de vida. Dos fallos o tiempo agotado sin aciertos dejan a ambos sin daño de duelo. Deja 4,2 segundos para reposicionarse. Durante el duelo bloquea el movimiento, las habilidades y el daño de tormenta.
- A 48 unidades de un cofre útil, resérvalo para una persona. Un acierto da hasta 25 de vida, 25 de escudo y 15 de energía, el doble si es raro. Fallar, dejarlo o agotar el tiempo libera el cofre. Para reintentarlo hay que alejarse. La tormenta sigue haciendo daño durante este intento.
- Empieza con 100 de vida, cero de escudo y 20 de energía. Limita esos recursos a 100, 50 y 100. Q suma hasta 15 de escudo por 20 de energía y se recarga en 7 segundos. Mayús permite avanzar hasta 175 unidades por 15 de energía, con 5 segundos de recarga y sin atravesar obstáculos.
- Los cristales se recargan en 28 segundos y las estaciones curan hasta 35 cada 25 segundos. Tras un traslado, el jugador espera 6 segundos para usar otro portal.
- Cierra la zona en cinco fases de un minuto. Parte de un radio de 1750 y termina cada fase con radios de 1750, 1100, 700, 400 y 160. Aplica 0, 2, 5, 8 y 12 de daño exterior por segundo. A los 300 segundos empieza la muerte súbita con 18 de daño por segundo y un radio que disminuye cuatro unidades por segundo hasta 40.

## Cómo lo probaré

Simula respuestas repetidas, tardías y cruzadas, dos personas en el mismo cofre, un bot que debe esperar y un duelo detrás de una pared. Quiero un ganador y posiciones únicas. Usa tiempo controlado en las pruebas. Mantén Bedrock fuera de la selección y calificación en partida.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/preguntas-y-supervivencia/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
