# Implementation Plan: Despliegue y verificación de la demo

## Overview

> [Prompt de referencia](../../../prompts/base/08-despliegue-y-verificacion.md) · [Guía y alcance](../../../prompts/README.md)

Preparar los archivos de publicación y comprobar la demo local antes de verificar contenedores y servicios externos.

## Tasks

- [x] 1. Definir la imagen y el proxy
  - Preparar Dockerfile, Compose y las cabeceras de actualización de Socket.IO en Nginx.
  - _Requirements: 1.1, 1.2_

- [x] 2. Configurar la entrega del cliente y la portada
  - Publicar `dist/` desde la configuración de Amplify y activar CloudFront solo al cargar la imagen.
  - _Requirements: 2.1, 2.2_

- [x] 3. Describir los recursos de infraestructura
  - Declarar el stack CDK, las salidas y la programación de mantenimiento. Identificar el controlador de ejemplo.
  - _Requirements: 2.3_

- [x] 4. Integrar secretos, métricas y diagnóstico
  - Conectar la carga de secretos permitidos, el envío condicionado a CloudWatch y `/api/health`.
  - _Requirements: 3.1, 3.2, 3.3_

- [x] 5. Verificar la demo en proceso local
  - Ejecutar pruebas, tipos, compilación y las dos variantes de `server/game/smoke.ts`. Consultar la guía para los resultados.
  - _Requirements: 4.1, 4.2_

- [ ] 6. Validar contenedores y rutas de publicación
  - Ensayar la imagen, el proxy y la portada de respaldo en un ambiente de prueba con Docker.
  - _Requirements: 1.1, 1.2, 2.1, 2.2_

- [ ] 7. Comprobar infraestructura e integraciones en un entorno autorizado
  - Validar síntesis, empaquetado de Lambda, TLS, conexión de Neon y recepción de métricas. Registrar cada resultado por separado.
  - _Requirements: 2.3, 3.1, 3.2, 3.3_

## Notes

Las casillas marcadas identifican trabajo visible en el repositorio. Las abiertas indican verificaciones pendientes. Cada referencia corresponde a [criterios de esta función](requirements.md) y su [diseño](design.md).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2", "3"] },
    { "id": 1, "tasks": ["4"] },
    { "id": 2, "tasks": ["5"] },
    { "id": 3, "tasks": ["6"] },
    { "id": 4, "tasks": ["7"] }
  ]
}
```
