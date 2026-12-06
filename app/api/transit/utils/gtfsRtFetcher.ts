import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import { NextResponse } from 'next/server';
import regionsConfig from '@/config/regions.json';

/**
 * Strips the regional SQLite compiler feed prefix (e.g. `idjabodetabekidjakarta_G00113` -> `G00113`)
 * so queries from the mobile client match raw GTFS-RT IDs and vice versa.
 */
function stripFeedPrefix(id: string): string {
  const idx = id.indexOf('_');
  return idx > 0 ? id.slice(idx + 1) : id;
}

export function matchesGtfsId(
  actualId: string | null | undefined,
  filterId: string | null | undefined,
): boolean {
  if (!filterId) return true;
  if (!actualId) return false;
  if (actualId === filterId) return true;
  return stripFeedPrefix(actualId) === stripFeedPrefix(filterId);
}

export interface FeedAuthConfig {
  id?: string;
  apiKeyVar?: string;
  authType?: 'none' | 'query_param' | 'bearer' | 'header' | string;
  authHeader?: string;
  authParam?: string;
  headers?: Record<string, string>;
}

function resolveEnvApiKey(apiKeyVar?: string): string {
  if (!apiKeyVar) return '';
  return (process.env[apiKeyVar] || '').trim();
}

/**
 * Resolves the real-time feed URL using generic feed-level auth configuration from regions.json.
 * If MOTIS_GATEWAY_URL is set in the environment and the feed points to a MOTIS Gateway
 * `/realtime/` endpoint, its origin is rewritten to MOTIS_GATEWAY_URL.
 */
export function resolveFeedUrl(
  feedUrl: string,
  feedConfig?: FeedAuthConfig,
): string {
  let url = feedUrl;
  const configuredKey = resolveEnvApiKey(feedConfig?.apiKeyVar);
  const hasPlaceholder =
    url.includes('{agencyKey}') ||
    url.includes('{apiKey}') ||
    Boolean(
      feedConfig?.apiKeyVar && url.includes(`{${feedConfig.apiKeyVar}}`),
    );

  if (hasPlaceholder) {
    const apiKey =
      configuredKey ||
      process.env.BODS_API_KEY ||
      process.env.AGENCY_KEY ||
      process.env.STATIC_API_KEY ||
      '';
    const encoded = encodeURIComponent(apiKey);
    url = url.replace('{agencyKey}', encoded).replace('{apiKey}', encoded);
    if (feedConfig?.apiKeyVar) {
      url = url.replace(`{${feedConfig.apiKeyVar}}`, encoded);
    }
  } else if (
    feedConfig?.authType === 'query_param' &&
    configuredKey &&
    feedConfig.authParam
  ) {
    const sep = url.includes('?') ? '&' : '?';
    if (!url.includes(`${feedConfig.authParam}=`)) {
      url = `${url}${sep}${feedConfig.authParam}=${encodeURIComponent(configuredKey)}`;
    }
  }

  const gatewayBase = (
    process.env.MOTIS_GATEWAY_URL?.trim() ||
    (url.startsWith('http://motis-gateway:3001') ? 'http://localhost:3001' : '')
  ).replace(/\/$/, '');
  if (gatewayBase && url.includes('/realtime/')) {
    try {
      const parsed = new URL(url);
      return `${gatewayBase}${parsed.pathname}${parsed.search}`;
    } catch {
      return url;
    }
  }
  return url;
}

/**
 * Injects required authentication headers dynamically from `feedConfig` in `regions.json`
 * (`authType: 'bearer' | 'header'`, `apiKeyVar`, `authHeader`, `headers`), with fallbacks for
 * direct URL calls.
 */
export function getFeedHeaders(
  feedUrl: string,
  customHeaders?: HeadersInit,
  feedConfig?: FeedAuthConfig,
): HeadersInit {
  const headers = new Headers(customHeaders);

  if (feedConfig?.headers) {
    for (const [k, v] of Object.entries(feedConfig.headers)) {
      if (v && !headers.has(k.toLowerCase())) {
        headers.set(k, v);
      }
    }
  }

  const configuredKey = resolveEnvApiKey(feedConfig?.apiKeyVar);
  const authType = (feedConfig?.authType || '').toLowerCase();
  if (configuredKey) {
    const headerName = feedConfig?.authHeader || 'Authorization';
    if (authType === 'bearer' && !headers.has(headerName.toLowerCase())) {
      headers.set(headerName, `Bearer ${configuredKey}`);
    } else if (authType === 'header' && !headers.has(headerName.toLowerCase())) {
      headers.set(headerName, configuredKey);
    }
  }

  const apiKey =
    process.env.MOTIS_GATEWAY_API_KEY || process.env.MOTIS_STATIC_API_KEY;
  const gatewayBase = process.env.MOTIS_GATEWAY_URL?.trim().replace(/\/$/, '');

  const isGatewayTarget =
    feedUrl.includes('/realtime/') ||
    Boolean(gatewayBase && feedUrl.startsWith(gatewayBase));

  if (apiKey && isGatewayTarget && !headers.has('x-api-key')) {
    headers.set('x-api-key', apiKey);
  }

  const swissToken = process.env.OPEN_TRANSPORT_SWISS_TOKEN?.trim();
  const isSwissTarget =
    feedUrl.includes('opentransportdata.swiss') ||
    feedUrl.includes('largeapi.opentransportdata.swiss');

  if (swissToken && isSwissTarget) {
    if (!headers.has('authorization')) {
      headers.set('authorization', `Bearer ${swissToken}`);
    }
    if (!headers.has('user-agent')) {
      headers.set('user-agent', 'MultiTransit-App/1.0');
    }
  }

  return headers;
}

