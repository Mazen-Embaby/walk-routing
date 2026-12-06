import { OpenApiPathItem } from '../types';

export const otherPaths: Record<string, OpenApiPathItem> = {
  '/api/search': {
    get: {
      tags: ['Search & Geocoding'],
      summary: 'Search places, stations, and lines',
      description: 'Unified search endpoint across transit stations, line numbers, and geographic points of interest with location bias.',
      parameters: [
        { name: 'q', in: 'query', required: true, description: 'Search query text', schema: { type: 'string', example: 'Tahrir' } },
        { name: 'region', in: 'query', description: 'Country or region code', schema: { type: 'string', default: 'eg' } },
        { name: 'lat', in: 'query', description: 'User latitude for location bias', schema: { type: 'number' } },
        { name: 'lng', in: 'query', description: 'User longitude for location bias', schema: { type: 'number' } },
        { name: 'provider', in: 'query', schema: { type: 'string', enum: ['google', 'mapbox'], default: 'google' } },
      ],
      responses: {
        '200': {
          description: 'Search results',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SearchResponse' },
            },
          },
        },
      },
    },
  },
  '/api/stt': {
    post: {
      tags: ['Voice AI'],
      summary: 'Speech-to-Text Audio Transcription',
      description: 'Transcribes transit destination audio into text using Google Gemini Flash, with specialized support for Egyptian Arabic (ar-EG) transit slang.',
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: ['file'],
              properties: {
                file: { type: 'string', format: 'binary', description: 'Audio recording file (wav, m4a, mp3, ogg)' },
                prompt: { type: 'string', description: 'Prompt instructions for model', default: 'Transcribe the audio exactly.' },
                model: { type: 'string', default: 'gemini-2.5-flash' },
              },
            },
          },
        },
      },
      responses: {
        '200': {
          description: 'Transcription text',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SttResponse' },
            },
          },
        },
      },
    },
  },
  '/api/tts': {
    post: {
      tags: ['Voice AI'],
      summary: 'Text-to-Speech Audio Generation',
      description: 'Synthesizes spoken audio for next-stop voice announcements and turn-by-turn navigation alerts.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['text'],
              properties: {
                text: { type: 'string', example: 'المحطة القادمة: السادات' },
                locale: { type: 'string', example: 'ar-EG' },
              },
            },
          },
        },
      },
      responses: {
        '200': {
          description: 'Audio binary stream (audio/mpeg)',
          content: {
            'audio/mpeg': {
              schema: { type: 'string', format: 'binary' },
            },
          },
        },
      },
    },
  },
  '/api/user/favorites/places': {
    get: {
      tags: ['User & Favorites'],
      summary: 'Get saved favorite places',
      description: 'Returns the list of bookmarked places for the authenticated user.',
      security: [{ BearerAuth: [] }],
      responses: {
        '200': {
          description: 'List of favorite places',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/FavoritePlace' },
              },
            },
          },
        },
      },
    },
  },
  '/api/user/favorites/places/toggle': {
    post: {
      tags: ['User & Favorites'],
      summary: 'Toggle favorite place bookmark',
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['id', 'name', 'lat', 'lng'],
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
              },
            },
          },
        },
      },
      responses: {
        '200': {
          description: 'Place favorite toggled',
        },
      },
    },
  },
  '/api/user/favorites/routes': {
    get: {
      tags: ['User & Favorites'],
      summary: 'Get starred transit routes',
      security: [{ BearerAuth: [] }],
      responses: {
        '200': {
          description: 'List of starred routes',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/FavoriteRoute' },
              },
            },
          },
        },
      },
    },
  },
  '/api/user/favorites/routes/toggle': {
    post: {
      tags: ['User & Favorites'],
      summary: 'Toggle starred route',
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['routeId', 'routeShortName'],
              properties: {
                routeId: { type: 'string' },
                routeShortName: { type: 'string' },
                country: { type: 'string' },
                region: { type: 'string' },
              },
            },
          },
        },
      },
      responses: {
        '200': {
          description: 'Route starred status toggled',
        },
      },
    },
  },
  '/api/contributions': {
    get: {
      tags: ['Community Contributions'],
      summary: 'Get crowd-sourced transit reports',
      description: 'Returns real-time community reports (delays, crowding, broken AC, fare changes) within a region.',
      parameters: [
        { name: 'country', in: 'query', schema: { type: 'string' } },
        { name: 'region', in: 'query', schema: { type: 'string' } },
      ],
      responses: {
        '200': {
          description: 'List of reports',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/Contribution' },
              },
            },
          },
        },
      },
    },
    post: {
      tags: ['Community Contributions'],
      summary: 'Submit new community transit report',
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['type', 'country', 'region', 'description'],
              properties: {
                type: { type: 'string', enum: ['DELAY', 'CROWDING', 'BROKEN_AC', 'FARE_CHANGE', 'OTHER'] },
                country: { type: 'string' },
                region: { type: 'string' },
                lineOrStop: { type: 'string' },
                description: { type: 'string' },
              },
            },
          },
        },
      },
      responses: {
        '201': {
          description: 'Report submitted successfully',
        },
      },
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Authentication'],
      summary: 'User sign-in with credentials',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['email', 'password'],
              properties: {
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password' },
              },
            },
          },
        },
      },
      responses: {
        '200': {
          description: 'Authentication successful',
        },
        '401': {
          description: 'Invalid credentials',
        },
      },
    },
  },
  '/api/auth/logout': {
    post: {
      tags: ['Authentication'],
      summary: 'Sign out and invalidate session',
      responses: {
        '200': {
          description: 'Successfully signed out',
        },
      },
    },
  },
  '/api/auth/[...all]': {
    get: {
      tags: ['Authentication'],
      summary: 'Better-Auth dynamic handler',
      description: 'Handles OAuth callbacks, session verification, and token operations.',
      responses: {
        '200': { description: 'Better-Auth response' },
      },
    },
    post: {
      tags: ['Authentication'],
      summary: 'Better-Auth dynamic actions',
      responses: {
        '200': { description: 'Better-Auth action executed' },
      },
    },
  },
};
