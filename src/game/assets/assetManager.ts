/**
 * 3D Asset resolution layer supporting procedural/local development resources
 * and Amazon S3 + Amazon CloudFront CDN distribution (GLB/GLTF models, KTX2 textures,
 * audio, avatars) in production via VITE_ASSETS_URL.
 */
const ASSETS_BASE = (import.meta.env.VITE_ASSETS_URL || '').replace(/\/+$/, '');

export function resolveGameAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  if (ASSETS_BASE) {
    return `${ASSETS_BASE}/${clean}`;
  }
  return `/${clean}`;
}

export function resolve3DModelUrl(modelName: string): string {
  const filename = modelName.endsWith('.glb') || modelName.endsWith('.gltf')
    ? modelName
    : `${modelName}.glb`;
  return resolveGameAssetUrl(`models/${filename}`);
}

export function getAssetSourceMode(): 'cloudfront-s3' | 'local-procedural' {
  return ASSETS_BASE ? 'cloudfront-s3' : 'local-procedural';
}
