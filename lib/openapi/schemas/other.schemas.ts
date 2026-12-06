import { OpenApiSchema } from '../types';

export const routingSchemas: Record<string, OpenApiSchema> = {
  WalkRouteResponse: {
    type: 'object',
    required: ['engine', 'distance', 'duration', 'geometry'],
    properties: {
      engine: { type: 'string', example: 'OSRM' },
      distance: { type: 'number', description: 'Walking distance in meters', example: 1250 },
      duration: { type: 'number', description: 'Walking time in seconds', example: 900 },
      geometry: { $ref: '#/components/schemas/GeoJsonLineString' },
    },
  },
  TrafficRouteRequest: {
    type: 'object',
    required: ['origin', 'destination'],
    properties: {
      provider: { type: 'string', enum: ['google', 'osrm', 'mapbox'], default: 'google' },
      origin: { $ref: '#/components/schemas/Coordinates' },
      destination: { $ref: '#/components/schemas/Coordinates' },
      waypoints: {
        type: 'array',
        items: { $ref: '#/components/schemas/Coordinates' },
      },
    },
  },
  TrafficRouteResponse: {
    type: 'object',
    required: ['provider', 'distanceMeters', 'durationSeconds', 'encodedPolyline'],
    properties: {
      provider: { type: 'string', example: 'google' },
      distanceMeters: { type: 'number', example: 15400 },
      durationSeconds: { type: 'number', example: 1820 },
      encodedPolyline: { type: 'string', example: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' },
    },
  },
};

export const mobilitySchemas: Record<string, OpenApiSchema> = {
  RideOption: {
    type: 'object',
    required: [
      'provider',
      'displayName',
      'tier',
      'minFare',
      'maxFare',
      'currency',
      'etaMinutes',
      'deepLinkUrl',
    ],
    properties: {
      provider: {
        type: 'string',
        enum: [
          'uber',
          'careem',
          'bolt',
          'yango',
          'grab',
          'gojek',
          'freenow',
          'indrive',
          'didi',
          'karwa',
          'otaxi',
          'safeboda',
        ],
        example: 'uber',
      },
      displayName: { type: 'string', example: 'Uber' },
      tier: { type: 'string', example: 'UberX' },
      minFare: { type: 'number', example: 68 },
      maxFare: { type: 'number', example: 92 },
      currency: { type: 'string', example: 'EGP' },
      etaMinutes: { type: 'integer', example: 4 },
      deepLinkUrl: { type: 'string', format: 'uri', example: 'https://m.uber.com/ul/?action=setPickup' },
    },
  },
  MobilityEstimateResponse: {
    type: 'object',
    required: ['region', 'country', 'currency', 'distanceKm', 'durationMinutes', 'estimates'],
    properties: {
      region: { type: 'string', example: 'EG_Cairo' },
      country: { type: 'string', example: 'EG' },
      currency: { type: 'string', example: 'EGP' },
      distanceKm: { type: 'number', example: 3.4 },
      durationMinutes: { type: 'integer', example: 9 },
      estimates: {
        type: 'array',
        items: { $ref: '#/components/schemas/RideOption' },
      },
    },
  },
};

export const searchSchemas: Record<string, OpenApiSchema> = {
  PlaceSearchResult: {
    type: 'object',
    required: ['id', 'name', 'coordinates'],
    properties: {
      id: { type: 'string', example: 'place_cairo_tahrir' },
      name: { type: 'string', example: 'Tahrir Square' },
      formattedAddress: { type: 'string', example: 'Tahrir, Downtown Cairo, Egypt' },
      type: { type: 'string', enum: ['STATION', 'STOP', 'POI', 'ADDRESS'], example: 'STATION' },
      coordinates: { $ref: '#/components/schemas/Coordinates' },
    },
  },
  SearchResponse: {
    type: 'object',
    required: ['results'],
    properties: {
      results: {
        type: 'array',
        items: { $ref: '#/components/schemas/PlaceSearchResult' },
      },
    },
  },
};

export const voiceSchemas: Record<string, OpenApiSchema> = {
  SttResponse: {
    type: 'object',
    required: ['text'],
    properties: {
      text: { type: 'string', example: 'عايز أروح محطة رمسيس' },
      detectedLanguage: { type: 'string', example: 'ar-EG' },
      confidence: { type: 'number', example: 0.98 },
    },
  },
};

export const userSchemas: Record<string, OpenApiSchema> = {
  FavoritePlace: {
    type: 'object',
    required: ['id', 'name', 'lat', 'lng'],
    properties: {
      id: { type: 'string', example: 'fav_home' },
      name: { type: 'string', example: 'Home' },
      address: { type: 'string', example: '12 Nile St, Zamalek' },
      lat: { type: 'number', example: 30.0626 },
      lng: { type: 'number', example: 31.2223 },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  FavoriteRoute: {
    type: 'object',
    required: ['id', 'routeId', 'routeShortName'],
    properties: {
      id: { type: 'string', example: 'fav_route_1' },
      routeId: { type: 'string', example: 'M1' },
      routeShortName: { type: 'string', example: 'Line 1' },
      country: { type: 'string', example: 'EG' },
      region: { type: 'string', example: 'EG_Cairo' },
    },
  },
  Contribution: {
    type: 'object',
    required: ['id', 'type', 'country', 'region', 'description'],
    properties: {
      id: { type: 'string', example: 'contrib_102' },
      type: { type: 'string', enum: ['DELAY', 'CROWDING', 'BROKEN_AC', 'FARE_CHANGE', 'OTHER'], example: 'DELAY' },
      country: { type: 'string', example: 'EG' },
      region: { type: 'string', example: 'EG_Cairo' },
      lineOrStop: { type: 'string', example: 'Bus 104' },
      description: { type: 'string', example: 'Bus delayed by 25 minutes due to traffic' },
      verified: { type: 'boolean', example: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
};
