# Cloud Royale — 3D Architecture, GPU Acceleration & Performance Optimization

## 1. Motor 3D y Separación de Responsabilidades

Cloud Royale evoluciona de Phaser 2D a una arquitectura 3D única basada en **Three.js + React Three Fiber + Drei + Rapier3D WASM**, manteniendo intacta toda la infraestructura backend y multijugador:

- **GPU del cliente (`src/game3d/`)**:
  - Renderizado 3D low-poly minimalista de `THE CLOUD NEXUS — SECTOR ZERO` (`120 × 120` unidades de mundo mapeadas exactamente desde el espacio autoritativo `2400 × 2400` del servidor mediante `shared/world3d.ts`).
  - Iluminación PBR equilibrada (`RoomEnvironment` PMREM + luz direccional cálida con frustum de sombras ajustado al jugador + `HemisphereLight` fría + luz de recorte + niebla exponencial `FogExp2`).
  - Modelos compuestos procedimentales (Kestrel 07 con cuatro trajes, reactor Cloud Nexus central, edificios temáticos por región, 28 cofres, estaciones de curación y portales).
- **CPU del cliente**:
  - Controles normalizados en diagonales (`WASD` / Flechas, ratón con raycast sobre plano `y = 0`, `Q`, `R`, `Shift`, `E`, controles táctiles móviles).
  - Física local predictiva con **Rapier3D WASM** (`src/game3d/rapierClientPhysics.ts`) para deslizamiento suave contra obstáculos entre ticks de red.
  - Interpolación exponencial de jugadores remotos y gestión de mensajes Socket.IO sin actualizar el estado de React en cada fotograma.
- **Servidor autoritativo en Amazon EC2 (`server.ts`, `server/game/roomManager.ts`)**:
  - Simulación autoritativa a **20 Hz** (validación de movimiento, colisiones compartidas, duelos, cofres, daño, energía, Tormenta Digital, eventos globales, preguntas validadas en servidor y persistencia transaccional en **Neon PostgreSQL**).
  - La velocidad de juego y las reglas competitivas nunca dependen de los FPS del cliente.

## 2. AdaptiveGraphicsEngine: WebGPU y WebGL 2

El módulo `src/game3d/AdaptiveGraphicsEngine.ts` junto con `src/game3d/rendererFactory.ts` implementa:

1. **Detección real de capacidades** (`feature detection`):
   - Comprueba `navigator.gpu` y solicita un adaptador `high-performance` de forma asíncrona (`probeWebGpuAdapterSupport()`).
   - Comprueba WebGL 2, tamaño máximo de textura, anisotropía máxima y detecta renderizadores por software (`SwiftShader`, `llvmpipe`, `softpipe`, `Basic Render`) sin depender exclusivamente del nombre comercial de la GPU.
2. **Soporte WebGPU con alternativa automática a WebGL 2**:
   - Cuando el usuario selecciona `Automático` o `WebGPU` y el navegador expone un adaptador hardware WebGPU compatible, se importa dinámicamente `three/webgpu` (`WebGPURenderer`) y se inicializa de forma asíncrona.
   - Si WebGPU no está disponible o falla su inicialización, el motor cambia automáticamente a `THREE.WebGLRenderer` (WebGL 2, `powerPreference: 'high-performance'`, `ACESFilmicToneMapping`, `SRGBColorSpace`).
   - En entornos sin GPU física (headless / VDI con renderizado por software), selecciona automáticamente WebGL 2 con DPR `1.0`, sin sombras ni postprocesado y sincronización por `gl.fenceSync` (`afterDraw`) para evitar bloquear la interfaz.
3. **Dynamic Resolution Scaling (DRS) con histéresis**:
   - Mide tiempos de fotograma en un búfer circular (`Float32Array`) sin generar basura en memoria (zero-GC).
   - En calidad `Automática`, reduce progresivamente la escala de resolución interna (hasta `60%`) y el nivel de efectos tras `2.8s` de caída sostenida, y recupera calidad cuando el rendimiento se estabiliza.
   - Ningún ajuste gráfico modifica colisiones, alcance de habilidades ni visibilidad justa de jugadores.

## 3. Optimizaciones 3D Implementadas

- **GPU Instancing (`THREE.InstancedMesh`)**: aplicado a los 16 cristales de energía, 100 árboles low-poly (troncos + copas de doble nivel con tintado por instancia), 64 formaciones rocosas del perímetro, proyectiles activos (pool de 64 instancias) y partículas de combate (pool de hasta 360 instancias).
- **Object Pooling y Zero-GC en `useFrame`**: vectores, matrices, `Raycaster` y `Object3D` scratch preasignados a nivel de módulo; pool circular de partículas.
- **Reutilización de materiales y texturas**: materiales compartidos para chasis, cubiertas, cristales y decoración; textura arquitectónica del suelo generada una sola vez en `SRGBColorSpace` con anisotropía de hardware; placas de nombre y barras de vida en `CanvasTexture` que solo se redibujan cuando cambia HP/escudo/nombre.
- **Transparencia por oclusión**: raycast acotado únicamente a estructuras altas (`occludableMeshesRef`) a `10 Hz` para atenuar edificios que se interponen entre la cámara isométrica y el jugador.
- **Limpieza explícita de recursos WebGL**: `.dispose()` en geometrías, materiales, texturas y `RoomEnvironment` al desmontar la escena.

## 4. Configuración Gráfica y Diagnóstico Opcional

En `Configuración -> Gráficos` (persistido únicamente en `localStorage`, separado de Neon PostgreSQL):
- Motor gráfico (`Automático`, `WebGPU`, `WebGL 2`)
- Calidad (`Automática`, `Baja`, `Media`, `Alta`, `Ultra`)
- Resolución interna (`55%` – `100%`)
- Sombras, Partículas, Antialiasing, Postprocesado
- Límite de FPS (`30`, `60`, `120`, `144`, `180`, `Ilimitado`)
- Mostrar contador FPS y Estadísticas de rendimiento (muestra únicamente métricas reales del motor: API activa, FPS/promedio, tiempo de fotograma, draw calls, triángulos, jugadores visibles, latencia WebSocket y escala/calidad activa).

## 5. Resultados Reales de Validación y Limitaciones Conocidas

- **Compilación y pruebas unitarias**: verificación automatizada de `tsc --noEmit`, `vite build` y `shared/rules.test.ts` (incluyendo mapeo exacto 2D <-> 3D `120×120` y colisiones).
- **Entorno de validación del sandbox**: las pruebas de navegador automatizadas en contenedor se ejecutan en Chromium sin GPU física (SwiftShader WebGL 2). Por ello, la ruta de fallback WebGL 2 + renderizado por software está verificada en tiempo real en este entorno; el benchmark comparativo WebGPU vs WebGL 2 a 60+ FPS en GPU integradas (AMD Radeon 760M/780M, Intel Iris Xe/Arc) o dedicadas (NVIDIA/AMD/Apple Silicon) requiere ejecutarse directamente en un equipo con GPU física y navegador compatible con WebGPU.
- **Infraestructura AWS y NeonDB conservada**: Amazon EC2 (Docker + Nginx WSS), AWS Amplify (`amplify.yml`), Amazon S3 + CloudFront (`src/game/assets/assetManager.ts`), Amazon Bedrock (`Cloud Intelligence Engine`), Amazon CloudWatch, AWS Secrets Manager, AWS CDK (`/infrastructure/`) y Neon PostgreSQL (`/server/db/`) se mantienen operativos sin cambios destructivos.
