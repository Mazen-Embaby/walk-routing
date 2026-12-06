import { OpenApiSchema } from '../types';

export const transitSchemas: Record<string, OpenApiSchema> = {
  VehiclePosition: {
    type: 'object',
    required: ['latitude', 'longitude'],
    properties: {
      latitude: {
        type: 'number',
        format: 'float',
        example: 47.3782,
      },
      longitude: {
        type: 'number',
        format: 'float',
        example: 8.5402,
      },
      bearing: {
        type: 'number',
        description: 'Compass bearing in degrees (0 - 360)',
        example: 180.5,
      },
      odometer: {
        type: 'number',
        example: 12450.5,
      },
      speed: {
        type: 'number',
        description: 'Vehicle speed in meters per second',
        example: 14.2,
      },
    },
  },
  VehicleDescriptor: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        example: 'bus-1042',
      },
      label: {
        type: 'string',
        example: '1042',
      },
      licensePlate: {
        type: 'string',
        example: 'ZH 123456',
      },
    },
  },
  TripDescriptor: {
    type: 'object',
    properties: {
      tripId: {
        type: 'string',
        example: 'trip-9812-ch',
      },
      routeId: {
        type: 'string',
        example: 'IC1',
      },
      directionId: {
        type: 'integer',
        example: 0,
      },
      startTime: {
        type: 'string',
        example: '14:32:00',
      },
      startDate: {
        type: 'string',
        example: '20261028',
      },
      scheduleRelationship: {
        type: 'string',
        enum: ['SCHEDULED', 'ADDED', 'UNSCHEDULED', 'CANCELED'],
        example: 'SCHEDULED',
      },
    },
  },
  VehicleUpdate: {
    type: 'object',
    required: ['id', 'position', 'timestamp'],
    properties: {
      id: {
        type: 'string',
        example: 'vehicle-zh-1042',
      },
      vehicle: {
        $ref: '#/components/schemas/VehicleDescriptor',
      },
      trip: {
        $ref: '#/components/schemas/TripDescriptor',
      },
      position: {
        $ref: '#/components/schemas/VehiclePosition',
      },
      currentStopSequence: {
        type: 'integer',
        example: 4,
      },
      currentStatus: {
        type: 'string',
        enum: ['INCOMING_AT', 'STOPPED_AT', 'IN_TRANSIT_TO'],
        example: 'IN_TRANSIT_TO',
      },
      timestamp: {
        type: 'integer',
        description: 'POSIX timestamp in seconds',
        example: 1793201400,
      },
      congestionLevel: {
        type: 'string',
        enum: [
          'UNKNOWN_CONGESTION_LEVEL',
          'RUNNING_SMOOTHLY',
          'STOP_AND_GO',
          'CONGESTION',
          'SEVERE_CONGESTION',
        ],
        example: 'RUNNING_SMOOTHLY',
      },
      occupancyStatus: {
        type: 'string',
        enum: [
          'EMPTY',
          'MANY_SEATS_AVAILABLE',
          'FEW_SEATS_AVAILABLE',
          'STANDING_ROOM_ONLY',
          'CRUSHED_STANDING_ROOM_ONLY',
          'FULL',
          'NOT_ACCEPTING_PASSENGERS',
        ],
        example: 'MANY_SEATS_AVAILABLE',
      },
    },
  },
  StopTimeEvent: {
    type: 'object',
    properties: {
      delay: {
        type: 'integer',
        description: 'Delay in seconds (positive for late, negative for early)',
        example: 120,
      },
      time: {
        type: 'integer',
        description: 'POSIX timestamp in seconds',
        example: 1793201520,
      },
      uncertainty: {
        type: 'integer',
        example: 30,
      },
    },
  },
  StopTimeUpdate: {
    type: 'object',
    properties: {
      stopSequence: {
        type: 'integer',
        example: 5,
      },
      stopId: {
        type: 'string',
        example: 'ch:1:sloid:3000:500:32',
      },
      arrival: {
        $ref: '#/components/schemas/StopTimeEvent',
      },
      departure: {
        $ref: '#/components/schemas/StopTimeEvent',
      },
      scheduleRelationship: {
        type: 'string',
        enum: ['SCHEDULED', 'SKIPPED', 'NO_DATA'],
        example: 'SCHEDULED',
      },
    },
  },
  TripUpdate: {
    type: 'object',
    required: ['trip'],
    properties: {
      trip: {
        $ref: '#/components/schemas/TripDescriptor',
      },
      vehicle: {
        $ref: '#/components/schemas/VehicleDescriptor',
      },
      stopTimeUpdate: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/StopTimeUpdate',
        },
      },
      timestamp: {
        type: 'integer',
        example: 1793201400,
      },
      delay: {
        type: 'integer',
        example: 120,
      },
    },
  },
  EtaResponse: {
    type: 'object',
    required: ['etas', 'meta'],
    properties: {
      etas: {
        type: 'array',
        items: {
          $ref: '#/components/schemas/TripUpdate',
        },
      },
      meta: {
        type: 'object',
        properties: {
          country: { type: 'string', example: 'CH' },
          region: { type: 'string', example: 'CH_Switzerland' },
          feedUrl: { type: 'string', example: 'https://api.opentransportdata.swiss/la/gtfs-rt' },
          fetchedAt: { type: 'string', format: 'date-time' },
          totalEntities: { type: 'integer', example: 1420 },
        },
      },
    },
  },
  TransitCard: {
    type: 'object',
    required: ['id', 'name', 'country', 'type'],
    properties: {
      id: { type: 'string', example: 'eg-mwasalat-smartcard' },
      name: { type: 'string', example: 'Mwasalat Misr Card' },
      country: { type: 'string', example: 'EG' },
      city: { type: 'string', example: 'Cairo' },
      type: { type: 'string', enum: ['NFC', 'QR', 'BARCODE', 'HYBRID'], example: 'NFC' },
      primaryColor: { type: 'string', example: '#0055A5' },
      secondaryColor: { type: 'string', example: '#FFB81C' },
      nfcTech: { type: 'string', example: 'MifareClassic' },
      balanceSupported: { type: 'boolean', example: true },
      topUpUrl: { type: 'string', example: 'https://mwasalatmisr.com/topup' },
    },
  },
};
