# Requirements Document

> [Prompt de referencia](../../../prompts/base/08-despliegue-y-verificacion.md) · [Guía y alcance](../../../prompts/README.md)

## Introduction

**Despliegue y verificación de la demo**

REQ-06 cubre los archivos de despliegue, el estado de los servicios y las pruebas locales. Las comprobaciones en AWS y Neon requieren un entorno de prueba autorizado.

## Glossary

- **OAC** permite que CloudFront acceda al origen privado en S3.
- **CDK** define la infraestructura en código TypeScript.

## Requirements

### Requirement 1: Paquete de ejecución

**User Story:** Como responsable de la demo, quiero levantar el servidor y los archivos del cliente juntos.

#### Acceptance Criteria

- **1.1** CUANDO se construya la imagen, EL DOCKERFILE DEBERÁ instalar desde el archivo de bloqueo con Node 24, compilar el cliente y configurar la ejecución del servidor como usuario `node`.
- **1.2** CUANDO se use Compose, EL PROXY DEBERÁ dirigir el tráfico HTTP y la actualización de protocolo de `/socket.io/` al servicio del juego en 3000.

### Requirement 2: Publicación separada

**User Story:** Como desarrolladora, quiero poder alojar el cliente y los recursos estáticos por separado.

#### Acceptance Criteria

- **2.1** CUANDO se compile con Amplify, LA CONFIGURACIÓN DEBERÁ publicar `dist/` y permitir que el cliente use `VITE_API_URL` y `VITE_SOCKET_URL`.
- **2.2** SI el navegador no logra cargar la portada configurada en `VITE_ASSETS_URL`, LA INTERFAZ DEBERÁ mantener la copia local.
- **2.3** CUANDO se examine el stack, LA DEFINICIÓN CDK DEBERÁ incluir VPC, EC2, S3 privado, distribución con OAC, roles, secreto, grupo de registros, recursos Cognito y una función de mantenimiento programada.

### Requirement 3: Configuración e indicadores

**User Story:** Como operador, quiero distinguir configuración y conectividad sin exponer credenciales.

#### Acceptance Criteria

- **3.1** CUANDO se configuren región y nombre de secreto, EL SERVIDOR DEBERÁ intentar cargar las claves permitidas sin reemplazar valores de entorno ya definidos.
- **3.2** MIENTRAS falte región o se ejecute fuera de producción, EL SERVIDOR DEBERÁ omitir la publicación de métricas en CloudWatch.
- **3.3** CUANDO se consulte la salud, LA API DEBERÁ identificar por separado el estado de Neon y la configuración de los demás servicios.

### Requirement 4: Validación reproducible

**User Story:** Como equipo, queremos detectar regresiones sin escribir en una clasificación real.

#### Acceptance Criteria

- **4.1** CUANDO se ejecute `test:network`, LA PRUEBA DEBERÁ aislar el proceso local de AWS y Neon y comprobar partida, práctica, perfil, clasificación, capacidad y rechazo del intento 31.
- **4.2** CUANDO se añada `--royale`, LA PRUEBA DEBERÁ llevar 30 participantes al cierre, comprobar 29 eliminaciones, un ganador en primera posición y 30 posiciones distintas.
