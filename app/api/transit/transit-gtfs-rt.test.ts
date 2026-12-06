import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import { GET as getWarszawaEta } from './pl/warszawa/eta/route';
import { GET as getWarszawaVehicles } from './pl/warszawa/vehicles/route';
import { GET as getKrakowEta } from './pl/krakow/eta/route';
import { GET as getKrakowVehicles } from './pl/krakow/vehicles/route';
import { GET as getWroclawEta } from './pl/wroclaw/eta/route';
import { GET as getTrainEta } from './pl/train/eta/route';
import { GET as getJabodetabekEta } from './id/jabodetabek/eta/route';
import { GET as getJabodetabekVehicles } from './id/jabodetabek/vehicles/route';
import { GET as getJakartaEta } from './id/jakarta/eta/route';
import { GET as getJakartaVehicles } from './id/jakarta/vehicles/route';
import { GET as getBaliEta } from './id/bali/eta/route';
import { GET as getSwitzerlandEta } from './ch/switzerland/eta/route';
import { GET as getSwitzerlandVehicles } from './ch/switzerland/vehicles/route';
import { GET as getLondonEta } from './gb/london/eta/route';
import { GET as getLondonVehicles } from './gb/london/vehicles/route';
import { GET as getNorthWestEta } from './gb/north-west/eta/route';
import { GET as getWestMidlandsVehicles } from './gb/west-midlands/vehicles/route';
import { GET as getRawPb } from './[country]/[region]/rt.pb/route';
import { GET as getStopTimes } from './[country]/[region]/stoptimes/route';
import {
  resolveFeedUrl,
  getFeedHeaders,
  matchesGtfsId,
  clearGtfsRtCache,
  extractRawGtfsTripId,
} from './utils/gtfsRtFetcher';

