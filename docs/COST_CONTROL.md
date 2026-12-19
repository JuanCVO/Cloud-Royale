# Estimación y Control de Costos AWS + Neon (Kirothon)

Esta arquitectura fue diseñada para minimizar costos durante desarrollo y hackathons, evitando componentes costosos innecesarios (como NAT Gateways, clústeres multi-nodo permanentes o llamadas LLM durante el juego en vivo).

## Estimación Mensual Aproximada (Uso Hackathon / Demo)

| Servicio | Configuración Recomendada | Costo Estimado |
|---|---|---|
| **Amazon EC2** | 1× `t3.small` (o `t3.micro` en Free Tier) sin NAT Gateway | $0 – $15 / mes |
| **AWS Amplify Hosting** | Build + hosting SPA (Free Tier incluido) | $0 – $2 / mes |
| **Amazon S3 + CloudFront** | Assets estáticos (< 5 GB, Free Tier CloudFront 1 TB) | $0 – $1 / mes |
| **Amazon Bedrock** | On-demand solo en informes post-partida y entrenamiento (e.g. Amazon Nova Lite / Micro) | < $1 – $3 / mes |
| **AWS Secrets Manager** | 1 secreto (`cloud-royale/runtime-secrets`) | ~$0.40 / mes |
| **Amazon Cognito** | Hasta 10,000 MAU gratuitos | $0 / mes |
| **AWS Lambda + CloudWatch** | Dentro del nivel gratuito mensual | $0 / mes |
| **Neon PostgreSQL** | Plan Free (scale-to-zero automático) | $0 / mes |

## Reglas de Control de Costos
1. **Sin NAT Gateway**: El stack CDK usa subred pública + Security Group estricto (ahorra ~$32/mes).
2. **Bedrock fuera del tiempo real**: Las preguntas competitivas usan el banco validado; Bedrock solo se invoca bajo demanda en informes post-partida o simulador de entrenamiento.
3. **Destrucción limpia**: Ejecuta `cd infrastructure && npx cdk destroy` tras finalizar la demostración.
4. **Alertas AWS Budgets**: Configura una alerta de presupuesto mensual ($10 USD) en AWS Billing antes de desplegar.
