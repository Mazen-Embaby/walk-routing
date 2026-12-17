import { OpenApiPathItem } from '../types';

export const regionsPaths: Record<string, OpenApiPathItem> = {
  '/api/regions': {
    get: {
      tags: ['GTFS Pipelines & Sync'],
      summary: 'Get published region catalog',
      description:
        'Returns the filtered, client-safe transit region catalog grouped by country, including per-region routingBaseUrl values and excluding internal pipeline configuration.',
      parameters: [
        {
          name: 'country',
          in: 'query',
          description: 'Optional two-letter country code filter (e.g. EG)',
          schema: { type: 'string', example: 'EG' },
        },
        {
          name: 'ids',
          in: 'query',
          description:
            'Optional comma-separated region IDs to filter by (case-insensitive)',
          schema: { type: 'string', example: 'EG_Cairo,EG_Train' },
        },
        {
          name: 'X-Regions-Preview-Key',
          in: 'header',
          description:
            'Optional shared preview key unlocking regions marked with availability="preview"',
          schema: { type: 'string' },
        },
        {
          name: 'If-None-Match',
          in: 'header',
          description:
            'Previously returned ETag for conditional 304 Not Modified responses',
          schema: { type: 'string' },
        },
      ],
      responses: {
        '200': {
          description: 'Filtered region catalog',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PublicRegionCatalog' },
            },
          },
        },
        '304': {
          description: 'Catalog unchanged for the provided If-None-Match ETag',
        },
        '400': {
          description: 'Invalid query parameters',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
        '404': {
          description: 'Requested country filter does not exist',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
};

