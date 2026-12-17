import { OpenApiSpec } from './types';
import { commonSchemas } from './schemas/common.schemas';
import { transitSchemas } from './schemas/transit.schemas';
import { gtfsSchemas } from './schemas/gtfs.schemas';
import { regionsSchemas } from './schemas/regions.schemas';
import {
  routingSchemas,
  mobilitySchemas,
  searchSchemas,
  voiceSchemas,
  userSchemas,
} from './schemas/other.schemas';
import { transitPaths } from './paths/transit.paths';
import { gtfsPaths } from './paths/gtfs.paths';
import { regionsPaths } from './paths/regions.paths';
import { routingPaths, mobilityPaths } from './paths/routing.paths';
import { otherPaths } from './paths/other.paths';

export * from './types';

/**
 * Returns the complete OpenAPI 3.0.3 specification for the Next.js API.
 */
export function getOpenApiSpec(): OpenApiSpec {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Multi Transit Next.js API',
      version: '1.0.0',
      description:
        'Comprehensive multi-region public transit backend supporting real-time GTFS-RT telemetry (United Kingdom, Switzerland, Poland, UAE, Oman, Indonesia, Malaysia), offline SQLite GTFS pipelines and delta binary patching, pedestrian walking & driving routing, mobility fare estimates, Gemini-powered voice AI transcription, and public transit smart cards.',
      contact: {
        name: 'Multi Transit Engineering Team',
        url: 'https://github.com/daeeim/meshwark',
      },
      license: {
        name: 'Proprietary / Multi Transit',
      },
    },
    servers: [
      {
        url: '/',
        description: 'Current Environment (Development / Staging / Production)',
      },
    ],
    tags: [
      {
        name: 'GTFS-RT United Kingdom',
        description: 'Department for Transport (DfT) Bus Open Data Service (BODS) and Transport for London (TfL) live trip updates, arrival predictions, and GPS vehicle tracking across London and 11 UK regions.',
      },
      {
        name: 'GTFS-RT Switzerland',
        description: 'National real-time transit trip updates, delays, and synthetic vehicle positions (opentransportdata.swiss).',
      },
      {
        name: 'GTFS-RT Poland',
        description: 'Live trip updates and vehicle telemetry across Warsaw, Krakow, Gdansk, Poznan, and regional networks.',
      },
      {
        name: 'GTFS-RT UAE',
        description: 'Dubai RTA and Abu Dhabi ITC real-time buses and vehicles.',
      },
      {
        name: 'GTFS-RT Indonesia',
        description: 'TransJakarta BRT and Jabodetabek regional real-time telemetry.',
      },
      {
        name: 'GTFS-RT Oman',
        description: 'Mwasalat Sultanate of Oman transit network.',
      },
      {
        name: 'GTFS-RT Malaysia',
        description: 'RapidKL Kuala Lumpur LRT, MRT, and Monorail rail telemetry.',
      },
      {
        name: 'Transit Cards & NFC',
        description: 'Public transit smart cards, NFC identifiers, fare rules, and templates.',
      },
      {
        name: 'GTFS Pipelines & Sync',
        description: 'Offline database bundles, manifest updates, and binary delta patching.',
      },
      {
        name: 'Routing & Navigation',
        description: 'Pedestrian walking routes and driving traffic routing.',
      },
      {
        name: 'Mobility & Ride-Hailing',
        description: 'Ride fare comparisons, ETAs, and deep links (Uber, Careem, Bolt).',
      },
      {
        name: 'Search & Geocoding',
        description: 'Multi-modal station, line, and place geocoding search.',
      },
      {
        name: 'Voice AI',
        description: 'Gemini Speech-to-Text (STT) and navigation voice alerts (TTS).',
      },
      {
        name: 'User & Favorites',
        description: 'Bookmarked locations and starred transit lines.',
      },
      {
        name: 'Community Contributions',
        description: 'Crowd-sourced reporting of delays, crowding, and fare changes.',
      },
      {
        name: 'Authentication',
        description: 'Better-Auth credentials, sessions, and OAuth flows.',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Provide your user or service JWT token in the Authorization header.',
        },
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Static administrative or client API key.',
        },
      },
      schemas: {
        ...commonSchemas,
        ...transitSchemas,
        ...gtfsSchemas,
        ...regionsSchemas,
        ...routingSchemas,
        ...mobilitySchemas,
        ...searchSchemas,
        ...voiceSchemas,
        ...userSchemas,
      },
    },
    paths: {
      ...transitPaths,
      ...gtfsPaths,
      ...regionsPaths,
      ...routingPaths,
      ...mobilityPaths,
      ...otherPaths,
    },
  };
}
