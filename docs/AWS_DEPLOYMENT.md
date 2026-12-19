# Guía de Despliegue en AWS (CDK + EC2 + Amplify + S3/CloudFront)

> **Importante**: Ningún recurso AWS se aprovisiona automáticamente durante el desarrollo. Ejecuta los comandos siguientes solo cuando tengas autorización y presupuesto verificado en tu cuenta AWS.

## 1. Desplegar Infraestructura con AWS CDK

```bash
cd infrastructure
npm install
npx cdk bootstrap   # Solo la primera vez por cuenta/región
npx cdk synth       # Verifica la plantilla CloudFormation sin costo
npx cdk deploy      # Aprovisiona EC2, S3 privado, CloudFront OAC, Secrets Manager, Cognito, CloudWatch y Lambda
```

Guarda los outputs del stack (`Ec2PublicIp`, `CloudFrontAssetsUrl`, `RuntimeSecretName`, `CognitoUserPoolId`, `CognitoClientId`).

## 2. Persistencia opcional y secretos

Para conservar los resultados entre reinicios, ejecuta la migración de Neon y actualiza el secreto `cloud-royale/runtime-secrets` con tu `DATABASE_URL` y `DIRECT_URL` de Neon PostgreSQL desde la consola de AWS Secrets Manager o AWS CLI:

```bash
aws secretsmanager put-secret-value \
  --secret-id cloud-royale/runtime-secrets \
  --secret-string '{"DATABASE_URL":"postgresql://...","DIRECT_URL":"postgresql://...","SESSION_SECRET":"<secreto-aleatorio-64-hex>"}'
```

## 3. Desplegar Servidor Multijugador en Amazon EC2 (Docker + Nginx WSS)

Comprueba que la instancia disponga de Docker y del complemento Docker Compose. Conéctate a la instancia EC2 mediante AWS Systems Manager Session Manager (sin abrir puerto SSH 22):

```bash
git clone <TU_REPOSITORIO_GITHUB>
cd cloud-royale
cp .env.example .env
# Define AWS_REGION, AWS_SECRET_NAME y BEDROCK_MODEL_ID (sin credenciales AWS permanentes; usa el rol IAM de EC2)
docker compose up -d --build
```

El contenedor sirve los archivos de la aplicación, la API y Socket.IO. El modo local también funciona sin Neon ni Bedrock. El archivo Nginx incluido escucha en HTTP. Configura TLS (Certbot / ACM + ALB) para habilitar `https://` y `wss://` en producción.

## 4. Desplegar Frontend en AWS Amplify Hosting

1. Conecta el repositorio GitHub en **AWS Amplify Console**.
2. Amplify detectará automáticamente `amplify.yml`.
3. Configura únicamente variables públicas de compilación:
   - `VITE_API_URL=https://api.tu-dominio.com`
   - `VITE_SOCKET_URL=https://api.tu-dominio.com`
   - `VITE_ASSETS_URL=https://<tu-distribucion>.cloudfront.net`
En el servidor establece `APP_URL` con el origen del cliente si utilizas un dominio personalizado. Si usas CloudFront, publica `public/assets/sector-zero.png` con la clave `assets/sector-zero.png` en el bucket de recursos.

4. Añade la regla de reescritura SPA (`200 Rewrite` hacia `/index.html`).

## 5. Eliminar Recursos AWS (Evitar Costos)

Cuando finalice la demostración o competencia:

```bash
cd infrastructure
npx cdk destroy
```
