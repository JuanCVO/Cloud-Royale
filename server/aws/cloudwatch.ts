import {
  CloudWatchClient,
  PutMetricDataCommand,
  type StandardUnit,
} from '@aws-sdk/client-cloudwatch';

type LogLevel = 'info' | 'warn' | 'error';

const CLOUDWATCH_NAMESPACE = 'CloudRoyale/GameServer';
let cwClient: CloudWatchClient | null = null;

function getCloudWatchClient(): CloudWatchClient | null {
  const region = process.env.AWS_REGION?.trim();
  const isProd = process.env.NODE_ENV === 'production';
  if (!region || !isProd) return null;
  if (!cwClient) {
    cwClient = new CloudWatchClient({ region });
  }
  return cwClient;
}

export function logStructured(
  level: LogLevel,
  event: string,
  details: Record<string, unknown> = {}
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    service: 'cloud-royale-server',
    level,
    event,
    ...details,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export async function publishCloudWatchMetric(
  metricName: string,
  value: number,
  unit: StandardUnit = 'Count'
): Promise<void> {
  const client = getCloudWatchClient();
  if (!client) return;

  try {
    await client.send(
      new PutMetricDataCommand({
        Namespace: CLOUDWATCH_NAMESPACE,
        MetricData: [
          {
            MetricName: metricName,
            Timestamp: new Date(),
            Value: value,
            Unit: unit,
          },
        ],
      })
    );
  } catch (err) {
    logStructured('warn', 'cloudwatch_metric_failed', {
      metricName,
      message: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}

export function isCloudWatchActive(): boolean {
  return Boolean(process.env.AWS_REGION?.trim() && process.env.NODE_ENV === 'production');
}
