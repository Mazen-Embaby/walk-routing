import { OpenApiPathItem } from '../types';

export const gtfsPaths: Record<string, OpenApiPathItem> = {
  '/api/gtfs/manifest': {
    get: {
      tags: ['GTFS Pipelines & Sync'],
      summary: 'Get GTFS manifest and update plan',
      description: 'Checks for offline GTFS bundle updates and generates delta patch download chains for mobile clients.',
      parameters: [
        {
          name: 'country',
          in: 'query',
          required: true,
          description: 'Two-letter uppercase country code (e.g. EG, AE, PL, CH)',
          schema: { type: 'string', example: 'EG' },
        },
        {
          name: 'region',
          in: 'query',
          required: true,
          description: 'Region identifier (e.g. EG_Cairo, AE_Dubai)',
          schema: { type: 'string', example: 'EG_Cairo' },
        },
        {
          name: 'version',
          in: 'query',
          required: true,
          description: 'Target version or "latest"',
          schema: { type: 'string', example: 'latest' },
        },
        {
          name: 'current_version',
          in: 'query',
          description: 'Installed version on device (if provided, computes delta patch chain)',
          schema: { type: 'string', example: '1.2.0' },
        },
      ],
      responses: {
        '200': {
          description: 'GTFS Manifest with download URLs or patch chain',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/GtfsManifest' },
            },
          },
        },
        '400': {
          description: 'Missing required parameters',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/gtfs/download': {
    get: {
      tags: ['GTFS Pipelines & Sync'],
      summary: 'Download offline SQLite GTFS database',
      description: 'Streams the precompiled SQLite database or delta patch file with one-time OTTR token authentication.',
      parameters: [
        {
          name: 'token',
          in: 'query',
          required: true,
          description: 'Single-use OTTR download token from manifest',
          schema: { type: 'string' },
        },
      ],
      responses: {
        '200': {
          description: 'Binary SQLite database file stream',
          content: {
            'application/octet-stream': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
        '401': {
          description: 'Expired or invalid OTTR token',
        },
      },
    },
  },
  '/api/gtfs/patch': {
    post: {
      tags: ['GTFS Pipelines & Sync'],
      summary: 'Trigger or query binary GTFS patch',
      description: 'Generates or validates an incremental delta patch between two GTFS database versions.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/GtfsPatchRequest' },
          },
        },
      },
      responses: {
        '200': {
          description: 'Patch generated successfully',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PatchChainItem' },
            },
          },
        },
      },
    },
  },
  '/api/gtfs/auth-key': {
    get: {
      tags: ['GTFS Pipelines & Sync'],
      summary: 'Obtain GTFS pipeline auth key',
      description: 'Issues signed authorization keys for internal GTFS ingestion and sync operations.',
      security: [{ BearerAuth: [] }],
      responses: {
        '200': {
          description: 'Auth key issued',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/GtfsAuthKeyResponse' },
            },
          },
        },
      },
    },
  },
};
