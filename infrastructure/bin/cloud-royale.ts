#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CloudRoyaleStack } from '../lib/cloud-royale-stack';

const app = new cdk.App();

new CloudRoyaleStack(app, 'CloudRoyaleStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
  description:
    'Cloud Royale: The Last Architect — AWS Cloud-Native Infrastructure (EC2, S3, CloudFront, Cognito, Secrets Manager, CloudWatch, Lambda, Bedrock IAM)',
});
