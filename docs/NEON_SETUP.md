# Guía de Configuración de Neon PostgreSQL

Cloud Royale utiliza **Neon PostgreSQL** con **Drizzle ORM** como base de datos relacional externa para usuarios, sesiones, banco de preguntas, partidas competitivas, intentos y leaderboard.

## 1. Crear Proyecto en Neon

1. Crea una cuenta gratuita en [neon.tech](https://neon.tech) y crea un proyecto PostgreSQL (región recomendada: `us-east-1`, misma región que EC2/Bedrock).
2. Copia dos cadenas de conexión desde el dashboard de Neon:
   - **Pooled connection** → `DATABASE_URL` (uso en runtime del backend).
   - **Direct connection** → `DIRECT_URL` (uso en migraciones SQL).

## 2. Configurar Variables de Entorno

En tu archivo `.env` local (nunca versionado en Git) o en AWS Secrets Manager:

```env
DATABASE_URL="postgresql://<user>:<pass>@<host>-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://<user>:<pass>@<host>.us-east-1.aws.neon.tech/neondb?sslmode=require"
```

## 3. Ejecutar Migraciones SQL

Aplica la migración versionada incluida en `drizzle/0000_initial_schema.sql`:

```bash
psql "$DIRECT_URL" -f drizzle/0000_initial_schema.sql
```

O utilizando Drizzle Kit:

```bash
npx drizzle-kit push
```

Al iniciar el servidor (`npm run dev` o Docker), `server.ts` verificará la conexión TLS con Neon y cargará automáticamente el banco inicial de preguntas validadas en la tabla `questions` usando `ON CONFLICT DO NOTHING`.
