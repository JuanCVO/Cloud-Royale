# 08 · Despliegue y verificación de la demo

> Guía de implementación · [Spec de referencia](../../.kiro/specs/despliegue-y-verificacion/requirements.md) · [Cómo usarlo](../README.md)

## Prompt para Kiro

Necesito preparar Cloud Royale para una demo local repetible y dejar listos los archivos de despliegue. Quiero saber qué funciona sin conexión a los servicios externos, qué está definido en código y qué tendría que comprobar en una cuenta de AWS.

## Entrega

- Crea un Dockerfile de dos etapas con Node 24 y `npm ci`. Compila el cliente y ejecuta el servidor como usuario sin privilegios. Incluye el código de personaje que necesita el cliente y el catálogo que necesita el servidor.
- Añade Compose con la aplicación en 3000 y Nginx en 80. El proxy debe reenviar HTTP y permitir el cambio de protocolo de Socket.IO. Documenta el trabajo pendiente para TLS.
- Prepara `amplify.yml` para publicar `dist/` con la API en otro origen. La portada debe poder cargarse desde CloudFront y conservar una copia local si la descarga falla.
- Define en AWS CDK para TypeScript una VPC, EC2, roles, S3 privado con CloudFront OAC, Secrets Manager, CloudWatch, recursos de Cognito y una tarea periódica de mantenimiento. Distingue los manejadores de Lambda del código realmente conectado al stack. El acceso de la demo sigue siendo de invitado.
- Documenta las variables públicas y privadas en `.env.example` sin valores sensibles. Carga secretos solo en el servidor y registra métricas opcionales. Documenta despliegue, costos y limpieza. No crees ni elimines recursos como parte de esta tarea.

## Verificación

Incluye una prueba de Socket.IO que inicie su propio proceso, desactive AWS y Neon, juegue una partida competitiva y una práctica, compruebe perfil, informe y clasificación, complete una sala de 30 y rechace al participante 31. Con `--royale` los 30 clientes deben moverse y contestar hasta tener ganador.

Ejecuta `npm test`, `npm run lint`, `npm run build` y las dos variantes de la prueba de red. Informa los fallos, avisos y pruebas que requieran dispositivos o infraestructura reales. No des por desplegado ningún servicio por tener una plantilla.

## Cómo quiero que trabajes

Lee las reglas de `.kiro/steering/` si están disponibles. Crea una Feature Spec en `.kiro/specs/despliegue-y-verificacion/` en español. Empieza por `requirements.md` con historias y criterios EARS numerados. Espera mi aprobación antes de diseñar. En `design.md` explica el flujo, los datos, los fallos y las pruebas. Tras mi revisión prepara `tasks.md` con tareas pequeñas vinculadas a cada criterio. Cuando apruebe el plan, ejecuta una tarea a la vez, prueba el cambio e indica qué queda sin verificar.

Empieza solo por los requisitos.
