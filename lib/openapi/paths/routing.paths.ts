import { OpenApiPathItem } from '../types';

export const routingPaths: Record<string, OpenApiPathItem> = {
  '/api/walk-route': {
    get: {
      tags: ['Routing & Navigation'],
      summary: 'Calculate walking pedestrian route',
      description: 'Calculates turn-by-turn pedestrian path, distance, duration, and GeoJSON coordinates using OSRM or Mapbox engines.',
      parameters: [
        {
          name: 'start',
          in: 'query',
          required: true,
          description: 'Origin coordinates as "lat,lng"',
          schema: { type: 'string', example: '30.0444,31.2357' },
        },
        {
          name: 'end',
          in: 'query',
          required: true,
          description: 'Destination coordinates as "lat,lng"',
          schema: { type: 'string', example: '30.0626,31.2497' },
        },
        {
          name: 'engine',
          in: 'query',
          description: 'Routing engine provider',
          schema: { type: 'string', enum: ['osrm', 'mapbox'], default: 'osrm' },
        },
      ],
      responses: {
        '200': {
          description: 'Computed walking path',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/WalkRouteResponse' },
            },
          },
        },
        '400': {
          description: 'Missing or malformed coordinates',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/traffic-route': {
    post: {
      tags: ['Routing & Navigation'],
      summary: 'Compute driving / traffic-aware route',
      description: 'Calculates road route with real-time congestion and encoded 1e5 polylines.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/TrafficRouteRequest' },
          },
        },
      },
      responses: {
        '200': {
          description: 'Computed traffic route',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TrafficRouteResponse' },
            },
          },
        },
      },
    },
  },
};

export const mobilityPaths: Record<string, OpenApiPathItem> = {
  '/api/mobility/estimate': {
    get: {
      tags: ['Mobility & Ride-Hailing'],
      summary: 'Estimate regional ride-hailing fares and ETAs',
      description:
        'Calculates region-calibrated fare ranges, estimated travel duration, pickup ETAs, and deep links across supported local ride-hailing providers (Uber, Careem, Bolt, Yango, Grab, Gojek, FreeNow, inDrive, DiDi, Karwa, OTaxi, SafeBoda).',
      parameters: [
        {
          name: 'region',
          in: 'query',
          required: true,
          description: 'Transit region identifier from regions.json (case-insensitive)',
          schema: { type: 'string', example: 'EG_Cairo' },
        },
        { name: 'pickupLat', in: 'query', required: true, schema: { type: 'number', example: 30.0444 } },
        { name: 'pickupLng', in: 'query', required: true, schema: { type: 'number', example: 31.2357 } },
        { name: 'dropoffLat', in: 'query', required: true, schema: { type: 'number', example: 30.0626 } },
        { name: 'dropoffLng', in: 'query', required: true, schema: { type: 'number', example: 31.2497 } },
        {
          name: 'currency',
          in: 'query',
          description: 'Optional ISO-4217 currency override; defaults to the region native currency',
          schema: { type: 'string', example: 'EGP' },
        },
      ],
      responses: {
        '200': {
          description: 'Regional ride-hailing fare and ETA estimates',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/MobilityEstimateResponse' },
            },
          },
        },
        '400': {
          description: 'Missing or invalid coordinates or unsupported currency',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
        '404': {
          description: 'Unknown or unsupported region identifier',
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
