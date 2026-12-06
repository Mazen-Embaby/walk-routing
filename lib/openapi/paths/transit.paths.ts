import { OpenApiPathItem } from '../types';

export const transitPaths: Record<string, OpenApiPathItem> = {
  '/api/transit/cards': {
    get: {
      tags: ['Transit Cards & NFC'],
      summary: 'Get transit cards catalog',
      description: 'Returns supported public transit smart cards, NFC card templates, fare rules, and styling per region.',
      responses: {
        '200': {
          description: 'List of transit cards',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/TransitCard' },
              },
            },
          },
        },
      },
    },
  },
  '/api/transit/ch/switzerland/eta': {
    get: {
      tags: ['GTFS-RT Switzerland'],
      summary: 'Switzerland Nationwide Real-time ETAs',
      description: 'Fetches live trip updates and delays from opentransportdata.swiss for train, bus, and tram networks.',
      parameters: [
        {
          name: 'routeId',
          in: 'query',
          description: 'Filter by GTFS route ID',
          schema: { type: 'string', example: '91-N-Y-j26-1' },
        },
        {
          name: 'stopId',
          in: 'query',
          description: 'Filter by stop point ref (SLOID)',
          schema: { type: 'string', example: 'ch:1:sloid:3000' },
        },
      ],
      responses: {
        '200': {
          description: 'Real-time ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/ch/switzerland/vehicles': {
    get: {
      tags: ['GTFS-RT Switzerland'],
      summary: 'Switzerland Synthetic Vehicle Positions',
      description: 'Calculates high-precision real-time vehicle coordinates, speeds, and forward compass bearings interpolated between stations from live Swiss checkpoints.',
      responses: {
        '200': {
          description: 'List of active vehicle positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
      },
    },
  },
  '/api/transit/ae/dubai/eta': {
    get: {
      tags: ['GTFS-RT UAE'],
      summary: 'Dubai RTA Real-time ETAs',
      description: 'Fetches live ETAs and bus delays for Dubai RTA.',
      parameters: [
        { name: 'routeId', in: 'query', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', schema: { type: 'string' } },
      ],
      responses: {
        '200': {
          description: 'Dubai ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/ae/dubai/vehicles': {
    get: {
      tags: ['GTFS-RT UAE'],
      summary: 'Dubai RTA Vehicle Positions',
      description: 'Real-time bus and tram vehicle positions for Dubai.',
      responses: {
        '200': {
          description: 'Active vehicle positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
      },
    },
  },
  '/api/transit/pl/warszawa/eta': {
    get: {
      tags: ['GTFS-RT Poland'],
      summary: 'Warsaw ZTM Real-time ETAs',
      description: 'Fetches live trip updates and delays for Warsaw transit.',
      parameters: [
        { name: 'routeId', in: 'query', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', schema: { type: 'string' } },
      ],
      responses: {
        '200': {
          description: 'Warsaw ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/pl/warszawa/vehicles': {
    get: {
      tags: ['GTFS-RT Poland'],
      summary: 'Warsaw ZTM Vehicle Positions',
      description: 'Real-time bus and tram positions for Warsaw.',
      responses: {
        '200': {
          description: 'Warsaw vehicles',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
      },
    },
  },
  '/api/transit/id/jakarta/eta': {
    get: {
      tags: ['GTFS-RT Indonesia'],
      summary: 'Jakarta TransJakarta Real-time ETAs',
      description: 'Fetches live ETAs and delays for TransJakarta BRT network.',
      responses: {
        '200': {
          description: 'Jakarta ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/id/jakarta/vehicles': {
    get: {
      tags: ['GTFS-RT Indonesia'],
      summary: 'Jakarta TransJakarta Vehicle Positions',
      description: 'Live GPS vehicle telemetry for TransJakarta BRT buses.',
      responses: {
        '200': {
          description: 'Active vehicle positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { $ref: '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
      },
    },
  },
  '/api/transit/om/oman/eta': {
    get: {
      tags: ['GTFS-RT Oman'],
      summary: 'Oman Mwasalat Real-time ETAs',
      description: 'Live trip updates for Oman Mwasalat bus and coach network.',
      responses: {
        '200': {
          description: 'Oman ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/my/rail/eta': {
    get: {
      tags: ['GTFS-RT Malaysia'],
      summary: 'Kuala Lumpur RapidKL Rail ETAs',
      description: 'Real-time train arrival estimates for LRT, MRT, and Monorail lines.',
      responses: {
        '200': {
          description: 'RapidKL ETAs',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/EtaResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/east-anglia/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'East Anglia Buses (Cambridge, Norwich, Ipswich) Real-time ETAs',
      description: 'East Anglia regional bus network and Cambridge Guided Busway live telemetry via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'East Anglia Buses (Cambridge, Norwich, Ipswich) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/east-anglia/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'East Anglia Buses (Cambridge, Norwich, Ipswich) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for East Anglia Buses (Cambridge, Norwich, Ipswich) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'East Anglia Buses (Cambridge, Norwich, Ipswich) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/east-midlands/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'East Midlands Buses & NET Tram (Nottingham, Leicester, Derby) Real-time ETAs',
      description: 'East Midlands regional buses and Nottingham NET tram live telemetry via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'East Midlands Buses & NET Tram (Nottingham, Leicester, Derby) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/east-midlands/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'East Midlands Buses & NET Tram (Nottingham, Leicester, Derby) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for East Midlands Buses & NET Tram (Nottingham, Leicester, Derby) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'East Midlands Buses & NET Tram (Nottingham, Leicester, Derby) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/london/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'London TfL & Regional Buses Real-time ETAs',
      description: 'Greater London buses, TfL services, and regional connectors live telemetry via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'London TfL & Regional Buses ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/london/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'London TfL & Regional Buses Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for London TfL & Regional Buses via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'London TfL & Regional Buses Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/north-east/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'North East Buses & Tyne and Wear Metro (Newcastle, Sunderland) Real-time ETAs',
      description: 'North East regional buses and Nexus Tyne and Wear Metro live telemetry via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'North East Buses & Tyne and Wear Metro (Newcastle, Sunderland) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/north-east/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'North East Buses & Tyne and Wear Metro (Newcastle, Sunderland) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for North East Buses & Tyne and Wear Metro (Newcastle, Sunderland) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'North East Buses & Tyne and Wear Metro (Newcastle, Sunderland) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/north-west/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'North West Bee Network & Merseyrail (Manchester, Liverpool) Real-time ETAs',
      description: 'Greater Manchester Bee Network buses, Metrolink tram, and Merseyside buses via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'North West Bee Network & Merseyrail (Manchester, Liverpool) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/north-west/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'North West Bee Network & Merseyrail (Manchester, Liverpool) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for North West Bee Network & Merseyrail (Manchester, Liverpool) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'North West Bee Network & Merseyrail (Manchester, Liverpool) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/scotland/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Scotland Regional Buses & Subway (Glasgow, Edinburgh, Aberdeen) Real-time ETAs',
      description: 'Scotland nationwide bus services, Lothian Buses, and Glasgow SPT via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Scotland Regional Buses & Subway (Glasgow, Edinburgh, Aberdeen) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/scotland/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Scotland Regional Buses & Subway (Glasgow, Edinburgh, Aberdeen) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for Scotland Regional Buses & Subway (Glasgow, Edinburgh, Aberdeen) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Scotland Regional Buses & Subway (Glasgow, Edinburgh, Aberdeen) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/south-east/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'South East Regional Buses (Brighton, Oxford, Southampton) Real-time ETAs',
      description: 'South East regional bus services, Brighton & Hove, and Oxford Bus Company via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'South East Regional Buses (Brighton, Oxford, Southampton) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/south-east/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'South East Regional Buses (Brighton, Oxford, Southampton) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for South East Regional Buses (Brighton, Oxford, Southampton) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'South East Regional Buses (Brighton, Oxford, Southampton) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/south-west/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'South West Buses & MetroBus (Bristol, Bath, Plymouth) Real-time ETAs',
      description: 'West of England MetroBus, First Bus, and regional South West networks via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'South West Buses & MetroBus (Bristol, Bath, Plymouth) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/south-west/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'South West Buses & MetroBus (Bristol, Bath, Plymouth) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for South West Buses & MetroBus (Bristol, Bath, Plymouth) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'South West Buses & MetroBus (Bristol, Bath, Plymouth) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/wales/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Wales Regional Buses & TfW (Cardiff, Swansea, Newport) Real-time ETAs',
      description: 'Cardiff Bus, Newport Bus, and Transport for Wales (TfW) bus network via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Wales Regional Buses & TfW (Cardiff, Swansea, Newport) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/wales/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Wales Regional Buses & TfW (Cardiff, Swansea, Newport) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for Wales Regional Buses & TfW (Cardiff, Swansea, Newport) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Wales Regional Buses & TfW (Cardiff, Swansea, Newport) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/west-midlands/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'West Midlands Buses & Metro (Birmingham, Coventry) Real-time ETAs',
      description: 'Transport for West Midlands (TfWM) buses and West Midlands Metro tram via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'West Midlands Buses & Metro (Birmingham, Coventry) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/west-midlands/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'West Midlands Buses & Metro (Birmingham, Coventry) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for West Midlands Buses & Metro (Birmingham, Coventry) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'West Midlands Buses & Metro (Birmingham, Coventry) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/yorkshire/eta': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Yorkshire Buses & Supertram (Leeds, Sheffield, Bradford) Real-time ETAs',
      description: 'West & South Yorkshire buses, Leeds city network, and Sheffield Supertram via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'stopId', in: 'query', description: 'Filter by stop point ID / NaPTAN code', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Yorkshire Buses & Supertram (Leeds, Sheffield, Bradford) ETAs',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/EtaResponse' },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
  '/api/transit/gb/yorkshire/vehicles': {
    get: {
      tags: ['GTFS-RT United Kingdom'],
      summary: 'Yorkshire Buses & Supertram (Leeds, Sheffield, Bradford) Vehicle Positions',
      description: 'Real-time GPS vehicle coordinates, speed, and headway for Yorkshire Buses & Supertram (Leeds, Sheffield, Bradford) via DfT BODS.',
      parameters: [
        { name: 'routeId', in: 'query', description: 'Filter by GTFS route ID', schema: { type: 'string' } },
        { name: 'vehicleId', in: 'query', description: 'Filter by vehicle reference / license plate', schema: { type: 'string' } },
        { name: 'tripId', in: 'query', description: 'Filter by GTFS trip ID', schema: { type: 'string' } },
        { name: 'directionId', in: 'query', description: 'Filter by trip direction (0 or 1)', schema: { type: 'integer', enum: [0, 1] } },
      ],
      responses: {
        '200': {
          description: 'Yorkshire Buses & Supertram (Leeds, Sheffield, Bradford) Vehicle Positions',
          content: {
            'application/json': {
              schema: {
                type: 'array',
                items: { "$ref": '#/components/schemas/VehicleUpdate' },
              },
            },
          },
        },
        '500': {
          description: 'Upstream BODS service or server error',
          content: {
            'application/json': {
              schema: { "$ref": '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
    },
  },
};
