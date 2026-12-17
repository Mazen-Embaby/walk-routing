import { NextRequest } from 'next/server';
import realRegionsConfig from '../../../config/regions.json';
import {
  buildPublicRegionCatalog,
  clearRegionCatalogMemoForTests,
  REGION_CATALOG_SCHEMA_VERSION,
  resolveRoutingBaseUrl,
  type RawRegionsConfig,
} from '../../../lib/regions/publicRegionCatalog';
import { GET } from './route';

let getRegionConfigOverride:
  | ((countryCode: string, region: string, version: string | null) => unknown)
  | null = null;

jest.mock('../gtfs/config', () => {
  const actual = jest.requireActual('../gtfs/config');
  return {
    ...actual,
    getRegionConfig: (
      countryCode: string,
      region: string,
      version: string | null,
    ) =>
      getRegionConfigOverride
        ? getRegionConfigOverride(countryCode, region, version)
        : actual.getRegionConfig(countryCode, region, version),
  };
});

function makeRequest(
  query = '',
  headers: Record<string, string> = {},
): NextRequest {
  const suffix = query ? `?${query}` : '';
  return new NextRequest(`http://localhost/api/regions${suffix}`, {
    headers,
  });
}

function buildFixtureRawConfig(): RawRegionsConfig {
  return {
    countries: [
      {
        code: 'EG',
        nameEn: 'Egypt',
        nameAr: 'مصر',
        flag: 'assets/images/flags/eg.svg',
        regions: [
          {
            id: 'EG_Cairo',
            nameEn: 'Greater Cairo',
            nameAr: 'القاهرة الكبرى',
            subtitleEn: 'Metro (~{} MB)',
            subtitleAr: 'مترو (~{} ميجابايت)',
            countryCode: 'EG',
            version: '1.0.0',
            gtfsDbPath: 'assets/db/EG/eg_cairo_gtfs.db',
            estimatedSizeMb: 80,
            isDefaultSelected: true,
            fetchOnline: false,
            availability: 'public',
            supportedRideProviders: ['uber', 'careem'],
            bounds: {
              longitudeWest: 30.9,
              longitudeEast: 31.9,
              latitudeSouth: 29.8,
              latitudeNorth: 30.3,
            },
            dataSources: {
              osmUrl: 'https://secret.example/egypt.osm.pbf',
              feeds: [
                {
                  id: 'EG_Cairo_Metro',
                  sourceUrl: 'https://secret.example/portal',
                  staticGtfs: 'https://secret.example/gtfs.zip',
                  gtfsRtTripUpdates: 'https://secret.example/trip-updates',
                  gtfsRtVehiclePositions: 'https://secret.example/vehicle-positions',
                  apiKeyVar: 'SUPER_SECRET_KEY',
                  authHeader: 'X-Secret',
                  authParam: 'api_key',
                  headers: { Authorization: 'Bearer nope' },
                },
              ],
            },
          },
          {
            id: 'EG_OnlineDefault',
            nameEn: 'Online Default',
            nameAr: 'متصل',
            subtitleEn: 'Sub',
            subtitleAr: 'فرعي',
            countryCode: 'EG',
            version: '1.0.0',
            gtfsDbPath: 'assets/db/EG/eg_online_gtfs.db',
            estimatedSizeMb: 10,
            fetchOnline: true,
            availability: 'preview',
            bounds: {
              longitudeWest: 30,
              longitudeEast: 31,
              latitudeSouth: 29,
              latitudeNorth: 30,
            },
          },
          {
            id: 'EG_Override',
            nameEn: 'Override Region',
            nameAr: 'تجاوز',
            subtitleEn: 'Sub',
            subtitleAr: 'فرعي',
            countryCode: 'EG',
            version: '1.0.0',
            gtfsDbPath: 'assets/db/EG/eg_override_gtfs.db',
            estimatedSizeMb: 10,
            fetchOnline: true,
            availability: 'public',
            routingBaseUrl: 'https://custom.motis.example/eg/api/v6/',
            bounds: {
              longitudeWest: 30,
              longitudeEast: 31,
              latitudeSouth: 29,
              latitudeNorth: 30,
            },
          },
          {
            id: 'EG_Hidden',
            nameEn: 'Hidden',
            nameAr: 'مخفي',
            subtitleEn: 'Sub',
            subtitleAr: 'فرعي',
            countryCode: 'EG',
            version: '1.0.0',
            gtfsDbPath: 'assets/db/EG/eg_hidden_gtfs.db',
            estimatedSizeMb: 5,
            fetchOnline: false,
            bounds: {
              longitudeWest: 30,
              longitudeEast: 31,
              latitudeSouth: 29,
              latitudeNorth: 30,
            },
          },
        ],
      },
      {
        code: 'ZZ',
        nameEn: 'Hidden Country',
        nameAr: 'دولة مخفية',
        flag: 'assets/images/flags/zz.svg',
        regions: [
          {
            id: 'ZZ_Alpha',
            nameEn: 'Alpha',
            nameAr: 'ألفا',
            subtitleEn: 'Sub',
            subtitleAr: 'فرعي',
            countryCode: 'ZZ',
            version: '1.0.0',
            gtfsDbPath: 'assets/db/ZZ/zz_alpha_gtfs.db',
            estimatedSizeMb: 5,
            fetchOnline: false,
          },
        ],
      },
    ],
  };
}