export interface GtfsRtCacheEntry {
  rawBuffer: Uint8Array;
  decodedFeed: GtfsRealtimeBindings.transit_realtime.FeedMessage;
  fetchedAt: number;
  fetchRef: typeof global.fetch;
}

const DEFAULT_CACHE_TTL_MS = 25_000;
const STALE_IF_ERROR_MS = 120_000;
const MAX_CACHE_ENTRIES = 64;

const feedCache = new Map<string, GtfsRtCacheEntry>();
const inFlightRequests = new Map<
  string,
  { promise: Promise<GtfsRtCacheEntry>; fetchRef: typeof global.fetch }
>();

/**
 * Clears the in-memory GTFS-RT feed cache and in-flight request table.
 */
export function clearGtfsRtCache(): void {
  feedCache.clear();
  inFlightRequests.clear();
}

/**
 * Fetches and decodes a GTFS-RT feed with Single-Flight request coalescing,
 * in-memory binary + decoded Protobuf caching (bypassing Next.js's 2MB fetch cache limit),
 * and stale-if-error resilience against upstream 429/5xx responses.
 */
export async function fetchGtfsRtFeedCached(
  feedUrl: string,
  headers?: HeadersInit,
  feedConfig?: FeedAuthConfig,
  options?: { maxAgeMs?: number },
): Promise<{
  entry: GtfsRtCacheEntry;
  cacheStatus: 'HIT' | 'MISS' | 'COALESCED' | 'STALE';
}> {
  const resolvedUrl = resolveFeedUrl(feedUrl, feedConfig);
  const requestHeaders = getFeedHeaders(resolvedUrl, headers, feedConfig);
  const ttlMs = options?.maxAgeMs ?? DEFAULT_CACHE_TTL_MS;
  const now = Date.now();

  const existing = feedCache.get(resolvedUrl);
  if (existing && existing.fetchRef !== global.fetch) {
    feedCache.delete(resolvedUrl);
  } else if (existing && now - existing.fetchedAt < ttlMs) {
    return { entry: existing, cacheStatus: 'HIT' };
  }

  const inFlight = inFlightRequests.get(resolvedUrl);
  if (inFlight && inFlight.fetchRef === global.fetch) {
    const entry = await inFlight.promise;
    return { entry, cacheStatus: 'COALESCED' };
  }

  const currentFetchRef = global.fetch;
  const fetchPromise = (async (): Promise<GtfsRtCacheEntry> => {
    try {
      const response = await currentFetchRef(resolvedUrl, {
        next: { revalidate: 30 },
        headers: requestHeaders,
      });

      if (!response.ok) {
        throw new Error(
          `Failed to fetch GTFS-RT from ${resolvedUrl}: ${response.status} ${response.statusText}`,
        );
      }

      const buffer = await response.arrayBuffer();
      const rawBuffer = new Uint8Array(buffer);
      const decodedFeed =
        GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(rawBuffer);

      const newEntry: GtfsRtCacheEntry = {
        rawBuffer,
        decodedFeed,
        fetchedAt: Date.now(),
        fetchRef: currentFetchRef,
      };

      if (feedCache.size >= MAX_CACHE_ENTRIES && !feedCache.has(resolvedUrl)) {
        const oldestKey = feedCache.keys().next().value;
        if (oldestKey) {
          feedCache.delete(oldestKey);
        }
      }
      feedCache.set(resolvedUrl, newEntry);
      return newEntry;
    } catch (err) {
      const stale = feedCache.get(resolvedUrl);
      if (
        stale &&
        stale.fetchRef === currentFetchRef &&
        Date.now() - stale.fetchedAt <= STALE_IF_ERROR_MS
      ) {
        return stale;
      }
      throw err;
    } finally {
      inFlightRequests.delete(resolvedUrl);
    }
  })();

  inFlightRequests.set(resolvedUrl, {
    promise: fetchPromise,
    fetchRef: currentFetchRef,
  });

  const staleBeforeFetch = feedCache.get(resolvedUrl);
  const entry = await fetchPromise;
  const isStaleFallback =
    staleBeforeFetch !== undefined && entry === staleBeforeFetch;

  return {
    entry,
    cacheStatus: isStaleFallback ? 'STALE' : 'MISS',
  };
}

