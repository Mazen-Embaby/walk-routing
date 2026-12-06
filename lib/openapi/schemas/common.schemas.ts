import { OpenApiSchema } from '../types';

export const commonSchemas: Record<string, OpenApiSchema> = {
  ErrorResponse: {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'string',
        description: 'Human-readable error description',
        example: 'Invalid or missing query parameters',
      },
      code: {
        type: 'string',
        description: 'Application error code',
        example: 'BAD_REQUEST',
      },
    },
  },
  Coordinates: {
    type: 'object',
    required: ['lat', 'lng'],
    properties: {
      lat: {
        type: 'number',
        format: 'float',
        description: 'Latitude (-90 to +90)',
        example: 30.0444,
      },
      lng: {
        type: 'number',
        format: 'float',
        description: 'Longitude (-180 to +180)',
        example: 31.2357,
      },
    },
  },
  GeoJsonLineString: {
    type: 'object',
    required: ['type', 'coordinates'],
    properties: {
      type: {
        type: 'string',
        enum: ['LineString'],
        example: 'LineString',
      },
      coordinates: {
        type: 'array',
        items: {
          type: 'array',
          items: {
            type: 'number',
          },
        },
        example: [
          [31.2357, 30.0444],
          [31.2389, 30.0489],
        ],
      },
    },
  },
};
