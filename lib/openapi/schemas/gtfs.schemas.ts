import { OpenApiSchema } from '../types';

export const gtfsSchemas: Record<string, OpenApiSchema> = {
  PatchChainItem: {
    type: 'object',
    required: ['fromVersion', 'toVersion', 'url', 'sizeBytes', 'sha256'],
    properties: {
      fromVersion: { type: 'string', example: '1.2.0' },
      toVersion: { type: 'string', example: '1.3.0' },
      url: { type: 'string', format: 'uri' },
      sizeBytes: { type: 'integer', example: 142050 },
      sha256: { type: 'string', example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
    },
  },
  GtfsManifest: {
    type: 'object',
    required: ['country', 'region', 'version', 'fullDownloadUrl', 'sizeBytes'],
    properties: {
      country: { type: 'string', example: 'EG' },
      region: { type: 'string', example: 'EG_Cairo' },
      version: { type: 'string', example: '1.3.0' },
      fullDownloadUrl: { type: 'string', format: 'uri' },
      fullDownloadToken: { type: 'string' },
      sizeBytes: { type: 'integer', example: 14500000 },
      sha256: { type: 'string' },
      patchChain: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/PatchChainItem',
        },
      },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  GtfsPatchRequest: {
    type: 'object',
    required: ['country', 'region', 'baseVersion', 'targetVersion'],
    properties: {
      country: { type: 'string', example: 'EG' },
      region: { type: 'string', example: 'EG_Cairo' },
      baseVersion: { type: 'string', example: '1.2.0' },
      targetVersion: { type: 'string', example: '1.3.0' },
    },
  },
  GtfsAuthKeyResponse: {
    type: 'object',
    required: ['key', 'expiresAt'],
    properties: {
      key: { type: 'string' },
      expiresAt: { type: 'string', format: 'date-time' },
    },
  },
};