export async function fetchGtfsRtEtas(
  feedUrl: string,
  routeId: string | null,
  stopId: string | null,
  headers?: HeadersInit,
  tripId?: string | null,
  directionId?: number | null,
  feedConfig?: FeedAuthConfig,
) {
  const { entry } = await fetchGtfsRtFeedCached(feedUrl, headers, feedConfig);
  const feed = entry.decodedFeed;

  const etas = [];

  for (const entity of feed.entity || []) {
    if (entity.tripUpdate) {
      const trip = entity.tripUpdate.trip;

      // If routeId is provided, skip if it doesn't match (unless routeId is missing in the feed)
      if (routeId && trip.routeId && !matchesGtfsId(trip.routeId, routeId))
        continue;

      // If tripId is provided, skip if it doesn't match
      if (tripId && !matchesGtfsId(trip.tripId, tripId)) continue;

      // If directionId is provided, skip if it doesn't match
      if (
        directionId !== undefined &&
        directionId !== null &&
        trip.directionId !== directionId
      )
        continue;

      for (const stopTimeUpdate of entity.tripUpdate.stopTimeUpdate || []) {
        // If stopId is provided, skip if it doesn't match
        if (stopId && !matchesGtfsId(stopTimeUpdate.stopId, stopId)) continue;

        // Convert protobuf Long to standard number if needed
        const arrivalTime = stopTimeUpdate.arrival?.time;
        const departureTime = stopTimeUpdate.departure?.time;

        etas.push({
          tripId: trip.tripId,
          routeId: trip.routeId,
          directionId: trip.directionId,
          stopId: stopTimeUpdate.stopId,
          arrival: stopTimeUpdate.arrival
            ? {
              delay: stopTimeUpdate.arrival.delay,
              time:
                typeof arrivalTime === 'object' &&
                  arrivalTime !== null &&
                  'low' in arrivalTime
                  ? arrivalTime.low
                  : arrivalTime,
            }
            : null,
          departure: stopTimeUpdate.departure
            ? {
              delay: stopTimeUpdate.departure.delay,
              time:
                typeof departureTime === 'object' &&
                  departureTime !== null &&
                  'low' in departureTime
                  ? departureTime.low
                  : departureTime,
            }
            : null,
          scheduleRelationship: stopTimeUpdate.scheduleRelationship,
        });
      }
    }
  }

  const headerTimestamp = feed.header.timestamp;
  return {
    timestamp:
      typeof headerTimestamp === 'object' &&
        headerTimestamp !== null &&
        'low' in headerTimestamp
        ? headerTimestamp.low
        : headerTimestamp,
    etas,
  };
}

export async function fetchGtfsRtVehicles(
  feedUrl: string,
  routeId: string | null,
  vehicleId: string | null,
  headers?: HeadersInit,
  tripId?: string | null,
  directionId?: number | null,
  feedConfig?: FeedAuthConfig,
) {
  const { entry } = await fetchGtfsRtFeedCached(feedUrl, headers, feedConfig);
  const feed = entry.decodedFeed;

  const vehicles = [];

  for (const entity of feed.entity || []) {
    if (entity.vehicle) {
      const vehicle = entity.vehicle;

      // Filter by routeId if provided
      if (routeId && !matchesGtfsId(vehicle.trip?.routeId, routeId)) continue;

      // Filter by tripId if provided
      if (tripId && !matchesGtfsId(vehicle.trip?.tripId, tripId)) continue;

      // Filter by directionId if provided
      if (
        directionId !== undefined &&
        directionId !== null &&
        vehicle.trip?.directionId !== directionId
      )
        continue;

      // Filter by vehicleId if provided
      if (vehicleId && !matchesGtfsId(vehicle.vehicle?.id, vehicleId)) continue;

      const timestamp = vehicle.timestamp;

      vehicles.push({
        id: vehicle.vehicle?.id,
        label: vehicle.vehicle?.label,
        licensePlate: vehicle.vehicle?.licensePlate,
        tripId: vehicle.trip?.tripId,
        routeId: vehicle.trip?.routeId,
        directionId: vehicle.trip?.directionId,
        position: vehicle.position
          ? {
            latitude: vehicle.position.latitude,
            longitude: vehicle.position.longitude,
            bearing: vehicle.position.bearing,
            odometer: vehicle.position.odometer,
            speed: vehicle.position.speed,
          }
          : null,
        currentStopSequence: vehicle.currentStopSequence,
        stopId: vehicle.stopId,
        currentStatus: vehicle.currentStatus,
        timestamp:
          typeof timestamp === 'object' &&
            timestamp !== null &&
            'low' in timestamp
            ? timestamp.low
            : timestamp,
      });
    }
  }

  const headerTimestamp = feed.header.timestamp;
  return {
    timestamp:
      typeof headerTimestamp === 'object' &&
        headerTimestamp !== null &&
        'low' in headerTimestamp
        ? headerTimestamp.low
        : headerTimestamp,
    vehicles,
  };
}

