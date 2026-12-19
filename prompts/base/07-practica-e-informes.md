# 07 · Práctica individual e informes con Bedrock

> Guía de implementación · [Spec de referencia](../../.kiro/specs/practica-e-informes/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Me gustaría que Cloud Royale sirva para aprender entre partidas. Quiero dos usos opcionales de Amazon Bedrock. Uno prepara una pregunta individual de práctica y el otro analiza mi rendimiento cuando ya terminó la partida. El juego debe seguir funcionando si no hay credenciales o falla el modelo.

## Experiencia de aprendizaje

1. En Entrenamiento permite elegir una de las ocho categorías del banco o «Nube y tecnología». Pide una sola pregunta para principiantes en español. Muestra una situación breve y tres opciones. Tras elegir, destaca la respuesta correcta y explica el motivo. La práctica no otorga puntos.
2. En Resultados usa mi puesto, eliminaciones, aciertos, errores, precisión, supervivencia y desglose por categoría para proponer fortalezas, temas por repasar, una ruta y un consejo. Muestra el origen real de la respuesta.
3. Sin Bedrock usa una pregunta del banco para el tema elegido y un análisis local del resultado. Para el análisis separa fortalezas de temas por revisar en el 70 % de aciertos.

## Límites técnicos

Crea rutas POST autenticadas en Express. Usa `ConverseCommand` en el servidor con `AWS_REGION` y `BEDROCK_MODEL_ID`. Pide JSON con hasta 550 tokens por respuesta. Valida el formato de la tarjeta antes de usarla. Rechaza preguntas de más de 90 caracteres, opciones repetidas, vacías o con más de 40 caracteres y soluciones que no coincidan con una opción.

La corrección de este ejercicio independiente puede hacerse en el navegador. Conserva la calificación de cofres y duelos en el servidor. No generes preguntas por sala ni llames a Bedrock durante la competición.

## Prueba de aceptación

Con las integraciones apagadas, solicita un ejercicio de redes y un informe. Comprueba la categoría, el indicador de análisis local y que el texto no muestre nombres de variables de configuración. Separa cualquier prueba real contra AWS.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/practica-e-informes/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
