import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import { logStructured } from './cloudwatch';

export interface RuntimeSecretsStatus {
  secretsManagerEnabled: boolean;
  secretName: string | null;
  loadedFromAws: boolean;
}

let cachedStatus: RuntimeSecretsStatus = {
  secretsManagerEnabled: false,
  secretName: null,
  loadedFromAws: false,
};

/**
 * Loads runtime secrets from AWS Secrets Manager when AWS_SECRET_NAME and AWS_REGION
 * are configured (typically on Amazon EC2 or AWS Lambda via IAM Roles).
 * Never stores permanent AWS keys in source code and safely falls back to process.env locally.
 */
export async function hydrateRuntimeSecrets(): Promise<RuntimeSecretsStatus> {
  const secretName = process.env.AWS_SECRET_NAME?.trim() || '';
  const region = process.env.AWS_REGION?.trim() || '';

  if (!secretName || !region) {
    cachedStatus = {
      secretsManagerEnabled: false,
      secretName: null,
      loadedFromAws: false,
    };
    return cachedStatus;
  }

  try {
    const client = new SecretsManagerClient({ region });
    const response = await client.send(
      new GetSecretValueCommand({ SecretId: secretName })
    );

    if (response.SecretString) {
      const parsed = JSON.parse(response.SecretString) as Record<string, string>;
      const allowedKeys = [
        'DATABASE_URL',
        'DIRECT_URL',
        'SESSION_SECRET',
        'BEDROCK_MODEL_ID',
        'AWS_COGNITO_USER_POOL_ID',
        'AWS_COGNITO_CLIENT_ID',
      ];
      for (const key of allowedKeys) {
        if (parsed[key] && !process.env[key]) {
          process.env[key] = parsed[key];
        }
      }
      cachedStatus = {
        secretsManagerEnabled: true,
        secretName,
        loadedFromAws: true,
      };
      logStructured('info', 'secrets_manager_loaded', { secretName, region });
      return cachedStatus;
    }
  } catch (err) {
    logStructured('warn', 'secrets_manager_unavailable', {
      secretName,
      region,
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }

  cachedStatus = {
    secretsManagerEnabled: true,
    secretName,
    loadedFromAws: false,
  };
  return cachedStatus;
}

export function getSecretsStatus(): RuntimeSecretsStatus {
  return cachedStatus;
}