/**
 * Higher-order request handler for regional GTFS-RT ETA endpoints.
 */
export async function handleGtfsRtEtas(
  countryCode: string,
  regionId: string,
  request: Request,
): Promise<Response> {
  const { searchParams } = new URL(request.url);
  if (
    searchParams.get('format')?.toLowerCase() === 'pb' ||
    request.headers.get('accept')?.includes('application/x-protobuf')
  ) {
    return handleGtfsRtRawPb(countryCode, regionId, request);
  }
  const routeId = searchParams.get('routeId');
  const stopId = searchParams.get('stopId');
  const tripId = searchParams.get('tripId');
  const directionIdRaw = searchParams.get('directionId');
  const directionId =
    directionIdRaw !== null && directionIdRaw !== '' && !Number.isNaN(Number(directionIdRaw))
      ? Number(directionIdRaw)
      : null;
  const feedId = searchParams.get('feedId');

  const country = (regionsConfig as any).countries?.find(
    (c: any) => c.code?.toUpperCase() === countryCode.toUpperCase(),
  );
  const cleanRegionId = regionId.toLowerCase().replace(/[-_]/g, '');
  const region = country?.regions?.find(
    (r: any) =>
      r.id === regionId ||
      r.id?.toLowerCase() === regionId.toLowerCase() ||
      r.id?.toLowerCase() === `${countryCode}_${regionId}`.toLowerCase() ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === cleanRegionId ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === `${countryCode.toLowerCase()}${cleanRegionId}`,
  );

  const feeds = region?.dataSources?.feeds;
  const feed = feedId
    ? feeds?.find(
      (f: any) =>
        f.id === feedId ||
        f.id?.toLowerCase() === feedId.toLowerCase() ||
        f.gtfsDirName?.toLowerCase() === feedId.toLowerCase(),
    )
    : feeds?.find((f: any) => Boolean(f.gtfsRtTripUpdates)) || feeds?.[0];

  const feedUrl = feed?.gtfsRtTripUpdates;

  if (!feedUrl || feedUrl === '') {
    return NextResponse.json(
      { error: `No GTFS-RT Trip Updates feed found for region ${region?.id || regionId}` },
      { status: 404 },
    );
  }

  try {
    const data = await fetchGtfsRtEtas(
      feedUrl,
      routeId,
      stopId,
      undefined,
      tripId,
      directionId,
      feed,
    );

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=32, stale-while-revalidate=15',
      },
    });
  } catch (error) {
    console.error(`Error fetching ${region?.id || regionId} ETAs:`, error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

/**
 * Higher-order request handler for regional GTFS-RT Vehicle Positions endpoints.
 */
export async function handleGtfsRtVehicles(
  countryCode: string,
  regionId: string,
  request: Request,
): Promise<Response> {
  const { searchParams } = new URL(request.url);
  if (
    searchParams.get('format')?.toLowerCase() === 'pb' ||
    request.headers.get('accept')?.includes('application/x-protobuf')
  ) {
    const url = new URL(request.url);
    if (!url.searchParams.has('type')) {
      url.searchParams.set('type', 'vehicle_positions');
    }
    return handleGtfsRtRawPb(
      countryCode,
      regionId,
      new Request(url.toString(), request),
    );
  }
  const routeId = searchParams.get('routeId');
  const vehicleId = searchParams.get('vehicleId');
  const tripId = searchParams.get('tripId');
  const directionIdRaw = searchParams.get('directionId');
  const directionId =
    directionIdRaw !== null && directionIdRaw !== '' && !Number.isNaN(Number(directionIdRaw))
      ? Number(directionIdRaw)
      : null;
  const feedId = searchParams.get('feedId');

  const country = (regionsConfig as any).countries?.find(
    (c: any) => c.code?.toUpperCase() === countryCode.toUpperCase(),
  );
  const cleanRegionId = regionId.toLowerCase().replace(/[-_]/g, '');
  const region = country?.regions?.find(
    (r: any) =>
      r.id === regionId ||
      r.id?.toLowerCase() === regionId.toLowerCase() ||
      r.id?.toLowerCase() === `${countryCode}_${regionId}`.toLowerCase() ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === cleanRegionId ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === `${countryCode.toLowerCase()}${cleanRegionId}`,
  );

  const feeds = region?.dataSources?.feeds;
  const feed = feedId
    ? feeds?.find(
      (f: any) =>
        f.id === feedId ||
        f.id?.toLowerCase() === feedId.toLowerCase() ||
        f.gtfsDirName?.toLowerCase() === feedId.toLowerCase(),
    )
    : feeds?.find((f: any) => Boolean(f.gtfsRtVehiclePositions)) || feeds?.[0];

  const feedUrl = feed?.gtfsRtVehiclePositions;

  if (!feedUrl || feedUrl === '') {
    return NextResponse.json(
      { error: `No GTFS-RT Vehicle Positions feed found for region ${region?.id || regionId}` },
      { status: 404 },
    );
  }

  try {
    const data = await fetchGtfsRtVehicles(
      feedUrl,
      routeId,
      vehicleId,
      undefined,
      tripId,
      directionId,
      feed,
    );

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=32, stale-while-revalidate=15',
      },
    });
  } catch (error) {
    console.error(`Error fetching ${region?.id || regionId} Vehicles:`, error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

/**
 * Higher-order request handler for raw binary GTFS-RT Protocol Buffer (.pb) feeds.
 * Used by MOTIS v2 routing containers so Next.js acts as a Single-Flight rate-limiting
 * middleman without re-encoding Protobuf payloads.
 */
export async function handleGtfsRtRawPb(
  countryCode: string,
  regionId: string,
  request: Request,
): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const feedId = searchParams.get('feedId');
  const feedType = (searchParams.get('type') || 'trip_updates').toLowerCase();
  const maxAgeSecRaw = searchParams.get('maxAge');
  const maxAgeMs =
    maxAgeSecRaw !== null &&
    maxAgeSecRaw !== '' &&
    !Number.isNaN(Number(maxAgeSecRaw)) &&
    Number(maxAgeSecRaw) > 0
      ? Number(maxAgeSecRaw) * 1000
      : undefined;

  const country = (regionsConfig as any).countries?.find(
    (c: any) => c.code?.toUpperCase() === countryCode.toUpperCase(),
  );
  const cleanRegionId = regionId.toLowerCase().replace(/[-_]/g, '');
  const region = country?.regions?.find(
    (r: any) =>
      r.id === regionId ||
      r.id?.toLowerCase() === regionId.toLowerCase() ||
      r.id?.toLowerCase() === `${countryCode}_${regionId}`.toLowerCase() ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === cleanRegionId ||
      r.id?.toLowerCase().replace(/[-_]/g, '') ===
        `${countryCode.toLowerCase()}${cleanRegionId}`,
  );

  const feeds = region?.dataSources?.feeds;
  const preferVehicles =
    feedType === 'vehicle_positions' || feedType === 'vehicles';
  const feed = feedId
    ? feeds?.find(
        (f: any) =>
          f.id === feedId ||
          f.id?.toLowerCase() === feedId.toLowerCase() ||
          f.gtfsDirName?.toLowerCase() === feedId.toLowerCase(),
      )
    : feeds?.find((f: any) =>
        preferVehicles
          ? Boolean(f.gtfsRtVehiclePositions || f.gtfsRtTripUpdates)
          : Boolean(f.gtfsRtTripUpdates || f.gtfsRtVehiclePositions),
      ) || feeds?.[0];

  const feedUrl = preferVehicles
    ? feed?.gtfsRtVehiclePositions || feed?.gtfsRtTripUpdates
    : feed?.gtfsRtTripUpdates || feed?.gtfsRtVehiclePositions;

  if (!feedUrl || feedUrl === '') {
    return NextResponse.json(
      {
        error: `No GTFS-RT feed found for region ${region?.id || regionId}`,
      },
      { status: 404 },
    );
  }

  try {
    const { entry, cacheStatus } = await fetchGtfsRtFeedCached(
      feedUrl,
      undefined,
      feed,
      { maxAgeMs },
    );
    const ageSec = Math.max(
      0,
      Math.floor((Date.now() - entry.fetchedAt) / 1000),
    );

    return new Response(Buffer.from(entry.rawBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/x-protobuf',
        'Cache-Control': 'public, s-maxage=25, stale-while-revalidate=30',
        'X-GTFS-RT-Cache': cacheStatus,
        'X-GTFS-RT-Age': String(ageSec),
      },
    });
  } catch (error) {
    console.error(`Error fetching ${region?.id || regionId} raw PB:`, error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

const LOCAL_MOTIS_PORTS: Record<string, number> = {
  AE: 9080,
  CH: 9081,
  EG: 9082,
  GB: 9083,
  ID: 9084,
  KE: 9085,
  MA: 9086,
  MY: 9087,
  NG: 9088,
  NL: 9089,
  OM: 9090,
  PL: 9091,
  QA: 9092,
  TN: 9093,
  ZA: 9094,
  ZM: 9095,
};

export interface StopDepartureItem {
  tripId: string;
  rawTripId: string;
  routeId: string;
  rawRouteId: string;
  routeShortName: string;
  routeLongName: string;
  routeColor: string;
  routeTextColor: string;
  routeType: number;
  mode: string;
  headsign: string;
  directionId: number | null;
  stopId: string;
  stopName: string;
  realTime: boolean;
  scheduledTime: number | null;
  estimatedTime: number | null;
  delaySeconds: number;
  status: 'ON_TIME' | 'DELAYED' | 'EARLY' | 'SCHEDULED';
  cancelled: boolean;
}

export function extractRawGtfsTripId(motisTripId: string): string {
  if (!motisTripId) return '';
  const motisMatch = motisTripId.match(/^\d{8}_\d{2}:\d{2}_[^_]+_(.+)$/);
  if (motisMatch && motisMatch[1]) {
    return motisMatch[1];
  }
  return stripFeedPrefix(motisTripId);
}

export function classifyDepartureStatus(
  realTime: boolean,
  delaySeconds: number,
): 'ON_TIME' | 'DELAYED' | 'EARLY' | 'SCHEDULED' {
  if (!realTime) return 'SCHEDULED';
  if (delaySeconds > 120) return 'DELAYED';
  if (delaySeconds < -60) return 'EARLY';
  return 'ON_TIME';
}

function buildMotisStopIdCandidates(
  stopId: string,
  region: any,
  countryCode: string,
): string[] {
  const candidates = new Set<string>();
  const trimmed = stopId.trim();
  if (!trimmed) return [];

  const cleanRegionKey = (region?.id || `${countryCode}_${stopId}`)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  // 1. If stopId already carries the region/feed prefix (e.g. gblondon_490004114X or egcairoegcairometro_M1_1)
  if (trimmed.toLowerCase().startsWith(cleanRegionKey)) {
    candidates.add(trimmed);
  }

  // 2. Strip any existing prefix to form canonical MOTIS dataset prefixes
  const rawId = stripFeedPrefix(trimmed);
  candidates.add(`${cleanRegionKey}_${rawId}`);
  if (rawId !== trimmed) {
    candidates.add(`${cleanRegionKey}_${trimmed}`);
  }

  const feeds: any[] = region?.dataSources?.feeds || [];
  for (const f of feeds) {
    const cleanFeedKey = (f?.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanFeedKey) {
      candidates.add(`${cleanRegionKey}${cleanFeedKey}_${rawId}`);
      if (rawId !== trimmed) {
        candidates.add(`${cleanRegionKey}${cleanFeedKey}_${trimmed}`);
      }
    }
  }

  // Also keep raw stopId as last resort
  candidates.add(trimmed);
  return Array.from(candidates);
}

function buildMotisStoptimesUrls(countryCode: string): string[] {
  const cc = countryCode.toUpperCase();
  const urls: string[] = [];

  const envBase = process.env.MOTIS_BASE_URL?.trim().replace(/\/+$/, '');
  if (envBase) {
    urls.push(`${envBase}/raw-routing/${cc}/api/v5/stoptimes`);
    urls.push(`${envBase}/api/v5/stoptimes`);
  }

  if (process.env.MOTIS_CONTAINER_NETWORK === 'true') {
    urls.push(`http://motis-${cc.toLowerCase()}:8080/api/v5/stoptimes`);
  }

  const localPort = LOCAL_MOTIS_PORTS[cc];
  if (localPort) {
    urls.push(`http://localhost:${localPort}/api/v5/stoptimes`);
  }

  return Array.from(new Set(urls));
}

async function fetchMotisStopTimesForCandidate(
  baseUrls: string[],
  candidateStopId: string,
  n: number,
  timeIso?: string | null,
): Promise<any[]> {
  for (const baseUrl of baseUrls) {
    try {
      const url = new URL(baseUrl);
      url.searchParams.set('stopId', candidateStopId);
      url.searchParams.set('n', String(n));
      if (timeIso) {
        url.searchParams.set('time', timeIso);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await global.fetch(url.toString(), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.stopTimes) && json.stopTimes.length > 0) {
            return json.stopTimes;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Try next URL
    }
  }
  return [];
}

/**
 * Unified Stop Schedule + Real-Time ETA handler.
 * Queries MOTIS `/api/v5/stoptimes` for full static & RT timetable at `stopId`
 * and overlays fresh GTFS-RT `TripUpdates` from Next.js's Single-Flight cache.
 */
export async function handleGtfsStopTimes(
  countryCode: string,
  regionId: string,
  request: Request,
): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const stopId = searchParams.get('stopId');
  if (!stopId || stopId.trim() === '') {
    return NextResponse.json(
      { error: 'Missing required query parameter: stopId' },
      { status: 400 },
    );
  }

  const routeIdFilter = searchParams.get('routeId');
  const directionIdRaw = searchParams.get('directionId');
  const directionIdFilter =
    directionIdRaw !== null &&
    directionIdRaw !== '' &&
    !Number.isNaN(Number(directionIdRaw))
      ? Number(directionIdRaw)
      : null;
  const limitRaw = Number(searchParams.get('n') || searchParams.get('limit') || 24);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 60) : 24;
  const timeParam = searchParams.get('time');

  const country = (regionsConfig as any).countries?.find(
    (c: any) => c.code?.toUpperCase() === countryCode.toUpperCase(),
  );
  const cleanRegionId = regionId.toLowerCase().replace(/[-_]/g, '');
  const region = country?.regions?.find(
    (r: any) =>
      r.id === regionId ||
      r.id?.toLowerCase() === regionId.toLowerCase() ||
      r.id?.toLowerCase() === `${countryCode}_${regionId}`.toLowerCase() ||
      r.id?.toLowerCase().replace(/[-_]/g, '') === cleanRegionId ||
      r.id?.toLowerCase().replace(/[-_]/g, '') ===
        `${countryCode.toLowerCase()}${cleanRegionId}`,
  );

  const feeds: any[] = region?.dataSources?.feeds || [];
  const rtFeed = feeds.find((f: any) => Boolean(f.gtfsRtTripUpdates));
  const isSupportRT = Boolean(region?.isSupportRT || rtFeed?.gtfsRtTripUpdates);

  // Defense-in-depth: Static-only regions (isSupportRT === false) resolve schedules
  // directly from on-device SQLite and should never fan out upstream MOTIS queries here.
  if (region && !isSupportRT) {
    return NextResponse.json(
      {
        stopId: stripFeedPrefix(stopId),
        regionId: region.id,
        isSupportRT: false,
        timestamp: Math.floor(Date.now() / 1000),
        departures: [],
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=3600',
        },
      },
    );
  }

  // 1. Fetch live GTFS-RT ETAs from Next.js Single-Flight cache if available
  let liveRtEtas: any[] = [];
  if (rtFeed?.gtfsRtTripUpdates) {
    try {
      const rtResult = await fetchGtfsRtEtas(
        rtFeed.gtfsRtTripUpdates,
        routeIdFilter,
        stopId,
        undefined,
        null,
        directionIdFilter,
        rtFeed,
      );
      liveRtEtas = rtResult.etas || [];
    } catch {
      // Non-fatal: continue with MOTIS stoptimes
    }
  }

  // 2. Query MOTIS `/api/v5/stoptimes` across candidate stop IDs
  const motisUrls = buildMotisStoptimesUrls(countryCode);
  const candidateStopIds = buildMotisStopIdCandidates(stopId, region, countryCode);
  let rawMotisStopTimes: any[] = [];

  for (const candidateId of candidateStopIds) {
    const found = await fetchMotisStopTimesForCandidate(
      motisUrls,
      candidateId,
      limit,
      timeParam,
    );
    if (found.length > 0) {
      rawMotisStopTimes = found;
      break;
    }
  }

  const departures: StopDepartureItem[] = [];
  const matchedRtTripIds = new Set<string>();

  for (const st of rawMotisStopTimes) {
    const motisRouteId = String(st.routeId || '');
    const rawRouteId = stripFeedPrefix(motisRouteId);
    if (
      routeIdFilter &&
      !matchesGtfsId(motisRouteId, routeIdFilter) &&
      !matchesGtfsId(rawRouteId, routeIdFilter)
    ) {
      continue;
    }

    const parsedDir =
      st.directionId !== undefined &&
      st.directionId !== null &&
      st.directionId !== '' &&
      !Number.isNaN(Number(st.directionId))
        ? Number(st.directionId)
        : null;

    if (
      directionIdFilter !== null &&
      parsedDir !== null &&
      parsedDir !== directionIdFilter
    ) {
      continue;
    }

    const motisTripId = String(st.tripId || '');
    const rawTripId = extractRawGtfsTripId(motisTripId);

    const place = st.place || {};
    const schedIso = place.scheduledArrival || place.scheduledDeparture;
    const estIso = place.arrival || place.departure || schedIso;

    const scheduledSec = schedIso
      ? Math.floor(new Date(schedIso).getTime() / 1000)
      : null;
    let estimatedSec = estIso
      ? Math.floor(new Date(estIso).getTime() / 1000)
      : scheduledSec;
    let isRealTime = Boolean(st.realTime);
    let delaySeconds =
      scheduledSec !== null && estimatedSec !== null
        ? estimatedSec - scheduledSec
        : 0;

    // Overlay fresher GTFS-RT TripUpdate from Next.js cache if present
    const matchingRt = liveRtEtas.find(
      (rt) =>
        matchesGtfsId(rt.tripId, rawTripId) ||
        matchesGtfsId(rt.tripId, motisTripId),
    );
    if (matchingRt) {
      matchedRtTripIds.add(String(matchingRt.tripId));
      isRealTime = true;
      const rtTime = matchingRt.arrival?.time ?? matchingRt.departure?.time;
      const rtDelay = matchingRt.arrival?.delay ?? matchingRt.departure?.delay;
      if (typeof rtTime === 'number' && rtTime > 0) {
        estimatedSec = rtTime;
      } else if (typeof rtDelay === 'number' && scheduledSec !== null) {
        estimatedSec = scheduledSec + rtDelay;
      }
      if (typeof rtDelay === 'number') {
        delaySeconds = rtDelay;
      } else if (scheduledSec !== null && estimatedSec !== null) {
        delaySeconds = estimatedSec - scheduledSec;
      }
    }

    const headsign =
      st.headsign ||
      st.tripTo?.name ||
      st.routeLongName ||
      st.displayName ||
      '';

    departures.push({
      tripId: motisTripId || rawTripId,
      rawTripId,
      routeId: motisRouteId || rawRouteId,
      rawRouteId,
      routeShortName: String(st.routeShortName || st.displayName || ''),
      routeLongName: String(st.routeLongName || ''),
      routeColor: String(st.routeColor || ''),
      routeTextColor: String(st.routeTextColor || ''),
      routeType: typeof st.routeType === 'number' ? st.routeType : 3,
      mode: String(st.mode || 'BUS'),
      headsign: String(headsign),
      directionId: parsedDir,
      stopId: stripFeedPrefix(String(place.stopId || stopId)),
      stopName: String(place.name || ''),
      realTime: isRealTime,
      scheduledTime: scheduledSec,
      estimatedTime: estimatedSec,
      delaySeconds,
      status: classifyDepartureStatus(isRealTime, delaySeconds),
      cancelled: Boolean(st.cancelled || st.tripCancelled),
    });
  }

  // 3. Append any unmatched live GTFS-RT ETAs (e.g. if MOTIS container is down or added trip)
  for (const rt of liveRtEtas) {
    if (rt.tripId && matchedRtTripIds.has(String(rt.tripId))) continue;
    const rtTime = rt.arrival?.time ?? rt.departure?.time ?? null;
    const rtDelay = rt.arrival?.delay ?? rt.departure?.delay ?? 0;
    const scheduledSec =
      typeof rtTime === 'number' && rtTime > 0 ? rtTime - rtDelay : null;

    departures.push({
      tripId: String(rt.tripId || ''),
      rawTripId: stripFeedPrefix(String(rt.tripId || '')),
      routeId: String(rt.routeId || routeIdFilter || ''),
      rawRouteId: stripFeedPrefix(String(rt.routeId || routeIdFilter || '')),
      routeShortName: '',
      routeLongName: '',
      routeColor: '',
      routeTextColor: '',
      routeType: 3,
      mode: 'BUS',
      headsign: '',
      directionId: typeof rt.directionId === 'number' ? rt.directionId : null,
      stopId: stripFeedPrefix(String(rt.stopId || stopId)),
      stopName: '',
      realTime: true,
      scheduledTime: scheduledSec,
      estimatedTime: rtTime,
      delaySeconds: rtDelay,
      status: classifyDepartureStatus(true, rtDelay),
      cancelled: rt.scheduleRelationship === 1 || rt.scheduleRelationship === 'SKIPPED',
    });
  }

  departures.sort((a, b) => {
    const timeA = a.estimatedTime ?? a.scheduledTime ?? Number.MAX_SAFE_INTEGER;
    const timeB = b.estimatedTime ?? b.scheduledTime ?? Number.MAX_SAFE_INTEGER;
    return timeA - timeB;
  });

  return NextResponse.json(
    {
      stopId: stripFeedPrefix(stopId),
      regionId: region?.id || regionId,
      isSupportRT,
      timestamp: Math.floor(Date.now() / 1000),
      departures,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=25, stale-while-revalidate=15',
      },
    },
  );
}
