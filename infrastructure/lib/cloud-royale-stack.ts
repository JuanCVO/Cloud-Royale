import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';

/**
 * Cloud Royale: The Last Architect — AWS CDK Infrastructure Stack
 * NOTE: Resources are ONLY provisioned when an authorized operator runs `cdk deploy`.
 * Run `cdk destroy` after Kirothon demos to eliminate ongoing AWS costs.
 */
export class CloudRoyaleStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. VPC with public subnet for cost-conscious single-EC2 hackathon topology (no NAT Gateway cost)
    const vpc = new ec2.Vpc(this, 'CloudRoyaleVpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'PublicSubnet',
          subnetType: ec2.SubnetType.PUBLIC,
        },
      ],
    });

    // 2. Private Amazon S3 bucket for game assets (Tilemaps, Sprites, Audio) + CloudFront OAC
    const assetsBucket = new s3.Bucket(this, 'GameAssetsBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      versioned: true,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const distribution = new cloudfront.Distribution(this, 'AssetsCloudFront', {
      comment: 'Cloud Royale Game Assets CDN',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(assetsBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
    });

    // 3. AWS Secrets Manager secret for Neon DATABASE_URL & SESSION_SECRET (populated post-deploy)
    const runtimeSecret = new secretsmanager.Secret(this, 'RuntimeSecrets', {
      secretName: 'cloud-royale/runtime-secrets',
      description: 'Neon PostgreSQL DATABASE_URL and Cloud Royale backend session secret',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({
          DATABASE_URL: 'REPLACE_WITH_NEON_DATABASE_URL',
          DIRECT_URL: 'REPLACE_WITH_NEON_DIRECT_URL',
        }),
        generateStringKey: 'SESSION_SECRET',
        excludePunctuation: true,
      },
    });

    // 4. Amazon Cognito User Pool for secure Architect accounts
    const userPool = new cognito.UserPool(this, 'ArchitectUserPool', {
      userPoolName: 'cloud-royale-architects',
      selfSignUpEnabled: true,
      signInAliases: { username: true, email: true },
      passwordPolicy: {
        minLength: 8,
        requireDigits: true,
        requireLowercase: true,
        requireUppercase: true,
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const userPoolClient = userPool.addClient('WebClient', {
      authFlows: { userSrp: true, userPassword: true },
    });

    // 5. Amazon CloudWatch Log Group
    const serverLogGroup = new logs.LogGroup(this, 'GameServerLogGroup', {
      logGroupName: '/cloud-royale/game-server',
      retention: logs.RetentionDays.TWO_WEEKS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // 6. Least-privilege IAM Role for Amazon EC2 Game Server
    const ec2Role = new iam.Role(this, 'GameServerEc2Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore'),
      ],
    });

    runtimeSecret.grantRead(ec2Role);
    serverLogGroup.grantWrite(ec2Role);
    ec2Role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['cloudwatch:PutMetricData'],
        resources: ['*'],
        conditions: {
          StringEquals: { 'cloudwatch:namespace': 'CloudRoyale/GameServer' },
        },
      })
    );
    // Scoped Amazon Bedrock inference access (Cloud Intelligence Engine)
    ec2Role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel', 'bedrock:Converse'],
        resources: ['arn:aws:bedrock:*::foundation-model/*'],
      })
    );

    // 7. Amazon EC2 Security Group & Persistent Multiplayer Instance (t3.small)
    const sg = new ec2.SecurityGroup(this, 'GameServerSG', {
      vpc,
      description: 'Allow HTTPS, HTTP, and WebSocket traffic to Cloud Royale EC2',
      allowAllOutbound: true,
    });
    sg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), 'HTTP / Reverse Proxy');
    sg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS / WSS');

    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      'dnf update -y',
      'dnf install -y docker git',
      'systemctl enable --now docker',
      'usermod -aG docker ec2-user'
    );

    const gameServerInstance = new ec2.Instance(this, 'GameServerInstance', {
      vpc,
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.SMALL),
      machineImage: ec2.MachineImage.latestAmazonLinux2023(),
      securityGroup: sg,
      role: ec2Role,
      userData,
    });

    // 8. Complementary AWS Lambda for asynchronous post-match & leaderboard tasks
    const maintenanceLambda = new lambda.Function(this, 'LeaderboardMaintenanceFn', {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      timeout: cdk.Duration.seconds(30),
      memorySize: 256,
      environment: {
        AWS_SECRET_NAME: runtimeSecret.secretName,
      },
      code: lambda.Code.fromInline(
        'exports.handler = async () => ({ statusCode: 200, note: "Bundle /lambda/leaderboard-maintenance.ts during CI/CD" });'
      ),
    });
    runtimeSecret.grantRead(maintenanceLambda);

    new events.Rule(this, 'HourlyMaintenanceSchedule', {
      schedule: events.Schedule.rate(cdk.Duration.hours(6)),
      targets: [new targets.LambdaFunction(maintenanceLambda)],
    });

    // Stack Outputs
    new cdk.CfnOutput(this, 'Ec2PublicIp', { value: gameServerInstance.instancePublicIp });
    new cdk.CfnOutput(this, 'AssetsBucketName', { value: assetsBucket.bucketName });
    new cdk.CfnOutput(this, 'CloudFrontAssetsUrl', {
      value: `https://${distribution.distributionDomainName}`,
    });
    new cdk.CfnOutput(this, 'CognitoUserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'CognitoClientId', { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, 'RuntimeSecretName', { value: runtimeSecret.secretName });
  }
}
