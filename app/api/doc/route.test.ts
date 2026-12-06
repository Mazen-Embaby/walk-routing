import { GET } from './route';
import { getOpenApiSpec } from '@/lib/openapi';

describe('OpenAPI Documentation Route (/api/doc)', () => {
  it('should return a valid OpenAPI 3.0.3 document with status 200', async () => {
    const res = await GET();
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.openapi).toBe('3.0.3');
    expect(data.info).toBeDefined();
    expect(data.info.title).toContain('Multi Transit');
    expect(data.info.version).toBe('1.0.0');
    expect(Array.isArray(data.servers)).toBe(true);
    expect(Array.isArray(data.tags)).toBe(true);
    expect(data.tags.map((t: any) => t.name)).toContain('GTFS-RT United Kingdom');
    expect(data.paths).toBeDefined();
    expect(data.components).toBeDefined();
  });

  it('should define key transit, routing, gtfs, and AI domain paths', () => {
    const spec = getOpenApiSpec();
    const paths = Object.keys(spec.paths);

    // GTFS-RT Real-Time Endpoints
    expect(paths).toContain('/api/transit/ch/switzerland/eta');
    expect(paths).toContain('/api/transit/ch/switzerland/vehicles');
    expect(paths).toContain('/api/transit/cards');
    expect(paths).toContain('/api/transit/gb/london/eta');
    expect(paths).toContain('/api/transit/gb/london/vehicles');
    expect(paths).toContain('/api/transit/gb/west-midlands/eta');
    expect(paths).toContain('/api/transit/gb/west-midlands/vehicles');
    expect(paths).toContain('/api/transit/gb/north-west/eta');
    expect(paths).toContain('/api/transit/gb/north-west/vehicles');
    expect(paths).not.toContain('/api/transit/gb/{region}/eta');
    expect(paths).not.toContain('/api/transit/gb/{region}/vehicles');

    // GTFS Pipeline Endpoints
    expect(paths).toContain('/api/gtfs/manifest');
    expect(paths).toContain('/api/gtfs/download');
    expect(paths).toContain('/api/gtfs/patch');

    // Routing & Mobility
    expect(paths).toContain('/api/walk-route');
    expect(paths).toContain('/api/traffic-route');
    expect(paths).toContain('/api/mobility/estimate');

    // Search, Voice, and User
    expect(paths).toContain('/api/search');
    expect(paths).toContain('/api/stt');
    expect(paths).toContain('/api/tts');
    expect(paths).toContain('/api/contributions');
    expect(paths).toContain('/api/auth/login');
  });

  it('should register component schemas and security schemes', () => {
    const spec = getOpenApiSpec();
    const schemas = spec.components?.schemas || {};
    const security = spec.components?.securitySchemes || {};

    expect(schemas.VehicleUpdate).toBeDefined();
    expect(schemas.EtaResponse).toBeDefined();
    expect(schemas.TransitCard).toBeDefined();
    expect(schemas.GtfsManifest).toBeDefined();
    expect(schemas.WalkRouteResponse).toBeDefined();
    expect(schemas.TrafficRouteRequest).toBeDefined();
    expect(schemas.MobilityEstimateResponse).toBeDefined();

    expect(security.BearerAuth).toBeDefined();
    expect(security.ApiKeyAuth).toBeDefined();
  });
});
