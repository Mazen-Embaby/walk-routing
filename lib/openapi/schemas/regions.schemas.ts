import { OpenApiSchema } from '../types';

export const regionsSchemas: Record<string, OpenApiSchema> = {
  RegionBounds: {
    type: 'object',
    required: [
      'longitudeWest',
      'longitudeEast',
      'latitudeSouth',
      'latitudeNorth',
    ],
    properties: {
      longitudeWest: { type: 'number', example: 30.9 },
      longitudeEast: { type: 'number', example: 31.9 },
      latitudeSouth: { type: 'number', example: 29.8 },
      latitudeNorth: { type: 'number', example: 30.3 },
    },
  },
  PublicRegion: {
    type: 'object',
    required: [
      'id',
      'nameEn',
      'nameAr',
      'subtitleEn',
      'subtitleAr',
      'countryCode',
      'version',
      'estimatedSizeMb',
      'isDefaultSelected',
      'fetchOnline',
      'isSupportRT',
      'icon',
      'availability',
      'routingBaseUrl',
      'bounds',
      'attribution',
      'transitCards',
    ],
    properties: {
      id: { type: 'string', example: 'EG_Cairo' },
      nameEn: { type: 'string', example: 'Greater Cairo' },
      nameAr: { type: 'string', example: 'القاهرة الكبرى' },
      subtitleEn: { type: 'string' },
      subtitleAr: { type: 'string' },
      countryCode: { type: 'string', example: 'EG' },
      version: { type: 'string', example: '1.7.0' },
      estimatedSizeMb: { type: 'integer', example: 80 },
      isDefaultSelected: { type: 'boolean', example: true },
      fetchOnline: { type: 'boolean', example: false },
      isSupportRT: { type: 'boolean', example: false },
      icon: { type: 'string', example: 'subway_rounded' },
      availability: { type: 'string', enum: ['public', 'preview'] },
      routingBaseUrl: {
        type: 'string',
        nullable: true,
        example: 'https://eg.walkjourney.com/routing/EG/api/v6',
      },
      bounds: { $ref: '#/components/schemas/RegionBounds' },
      attribution: { type: 'array', items: { type: 'object' } },
      paymentConfig: { type: 'object' },
      transitCards: { type: 'array', items: { type: 'object' } },
    },
  },
  PublicCountry: {
    type: 'object',
    required: ['code', 'nameEn', 'nameAr', 'flag', 'regions'],
    properties: {
      code: { type: 'string', example: 'EG' },
      nameEn: { type: 'string', example: 'Egypt' },
      nameAr: { type: 'string', example: 'مصر' },
      flag: { type: 'string', example: 'assets/images/flags/eg.svg' },
      regions: {
        type: 'array',
        items: { $ref: '#/components/schemas/PublicRegion' },
      },
    },
  },
  PublicRegionCatalog: {
    type: 'object',
    required: ['schemaVersion', 'catalogVersion', 'countries'],
    properties: {
      schemaVersion: { type: 'integer', example: 1 },
      catalogVersion: { type: 'string', example: 'a1b2c3d4e5f60718' },
      countries: {
        type: 'array',
        items: { $ref: '#/components/schemas/PublicCountry' },
      },
    },
  },
};

