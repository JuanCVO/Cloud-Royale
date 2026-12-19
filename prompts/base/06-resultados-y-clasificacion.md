# 06 · Resultados, perfil y clasificación

> Guía de implementación · [Spec de referencia](../../.kiro/specs/resultados-y-clasificacion/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Al terminar Cloud Royale quiero que cada persona entienda por qué obtuvo su puesto y pueda consultar su progreso. La demo debe funcionar sin una base de datos externa. Si configuro Neon, quiero conservar los resultados competitivos al reiniciar.

## Resultado y clasificación

- Usa el resultado final de la sala para mostrar ganador, duración, posiciones, eliminaciones, aciertos, precisión y puntos. Otorga 500, 300 y 150 puntos al podio, 50 por eliminación y un máximo de 420 por preguntas.
- En el perfil separa el último entrenamiento de la trayectoria competitiva. Los bots y los entrenamientos quedan fuera de toda clasificación. Deja claro si el resultado solo existe en esta sesión.
- Quiero hasta 50 jugadores por pestaña en Global, Semanal, Victorias, Precisión, AWS y Puntuación. Usa siete días móviles y calcula la precisión con el total de respuestas. La vista AWS cuenta aciertos en cómputo, IA, almacenamiento, redes y seguridad.
- En memoria conserva los últimos 4000 resultados competitivos individuales y la última práctica de hasta 1000 jugadores. Si una consulta a Neon falla, usa ese historial. Si aún no hay partidas, muestra el estado vacío.

## Persistencia y pruebas

Modela jugadores, sesiones, preguntas, partidas, participantes, intentos y estadísticas con Drizzle y una migración SQL. Solo el servidor usa `DATABASE_URL`. Guarda el resultado competitivo en una transacción y evita duplicarlo si ya existe su identificador. Mantén los movimientos en RAM.

Prueba el tope de puntuación, la ventana semanal, la precisión acumulada y la separación del entrenamiento. Verifica el perfil y la clasificación por HTTP. Si no hay una base de pruebas autorizada, deja documentado cómo comprobar la transacción sin tocar datos reales.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/resultados-y-clasificacion/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
