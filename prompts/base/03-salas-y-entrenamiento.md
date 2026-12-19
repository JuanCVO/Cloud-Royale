# 03 · Salas, sincronización y entrenamiento con bots

> Guía de implementación · [Spec de referencia](../../.kiro/specs/salas-y-entrenamiento/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Ya tenemos invitados y un plano de Sector Zero. Quiero abrir el juego en dos pestañas, crear una sala en una y entrar con el código en la otra. También quiero entrenar sin esperar a más personas.

## De la portada a la partida

- Genera códigos de seis caracteres con `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` y permite copiarlos desde la sala. Admite minúsculas al entrar. Muestra quién es anfitrión, los nombres, los trajes y quién está listo.
- En competitivo admite de 2 a 30 jugadores para empezar. Deja al anfitrión listo desde el comienzo. Solo puede iniciar cuando todos estén listos. Cuenta tres segundos y cancela la cuenta si alguien sale.
- «En línea» busca una sala competitiva en espera con cupo o crea otra. Para una sala inexistente, llena, privada o iniciada, explica el error en español.
- «Jugar ahora» inicia directamente con cinco bots. En Entrenamiento permite de uno a siete. Identifícalos con [BOT] y haz que busquen rivales y recursos rodeando muros. Conserva `?autostart=1` como acceso directo a la práctica.

## Servidor y pruebas

Usa Socket.IO, valida cada mensaje y guarda el estado en RAM. El navegador envía dirección y orientación. A 20 Hz el servidor normaliza las diagonales y mueve a los jugadores sobre el mapa compartido a una velocidad base de 220 unidades por segundo. Permite volver con la misma sesión tras un corte breve, hasta 20 segundos en competitivo. Distingue el corte del abandono voluntario.

Prueba el ingreso por código, los permisos del anfitrión, la cuenta atrás y el límite de cupo. Con 30 clientes debo ver 30 puntos iniciales distintos. La resolución de preguntas se conectará en la siguiente etapa. Deja el QR y la creación de temas fuera de esta versión.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/salas-y-entrenamiento/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