describe('Regions Catalog API (/api/regions & buildPublicRegionCatalog)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    getRegionConfigOverride = null;
    clearRegionCatalogMemoForTests();
  });

  afterEach(() => {
    process.env = originalEnv;
    getRegionConfigOverride = null;
    clearRegionCatalogMemoForTests();
  });

  it('returns only public Egypt regions from real config by default', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.schemaVersion).toBe(REGION_CATALOG_SCHEMA_VERSION);
    expect(typeof body.catalogVersion).toBe('string');
    expect(body.catalogVersion).toHaveLength(16);

    const regionIds = body.countries.flatMap((c: any) =>
      c.regions.map((r: any) => r.id),
    );
    expect(regionIds).toEqual(['EG_Cairo', 'EG_Alexandria', 'EG_Train']);
  });

  it('strips dataSources, ride providers, gtfsDbPath, and feed credentials from output', () => {
    const catalog = buildPublicRegionCatalog(buildFixtureRawConfig(), {
      includePreview: true,
      motisPublicUrl: 'https://api.multitransit.com',
      hasPublishedDb: () => true,
    });

    const serialized = JSON.stringify(catalog);
    for (const forbidden of [
      'dataSources',
      'staticGtfs',
      'sourceUrl',
      'gtfsRtTripUpdates',
      'gtfsRtVehiclePositions',
      'apiKeyVar',
      'authHeader',
      'authParam',
      '"headers"',
      'osmUrl',
      'gtfsDbPath',
      'supportedRideProviders',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('resolves region version from GTFS_CATALOG with raw.version fallback', async () => {
    const catalog = buildPublicRegionCatalog(buildFixtureRawConfig(), {
      includePreview: false,
      hasPublishedDb: () => true,
      resolveLatestVersion: (_cc, regionIdLower) =>
        regionIdLower === 'eg_cairo' ? '1.7.0' : null,
    });
    const byId = Object.fromEntries(
      catalog.countries[0].regions.map((r) => [r.id, r]),
    );
    expect(byId['EG_Cairo'].version).toBe('1.7.0');
    expect(byId['EG_Override'].version).toBe('1.0.0');

    const res = await GET(makeRequest('country=eg'));
    expect(res.status).toBe(200);
    const body = await res.json();
    const egCairo = body.countries[0].regions.find(
      (r: any) => r.id === 'EG_Cairo',
    );
    expect(egCairo.version).not.toBe('1.0.0');
    expect(egCairo.version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('controls preview visibility cleanly with includePreview & X-Regions-Preview-Key', async () => {
    const raw = buildFixtureRawConfig();

    const withoutPreview = buildPublicRegionCatalog(raw, {
      includePreview: false,
      motisPublicUrl: 'https://api.multitransit.com',
      hasPublishedDb: () => true,
    });
    expect(withoutPreview.countries.map((c) => c.code)).toEqual(['EG']);
    expect(withoutPreview.countries[0].regions.map((r) => r.id)).toEqual([
      'EG_Cairo',
      'EG_Override',
    ]);

    const withPreview = buildPublicRegionCatalog(raw, {
      includePreview: true,
      motisPublicUrl: 'https://api.multitransit.com',
      hasPublishedDb: () => true,
    });
    expect(withPreview.countries[0].regions.map((r) => r.id)).toEqual([
      'EG_Cairo',
      'EG_OnlineDefault',
      'EG_Override',
    ]);

    // Wrong key via route handler must not unlock preview or error
    process.env.REGIONS_PREVIEW_KEY = 'secret-preview-123';
    const wrongKeyRes = await GET(
      makeRequest('', { 'x-regions-preview-key': 'wrong-key' }),
    );
    expect(wrongKeyRes.status).toBe(200);
    const wrongKeyBody = await wrongKeyRes.json();
    expect(
      wrongKeyBody.countries.every((c: any) =>
        c.regions.every((r: any) => r.availability === 'public'),
      ),
    ).toBe(true);
  });

  it('resolves routingBaseUrl correctly (fetchOnline, env fallback, override, and unset env)', () => {
    const raw = buildFixtureRawConfig();

    const withEnv = buildPublicRegionCatalog(raw, {
      includePreview: true,
      motisPublicUrl: 'https://api.multitransit.com/',
      hasPublishedDb: () => true,
    });
    const byId = Object.fromEntries(
      withEnv.countries[0].regions.map((r) => [r.id, r]),
    );
    expect(byId['EG_Cairo'].routingBaseUrl).toBeNull();
    expect(byId['EG_OnlineDefault'].routingBaseUrl).toBe(
      'https://api.multitransit.com/routing/EG/api/v6',
    );
    expect(byId['EG_Override'].routingBaseUrl).toBe(
      'https://custom.motis.example/eg/api/v6',
    );

    const warns: string[] = [];
    const withoutEnv = buildPublicRegionCatalog(raw, {
      includePreview: true,
      motisPublicUrl: undefined,
      hasPublishedDb: () => true,
      onWarn: (msg) => warns.push(msg),
    });
    const byIdNoEnv = Object.fromEntries(
      withoutEnv.countries[0].regions.map((r) => [r.id, r]),
    );
    expect(byIdNoEnv['EG_OnlineDefault'].routingBaseUrl).toBeNull();
    expect(byIdNoEnv['EG_Override'].routingBaseUrl).toBe(
      'https://custom.motis.example/eg/api/v6',
    );
    expect(warns.some((w) => w.includes('EG_OnlineDefault'))).toBe(true);
  });

  it('drops regions missing from GTFS_CATALOG and removes empty countries', async () => {
    getRegionConfigOverride = (_cc, regionIdLower) =>
      regionIdLower === 'eg_cairo'
        ? { sizeBytes: 100, sha256: 'abc', cdnUrl: 'https://cdn/test.db' }
        : null;

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.countries).toHaveLength(1);
    expect(body.countries[0].regions.map((r: any) => r.id)).toEqual([
      'EG_Cairo',
    ]);

    // And when a country has zero qualifying regions, it is dropped completely
    const emptyCatalog = buildPublicRegionCatalog(buildFixtureRawConfig(), {
      includePreview: false,
      hasPublishedDb: () => false,
    });
    expect(emptyCatalog.countries).toEqual([]);
  });

  it('supports ETag 304 Not Modified round-trip', async () => {
    const first = await GET(makeRequest());
    expect(first.status).toBe(200);
    const etag = first.headers.get('etag');
    expect(etag).toBeTruthy();

    const second = await GET(makeRequest('', { 'if-none-match': etag! }));
    expect(second.status).toBe(304);
  });

  it('filters by country and ids, and returns 404 for unknown country', async () => {
    const egRes = await GET(makeRequest('country=eg'));
    expect(egRes.status).toBe(200);
    const egBody = await egRes.json();
    expect(egBody.countries.map((c: any) => c.code)).toEqual(['EG']);

    const idsRes = await GET(makeRequest('ids=eg_train'));
    expect(idsRes.status).toBe(200);
    const idsBody = await idsRes.json();
    expect(idsBody.countries[0].regions.map((r: any) => r.id)).toEqual([
      'EG_Train',
    ]);

    const missingRes = await GET(makeRequest('country=ZZ'));
    expect(missingRes.status).toBe(404);
  });

  it('normalizes bare domains for walkjourney.com and configures EG/AE routingBaseUrl in regions.json', () => {
    expect(
      resolveRoutingBaseUrl({
        fetchOnline: true,
        countryCode: 'EG',
        routingBaseUrl: 'eg.walkjourney.com',
      }),
    ).toBe('https://eg.walkjourney.com/routing/EG/api/v6');

    expect(
      resolveRoutingBaseUrl({
        fetchOnline: true,
        countryCode: 'AE',
        routingBaseUrl: 'https://ae.walkjourney.com/',
      }),
    ).toBe('https://ae.walkjourney.com/routing/AE/api/v6');

    expect(
      resolveRoutingBaseUrl({
        fetchOnline: false,
        countryCode: 'EG',
        routingBaseUrl: 'eg.walkjourney.com',
      }),
    ).toBeNull();

    const countries = (realRegionsConfig as RawRegionsConfig).countries ?? [];
    const egCountry = countries.find((c) => c.code === 'EG');
    const aeCountry = countries.find((c) => c.code === 'AE');

    expect(egCountry?.regions?.length).toBeGreaterThan(0);
    expect(
      egCountry?.regions?.every(
        (r) =>
          r.routingBaseUrl === 'https://eg.walkjourney.com/routing/EG/api/v6',
      ),
    ).toBe(true);

    expect(aeCountry?.regions?.length).toBeGreaterThan(0);
    expect(
      aeCountry?.regions?.every(
        (r) =>
          r.routingBaseUrl === 'https://ae.walkjourney.com/routing/AE/api/v6',
      ),
    ).toBe(true);
  });
});