describe('Regional GTFS-RT Transit API - Poland (PL) & Indonesia (ID)', () => {
  const originalFetch = global.fetch;

  function createMockFeedBuffer(opts: {
    tripId?: string;
    routeId?: string;
    directionId?: number;
    stopId?: string;
    delay?: number;
    vehicleId?: string;
    latitude?: number;
    longitude?: number;
  }) {
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.create({
      header: {
        gtfsRealtimeVersion: '2.0',
        timestamp: 1729900000,
      },
      entity: [
        {
          id: 'tu_1',
          tripUpdate: {
            trip: {
              tripId: opts.tripId || 'TRIP-101',
              routeId: opts.routeId || 'LINE-7',
              directionId: opts.directionId ?? 0,
            },
            stopTimeUpdate: [
              {
                stopId: opts.stopId || 'STOP-100',
                arrival: { delay: opts.delay ?? 180, time: 1729900180 },
                departure: { delay: opts.delay ?? 180, time: 1729900240 },
              },
            ],
          },
        },
        {
          id: 'vp_1',
          vehicle: {
            trip: {
              tripId: opts.tripId || 'TRIP-101',
              routeId: opts.routeId || 'LINE-7',
              directionId: opts.directionId ?? 0,
            },
            vehicle: {
              id: opts.vehicleId || 'BUS-550',
              label: 'Bus 550',
            },
            position: {
              latitude: opts.latitude ?? 52.2297,
              longitude: opts.longitude ?? 21.0122,
              bearing: 90,
              speed: 12.5,
            },
            currentStopSequence: 3,
            stopId: opts.stopId || 'STOP-100',
            currentStatus:
              GtfsRealtimeBindings.transit_realtime.VehiclePosition.VehicleStopStatus
                .IN_TRANSIT_TO,
            timestamp: 1729900000,
          },
        },
      ],
    });

    return GtfsRealtimeBindings.transit_realtime.FeedMessage.encode(feed).finish();
  }

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.MOTIS_GATEWAY_URL;
  });

  describe('resolveFeedUrl utility', () => {
    it('should return the feedUrl directly as configured in regions.json when MOTIS_GATEWAY_URL is unset', () => {
      delete process.env.MOTIS_GATEWAY_URL;
      const url = 'http://localhost:3001/realtime/ID/Jakarta/gtfs-rt/trip-updates.pb';
      expect(resolveFeedUrl(url)).toBe(url);
    });

    it('should rewrite MOTIS Gateway /realtime/ origin when MOTIS_GATEWAY_URL is configured', () => {
      process.env.MOTIS_GATEWAY_URL = 'http://192.168.1.87:3001/';
      const url = 'http://localhost:3001/realtime/ID/Jakarta/gtfs-rt/trip-updates.pb';
      expect(resolveFeedUrl(url)).toBe(
        'http://192.168.1.87:3001/realtime/ID/Jakarta/gtfs-rt/trip-updates.pb',
      );
    });

    it('should leave external HTTPS URLs unchanged even when MOTIS_GATEWAY_URL is set', () => {
      process.env.MOTIS_GATEWAY_URL = 'http://localhost:3001';
      const url = 'https://cdn.zbiorkom.live/gtfs-rt/warsaw.pb';
      expect(resolveFeedUrl(url)).toBe(url);
    });

    it('should replace {agencyKey} placeholder with BODS_API_KEY when configured', () => {
      process.env.BODS_API_KEY = 'test_bods_key';
      const url = 'https://data.bus-data.dft.gov.uk/api/v1/gtfsrtdatafeed/?api_key={agencyKey}&boundingBox=-0.51,51.28,0.33,51.69';
      expect(resolveFeedUrl(url)).toBe(
        'https://data.bus-data.dft.gov.uk/api/v1/gtfsrtdatafeed/?api_key=test_bods_key&boundingBox=-0.51,51.28,0.33,51.69',
      );
      delete process.env.BODS_API_KEY;
    });

    it('should resolve query_param auth dynamically from feedConfig', () => {
      process.env.CUSTOM_FEED_KEY = 'custom_secret_123';
      const url = 'https://example.com/gtfs-rt?boundingBox=1,2,3,4';
      expect(
        resolveFeedUrl(url, {
          apiKeyVar: 'CUSTOM_FEED_KEY',
          authType: 'query_param',
          authParam: 'api_key',
        }),
      ).toBe('https://example.com/gtfs-rt?boundingBox=1,2,3,4&api_key=custom_secret_123');
      delete process.env.CUSTOM_FEED_KEY;
    });
  });

  describe('getFeedHeaders utility', () => {
    it('should inject x-api-key for Indonesia MOTIS Gateway targets on port 3001', () => {
      process.env.MOTIS_GATEWAY_API_KEY = 'your_static_fallback_api_key';
      const url = 'http://localhost:3001/realtime/ID/Jakarta/gtfs-rt/trip-updates.pb';
      const headers = getFeedHeaders(url) as Headers;
      expect(headers.get('x-api-key')).toBe('your_static_fallback_api_key');
    });

    it('should not inject x-api-key for external public GTFS-RT feeds', () => {
      process.env.MOTIS_GATEWAY_API_KEY = 'your_static_fallback_api_key';
      const url = 'https://cdn.zbiorkom.live/gtfs-rt/warsaw.pb';
      const headers = getFeedHeaders(url) as Headers;
      expect(headers.get('x-api-key')).toBeNull();
    });

    it('should inject Authorization Bearer token and User-Agent for Swiss Open Transport Data feeds', () => {
      process.env.OPEN_TRANSPORT_SWISS_TOKEN = 'mock_swiss_token_123';
      const url = 'https://api.opentransportdata.swiss/la/gtfs-rt';
      const headers = getFeedHeaders(url) as Headers;
      expect(headers.get('authorization')).toBe('Bearer mock_swiss_token_123');
      expect(headers.get('user-agent')).toBe('MultiTransit-App/1.0');
    });

    it('should inject custom auth headers and static headers from feedConfig', () => {
      process.env.GOSWIFT_RTA_DUBAI_API_KEY = 'dubai_secret_token';
      const headers = getFeedHeaders('https://api.rta.ae/gtfs-rt', undefined, {
        apiKeyVar: 'GOSWIFT_RTA_DUBAI_API_KEY',
        authType: 'header',
        authHeader: 'Authorization',
        headers: { 'X-Client-Id': 'MultiTransit' },
      }) as Headers;
      expect(headers.get('authorization')).toBe('dubai_secret_token');
      expect(headers.get('x-client-id')).toBe('MultiTransit');
      delete process.env.GOSWIFT_RTA_DUBAI_API_KEY;
    });
  });

  describe('matchesGtfsId utility', () => {
    it('should match both raw GTFS IDs and regional SQLite feed-prefixed IDs', () => {
      expect(matchesGtfsId('G00113', 'idjabodetabekidjakarta_G00113')).toBe(true);
      expect(matchesGtfsId('idjabodetabekidjakarta_G00113', 'G00113')).toBe(true);
      expect(matchesGtfsId('1', 'idjabodetabekidjakarta_1')).toBe(true);
      expect(matchesGtfsId('G00113', 'G00999')).toBe(false);
    });
  });

  describe('Poland (PL) GTFS-RT Endpoints', () => {
    it('GET /api/transit/pl/warszawa/eta - should fetch and decode Warsaw TripUpdates', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'WAW_TRIP_1',
        routeId: '17',
        stopId: 'WAW_STOP_01',
        delay: 240,
      });

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
      } as any);

      const req = new Request('http://localhost/api/transit/pl/warszawa/eta?routeId=17&stopId=WAW_STOP_01');
      const res = await getWarszawaEta(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toContain('s-maxage=32');

      const data = await res.json();
      expect(data.etas).toBeDefined();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('WAW_TRIP_1');
      expect(data.etas[0].routeId).toBe('17');
      expect(data.etas[0].arrival?.delay).toBe(240);
    });

    it('GET /api/transit/pl/warszawa/vehicles - should fetch and decode Warsaw VehiclePositions', async () => {
      const mockBuffer = createMockFeedBuffer({
        vehicleId: 'WAW_TRAM_3100',
        latitude: 52.2297,
        longitude: 21.0122,
      });

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
      } as any);

      const req = new Request('http://localhost/api/transit/pl/warszawa/vehicles?vehicleId=WAW_TRAM_3100');
      const res = await getWarszawaVehicles(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.vehicles).toBeDefined();
      expect(data.vehicles.length).toBe(1);
      expect(data.vehicles[0].id).toBe('WAW_TRAM_3100');
      expect(data.vehicles[0].position.latitude).toBeCloseTo(52.2297, 4);
    });

    it('GET /api/transit/pl/krakow/eta - should support Krakow feed queries', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'KRK_TRIP_50',
        routeId: '50',
      });

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
      } as any);

      const req = new Request('http://localhost/api/transit/pl/krakow/eta');
      const res = await getKrakowEta(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('KRK_TRIP_50');
    });

    it('GET /api/transit/pl/train/eta - should support Poland Trains feed selection with feedId', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'PKP_EIP_1300',
        routeId: 'EIP',
      });

      let requestedUrl = '';
      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrl = url;
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      // Request specific feed PL_Train_KMAL (Koleje Małopolskie)
      const req = new Request('http://localhost/api/transit/pl/train/eta?feedId=PL_Train_KMAL');
      const res = await getTrainEta(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toContain('kolejemalopolskie.com.pl');
    });

    it('GET /api/transit/pl/wroclaw/eta - should return 404 for regions without real-time feeds', async () => {
      const req = new Request('http://localhost/api/transit/pl/wroclaw/eta');
      const res = await getWroclawEta(req);

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toContain('No GTFS-RT Trip Updates feed found for region PL_Wroclaw');
    });
  });

  describe('Indonesia (ID) GTFS-RT Endpoints', () => {
    it('GET /api/transit/id/jabodetabek/eta - should fetch from port 3001 with x-api-key and match prefixed stopId against raw GTFS stopId', async () => {
      process.env.MOTIS_GATEWAY_API_KEY = 'your_static_fallback_api_key';
      const mockBuffer = createMockFeedBuffer({
        tripId: 'JAK.115-R02',
        routeId: '1',
        stopId: 'G00113',
        delay: 150,
      });

      let requestedUrl = '';
      let requestedHeaders: Headers | undefined;
      global.fetch = jest.fn().mockImplementation((url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestedHeaders = new Headers(init?.headers);
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/id/jabodetabek/eta?stopId=idjabodetabekidjakarta_G00113&routeId=idjabodetabekidjakarta_1');
      const res = await getJabodetabekEta(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toBe('http://localhost:3001/realtime/ID/Jakarta/gtfs-rt/trip-updates.pb');
      expect(requestedHeaders?.get('x-api-key')).toBe('your_static_fallback_api_key');

      const data = await res.json();
      expect(data.etas).toBeDefined();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('JAK.115-R02');
      expect(data.etas[0].arrival.delay).toBe(150);
    });

    it('GET /api/transit/id/jabodetabek/vehicles - should fetch and decode Jakarta VehiclePositions with x-api-key', async () => {
      process.env.MOTIS_GATEWAY_API_KEY = 'your_static_fallback_api_key';
      const mockBuffer = createMockFeedBuffer({
        vehicleId: 'TJ-BUS-901',
        routeId: '1',
        latitude: -6.1754,
        longitude: 106.8272,
      });

      let requestedUrl = '';
      let requestedHeaders: Headers | undefined;
      global.fetch = jest.fn().mockImplementation((url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestedHeaders = new Headers(init?.headers);
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/id/jabodetabek/vehicles?routeId=idjabodetabekidjakarta_1');
      const res = await getJabodetabekVehicles(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toBe('http://localhost:3001/realtime/ID/Jakarta/gtfs-rt/vehicle-positions.pb');
      expect(requestedHeaders?.get('x-api-key')).toBe('your_static_fallback_api_key');

      const data = await res.json();
      expect(data.vehicles[0].id).toBe('TJ-BUS-901');
      expect(data.vehicles[0].position.latitude).toBeCloseTo(-6.1754, 4);
      expect(data.vehicles[0].position.longitude).toBeCloseTo(106.8272, 4);
    });

    it('GET /api/transit/id/jakarta/eta & /vehicles - should resolve jakarta alias endpoints', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'TJ_ALIAS_1',
        vehicleId: 'TJ_VEH_1',
      });

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () => mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
      } as any);

      const etaReq = new Request('http://localhost/api/transit/id/jakarta/eta?tripId=TJ_ALIAS_1');
      const etaRes = await getJakartaEta(etaReq);
      expect(etaRes.status).toBe(200);
      const etaData = await etaRes.json();
      expect(etaData.etas[0].tripId).toBe('TJ_ALIAS_1');

      const vehReq = new Request('http://localhost/api/transit/id/jakarta/vehicles?tripId=TJ_ALIAS_1&directionId=0');
      const vehRes = await getJakartaVehicles(vehReq);
      expect(vehRes.status).toBe(200);
      const vehData = await vehRes.json();
      expect(vehData.vehicles[0].id).toBe('TJ_VEH_1');
      expect(vehData.vehicles[0].directionId).toBe(0);

      const wrongDirReq = new Request('http://localhost/api/transit/id/jakarta/vehicles?tripId=TJ_ALIAS_1&directionId=1');
      const wrongDirRes = await getJakartaVehicles(wrongDirReq);
      const wrongDirData = await wrongDirRes.json();
      expect(wrongDirData.vehicles.length).toBe(0);
    });

    it('GET /api/transit/id/bali/eta - should return 404 for regions without feeds', async () => {
      const req = new Request('http://localhost/api/transit/id/bali/eta');
      const res = await getBaliEta(req);

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toContain('No GTFS-RT Trip Updates feed found for region ID_Bali');
    });

    it('should return 500 when upstream GTFS-RT server fails', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Connection refused'));

      const req = new Request('http://localhost/api/transit/id/jabodetabek/eta');
      const res = await getJabodetabekEta(req);

      expect(res.status).toBe(500);
      const data = await res.json();
      expect(data.error).toContain('Connection refused');
    });
  });

  describe('Switzerland (CH) GTFS-RT Endpoints', () => {
    it('GET /api/transit/ch/switzerland/eta - should fetch and decode Swiss TripUpdates with Bearer token', async () => {
      process.env.OPEN_TRANSPORT_SWISS_TOKEN = 'test_token_swiss';
      let requestedUrl = '';
      let requestedHeaders: Headers | undefined;

      const mockBuffer = createMockFeedBuffer({
        tripId: 'CH_SBB_IC1_101',
        routeId: 'SBB_IC1',
        stopId: 'ch:1:sloid:93924:0:2',
        delay: 120,
      });

      global.fetch = jest.fn().mockImplementation((url: string, init?: RequestInit) => {
        requestedUrl = url;
        requestedHeaders = new Headers(init?.headers);
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/ch/switzerland/eta?routeId=SBB_IC1');
      const res = await getSwitzerlandEta(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toBe('https://api.opentransportdata.swiss/la/gtfs-rt');
      expect(requestedHeaders?.get('authorization')).toBe('Bearer test_token_swiss');
      expect(requestedHeaders?.get('user-agent')).toBe('MultiTransit-App/1.0');

      const data = await res.json();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('CH_SBB_IC1_101');
      expect(data.etas[0].routeId).toBe('SBB_IC1');
      expect(data.etas[0].stopId).toBe('ch:1:sloid:93924:0:2');
      expect(data.etas[0].arrival.delay).toBe(120);
    });

    it('GET /api/transit/ch/switzerland/vehicles - should synthesize real-time vehicle positions from TripUpdates', async () => {
      process.env.OPEN_TRANSPORT_SWISS_TOKEN = 'test_token_swiss';
      const now = Math.floor(Date.now() / 1000);

      const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.create({
        header: {
          gtfsRealtimeVersion: '2.0',
          timestamp: now,
        },
        entity: [
          {
            id: 'tu_swiss_live',
            tripUpdate: {
              trip: {
                tripId: 'TRIP_SWISS_IC_1',
                routeId: 'SBB_IC_1',
                directionId: 0,
              },
              stopTimeUpdate: [
                {
                  stopSequence: 1,
                  stopId: '8507000', // Bern
                  departure: { time: now - 120 },
                },
                {
                  stopSequence: 2,
                  stopId: '8503000', // Zurich HB
                  arrival: { time: now + 120 },
                },
              ],
            },
          },
        ],
      });

      const mockBuffer = GtfsRealtimeBindings.transit_realtime.FeedMessage.encode(feed).finish();

      global.fetch = jest.fn().mockImplementation(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any),
      );

      const req = new Request('http://localhost/api/transit/ch/switzerland/vehicles?routeId=SBB_IC_1');
      const res = await getSwitzerlandVehicles(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.vehicles.length).toBe(1);

      const vehicle = data.vehicles[0];
      expect(vehicle.id).toBe('CH_VEH_TRIP_SWISS_IC_1');
      expect(vehicle.tripId).toBe('TRIP_SWISS_IC_1');
      expect(vehicle.routeId).toBe('SBB_IC_1');
      expect(vehicle.currentStatus).toBe('IN_TRANSIT_TO');
      expect(vehicle.stopId).toBe('8503000');
      expect(vehicle.position.latitude).toBeGreaterThan(46.0);
      expect(vehicle.position.latitude).toBeLessThan(48.0);
      expect(vehicle.position.longitude).toBeGreaterThan(5.0);
      expect(vehicle.position.longitude).toBeLessThan(11.0);
      expect(vehicle.position.bearing).toBeGreaterThanOrEqual(0);
      expect(vehicle.position.bearing).toBeLessThanOrEqual(360);
    });
  });

  describe('Great Britain (GB) GTFS-RT Endpoints', () => {
    beforeEach(() => {
      process.env.BODS_API_KEY = 'test_bods_key';
    });

    afterEach(() => {
      delete process.env.BODS_API_KEY;
    });

    it('GET /api/transit/gb/london/eta - should fetch and decode London TripUpdates with BODS API key in URL', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'GB_LONDON_TRIP_10',
        routeId: 'ROUTE_24',
        stopId: '490000077E',
        delay: 240,
      });

      let requestedUrl = '';
      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrl = url;
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/gb/london/eta?routeId=ROUTE_24');
      const res = await getLondonEta(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toContain('api_key=test_bods_key');
      expect(requestedUrl).toContain('boundingBox=');

      const data = await res.json();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('GB_LONDON_TRIP_10');
      expect(data.etas[0].routeId).toBe('ROUTE_24');
      expect(data.etas[0].stopId).toBe('490000077E');
      expect(data.etas[0].arrival.delay).toBe(240);
    });

    it('GET /api/transit/gb/london/vehicles - should fetch and decode London VehiclePositions', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'GB_LONDON_TRIP_10',
        routeId: 'ROUTE_24',
        vehicleId: 'LTZ1001',
        latitude: 51.5074,
        longitude: -0.1278,
      });

      global.fetch = jest.fn().mockImplementation(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any),
      );

      const req = new Request('http://localhost/api/transit/gb/london/vehicles?routeId=ROUTE_24');
      const res = await getLondonVehicles(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.vehicles.length).toBe(1);
      expect(data.vehicles[0].id).toBe('LTZ1001');
      expect(data.vehicles[0].position.latitude).toBeCloseTo(51.5074, 3);
      expect(data.vehicles[0].position.longitude).toBeCloseTo(-0.1278, 3);
    });

    it('GET /api/transit/gb/north-west/eta - should resolve static North West ETAs', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'NW_TRIP_55',
        routeId: 'BEE_V1',
        stopId: '1800MAN01',
        delay: 60,
      });

      let requestedUrl = '';
      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrl = url;
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/gb/north-west/eta?routeId=BEE_V1');
      const res = await getNorthWestEta(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toContain('api_key=test_bods_key');
      expect(requestedUrl).toContain('-3.30,52.95,-1.95,54.30');

      const data = await res.json();
      expect(data.etas.length).toBe(1);
      expect(data.etas[0].tripId).toBe('NW_TRIP_55');
    });

    it('GET /api/transit/gb/west-midlands/vehicles - should resolve static West Midlands vehicle positions', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'WM_TRIP_77',
        routeId: 'NXWM_11A',
        vehicleId: 'E400_6789',
        latitude: 52.4862,
        longitude: -1.8904,
      });

      let requestedUrl = '';
      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrl = url;
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(mockBuffer.byteOffset, mockBuffer.byteOffset + mockBuffer.byteLength),
        } as any);
      });

      const req = new Request('http://localhost/api/transit/gb/west-midlands/vehicles?routeId=NXWM_11A');
      const res = await getWestMidlandsVehicles(req);

      expect(res.status).toBe(200);
      expect(requestedUrl).toContain('api_key=test_bods_key');
      expect(requestedUrl).toContain('-2.25,52.32,-1.45,52.68');

      const data = await res.json();
      expect(data.vehicles.length).toBe(1);
      expect(data.vehicles[0].id).toBe('E400_6789');
    });
  });

  describe('Single-Flight Coalescing, Raw .pb Proxy for MOTIS & Non-Breaking Mobile Compatibility', () => {
    beforeEach(() => {
      clearGtfsRtCache();
      process.env.BODS_API_KEY = 'test_bods_key';
    });

    afterEach(() => {
      clearGtfsRtCache();
      delete process.env.BODS_API_KEY;
    });

    it('should coalesce concurrent mobile (/eta, /vehicles) and MOTIS (/rt.pb) calls into 1 upstream fetch', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'LON_COALESCE_1',
        routeId: 'R_58',
        stopId: 'STOP_58',
        vehicleId: 'BUS_58',
      });

      let upstreamFetchCount = 0;
      global.fetch = jest.fn().mockImplementation(async () => {
        upstreamFetchCount += 1;
        await new Promise((r) => setTimeout(r, 20));
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockBuffer.buffer.slice(
              mockBuffer.byteOffset,
              mockBuffer.byteOffset + mockBuffer.byteLength,
            ),
        } as any;
      });

      // Fire mobile /eta, mobile /vehicles, and MOTIS /rt.pb simultaneously
      const [etaRes, vehRes, pbRes] = await Promise.all([
        getLondonEta(
          new Request('http://localhost/api/transit/gb/london/eta?routeId=R_58'),
        ),
        getLondonVehicles(
          new Request(
            'http://localhost/api/transit/gb/london/vehicles?routeId=R_58',
          ),
        ),
        getRawPb(new Request('http://localhost/api/transit/gb/london/rt.pb'), {
          params: Promise.resolve({ country: 'gb', region: 'london' }),
        }),
      ]);

      // Upstream agency was called strictly ONCE despite 3 concurrent consumers!
      expect(upstreamFetchCount).toBe(1);

      // Mobile /eta JSON response is 100% unchanged
      expect(etaRes.status).toBe(200);
      const etaJson = await etaRes.json();
      expect(etaJson.etas[0].tripId).toBe('LON_COALESCE_1');

      // Mobile /vehicles JSON response is 100% unchanged
      expect(vehRes.status).toBe(200);
      const vehJson = await vehRes.json();
      expect(vehJson.vehicles[0].id).toBe('BUS_58');

      // MOTIS /rt.pb receives valid binary application/x-protobuf
      expect(pbRes.status).toBe(200);
      expect(pbRes.headers.get('content-type')).toBe('application/x-protobuf');
      const pbBytes = new Uint8Array(await pbRes.arrayBuffer());
      const decoded =
        GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(pbBytes);
      expect(decoded.entity[0].tripUpdate?.trip?.tripId).toBe('LON_COALESCE_1');
    });

    it('should also serve raw .pb on existing /eta?format=pb without affecting mobile JSON calls', async () => {
      const mockBuffer = createMockFeedBuffer({
        tripId: 'LON_FMT_PB_1',
        routeId: 'R_10',
      });

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        arrayBuffer: async () =>
          mockBuffer.buffer.slice(
            mockBuffer.byteOffset,
            mockBuffer.byteOffset + mockBuffer.byteLength,
          ),
      } as any);

      // 1. Mobile call (no format param) -> JSON
      const mobileRes = await getLondonEta(
        new Request('http://localhost/api/transit/gb/london/eta?routeId=R_10'),
      );
      expect(mobileRes.headers.get('content-type')).toContain(
        'application/json',
      );
      const mobileData = await mobileRes.json();
      expect(mobileData.etas[0].tripId).toBe('LON_FMT_PB_1');

      // 2. MOTIS call (?format=pb) -> raw Protobuf from cache (0 extra upstream calls!)
      const motisRes = await getLondonEta(
        new Request(
          'http://localhost/api/transit/gb/london/eta?format=pb',
        ),
      );
      expect(motisRes.headers.get('content-type')).toBe(
        'application/x-protobuf',
      );
      expect(motisRes.headers.get('x-gtfs-rt-cache')).toBe('HIT');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Unified Stop Schedule & Real-Time Endpoint (/api/transit/[country]/[region]/stoptimes)', () => {
    it('extractRawGtfsTripId should strip MOTIS date/time/dataset prefix cleanly', () => {
      expect(
        extractRawGtfsTripId(
          '20261106_07:33_gblondon_VJf3deddce91492f548db612ac511d56e39dbf5ddb',
        ),
      ).toBe('VJf3deddce91492f548db612ac511d56e39dbf5ddb');
      expect(extractRawGtfsTripId('idjabodetabekidjakarta_TRIP_99')).toBe(
        'TRIP_99',
      );
    });

    it('should combine MOTIS static stoptimes with Next.js GTFS-RT TripUpdates and classify ON_TIME / DELAYED / EARLY / SCHEDULED', async () => {
      clearGtfsRtCache();
      const mockRtBuffer = createMockFeedBuffer({
        tripId: 'VJ_LIVE_1',
        routeId: '8880480',
        stopId: '490004114X',
        delay: 240, // +4m delayed
      });

      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v5/stoptimes')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              stopTimes: [
                {
                  place: {
                    name: 'Bloomsbury Square',
                    stopId: 'gblondon_490004114X',
                    scheduledArrival: '2026-11-06T07:56:00Z',
                    arrival: '2026-11-06T07:56:00Z',
                  },
                  mode: 'BUS',
                  realTime: false,
                  headsign: 'Lea Bridge Roundabout',
                  routeId: 'gblondon_8880480',
                  directionId: '1',
                  tripId: '20261106_07:33_gblondon_VJ_LIVE_1',
                  routeType: 3,
                  routeShortName: '38',
                },
                {
                  place: {
                    name: 'Bloomsbury Square',
                    stopId: 'gblondon_490004114X',
                    scheduledArrival: '2026-11-06T08:10:00Z',
                    arrival: '2026-11-06T08:10:00Z',
                  },
                  mode: 'BUS',
                  realTime: false,
                  headsign: 'Victoria Station',
                  routeId: 'gblondon_8880480',
                  directionId: '0',
                  tripId: '20261106_07:50_gblondon_VJ_SCHED_2',
                  routeType: 3,
                  routeShortName: '38',
                },
              ],
            }),
          } as any);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          arrayBuffer: async () =>
            mockRtBuffer.buffer.slice(
              mockRtBuffer.byteOffset,
              mockRtBuffer.byteOffset + mockRtBuffer.byteLength,
            ),
        } as any);
      });

      const res = await getStopTimes(
        new Request(
          'http://localhost/api/transit/gb/london/stoptimes?stopId=490004114X',
        ),
        { params: Promise.resolve({ country: 'gb', region: 'london' }) },
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.stopId).toBe('490004114X');
      expect(data.isSupportRT).toBe(true);
      expect(data.departures).toHaveLength(2);

      // First departure is matched with live GTFS-RT (realTime: true, delaySeconds: 240 -> DELAYED)
      const liveDep = data.departures.find(
        (d: any) => d.rawTripId === 'VJ_LIVE_1',
      );
      expect(liveDep).toBeDefined();
      expect(liveDep.realTime).toBe(true);
      expect(liveDep.delaySeconds).toBe(240);
      expect(liveDep.status).toBe('DELAYED');
      expect(liveDep.routeShortName).toBe('38');

      // Second departure is static scheduled only (realTime: false, status: SCHEDULED)
      const schedDep = data.departures.find(
        (d: any) => d.rawTripId === 'VJ_SCHED_2',
      );
      expect(schedDep).toBeDefined();
      expect(schedDep.realTime).toBe(false);
      expect(schedDep.status).toBe('SCHEDULED');
    });

    it('should short-circuit with zero upstream MOTIS/RT fetch calls when isSupportRT is false (e.g. EG_Cairo)', async () => {
      global.fetch = jest.fn();

      const res = await getStopTimes(
        new Request(
          'http://localhost/api/transit/eg/cairo/stoptimes?stopId=859&n=16&routeId=mQ36caejcbeqdwPrBveqE&directionId=1',
        ),
        { params: Promise.resolve({ country: 'eg', region: 'cairo' }) },
      );

      expect(res.status).toBe(200);
      expect(global.fetch).not.toHaveBeenCalled();

      const data = await res.json();
      expect(data.stopId).toBe('859');
      expect(data.regionId).toBe('EG_Cairo');
      expect(data.isSupportRT).toBe(false);
      expect(data.departures).toEqual([]);
    });
  });
});
