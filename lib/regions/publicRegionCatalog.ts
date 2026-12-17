import { createHash } from 'node:crypto';

export type RegionAvailability = 'public' | 'preview' | 'hidden';
export type ExposedRegionAvailability = Exclude<RegionAvailability, 'hidden'>;

export const REGION_CATALOG_SCHEMA_VERSION = 1;

export interface RegionBounds {
  longitudeWest: number;
  longitudeEast: number;
  latitudeSouth: number;
  latitudeNorth: number;
}

/**
 * Public, client-safe representation of a transit region served by `/api/regions`
 * and consumed by mobile clients.
 *
 * Backend/pipeline-only fields — `dataSources` (`staticGtfs`, `sourceUrl`,
 * `gtfsRtTripUpdates`, `gtfsRtVehiclePositions`, `osmUrl`, `feeds`, `apiKeyVar`,
 * `authHeader`, `authParam`, `headers`), `supportedRideProviders`, and
 * `gtfsDbPath` — are intentionally excluded.
 */
export interface PublicRegion {
  id: string;
  nameEn: string;
  nameAr: string;
  subtitleEn: string;
  subtitleAr: string;
  countryCode: string;
  version: string;
  estimatedSizeMb: number;
  isDefaultSelected: boolean;
  fetchOnline: boolean;
  isSupportRT: boolean;
  icon: string;
  availability: ExposedRegionAvailability;
  routingBaseUrl: string | null;
  bounds: RegionBounds;
  attribution: unknown[];
  paymentConfig?: unknown;
  transitCards: unknown[];
}

export interface PublicCountry {
  code: string;
  nameEn: string;
  nameAr: string;
  flag: string;
  regions: PublicRegion[];
}

export interface PublicRegionCatalog {
  schemaVersion: number;
  catalogVersion: string;
  countries: PublicCountry[];
}

export interface RawRegionConfig {
  id?: unknown;
  nameEn?: unknown;
  nameAr?: unknown;
  subtitleEn?: unknown;
  subtitleAr?: unknown;
  countryCode?: unknown;
  version?: unknown;
  estimatedSizeMb?: unknown;
  isDefaultSelected?: unknown;
  fetchOnline?: unknown;
  isSupportRT?: unknown;
  icon?: unknown;
  availability?: unknown;
  routingBaseUrl?: unknown;
  bounds?: {
    longitudeWest?: unknown;
    longitudeEast?: unknown;
    latitudeSouth?: unknown;
    latitudeNorth?: unknown;
  };
  attribution?: unknown;
  supportedRideProviders?: unknown;
  paymentConfig?: unknown;
  transitCards?: unknown;
  dataSources?: unknown;
  [key: string]: unknown;
}

export interface RawCountryConfig {
  code?: unknown;
  nameEn?: unknown;
  nameAr?: unknown;
  flag?: unknown;
  regions?: RawRegionConfig[];
}

export interface RawRegionsConfig {
  countries?: RawCountryConfig[];
}

export interface BuildOptions {
  includePreview: boolean;
  motisPublicUrl?: string;
  countryFilter?: string;
  /** Lower-cased region IDs to keep, if provided. */
  idFilter?: Set<string>;
  hasPublishedDb: (countryCode: string, regionIdLower: string) => boolean;
  resolveLatestVersion?: (
    countryCode: string,
    regionIdLower: string,
  ) => string | null | undefined;
  onWarn?: (message: string) => void;
}

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Normalizes a region's `availability` string; unknown or missing values default
 * to `'hidden'` so unfinished regions are never exposed accidentally.
 */
export function normalizeAvailability(value: unknown): RegionAvailability {
  if (typeof value !== 'string') return 'hidden';
  const normalized = value.trim().toLowerCase();
  if (normalized === 'public') return 'public';
  if (normalized === 'preview') return 'preview';
  return 'hidden';
}

/**
 * Resolves the MOTIS routing API v6 base URL for a region, or `null` when
 * online routing is disabled or unconfigured.
 */
export function resolveRoutingBaseUrl(
  region: {
    fetchOnline?: unknown;
    routingBaseUrl?: unknown;
    countryCode?: unknown;
  },
  motisPublicUrl?: string,
): string | null {
  if (region.fetchOnline !== true) {
    return null;
  }

  const countryCode =
    typeof region.countryCode === 'string'
      ? region.countryCode.trim().toUpperCase()
      : '';

  if (typeof region.routingBaseUrl === 'string') {
    const rawOverride = region.routingBaseUrl.trim();
    if (rawOverride.length > 0) {
      const withScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(rawOverride)
        ? rawOverride
        : `https://${rawOverride}`;
      try {
        const parsed = new URL(withScheme);
        const cleanPath = trimTrailingSlashes(parsed.pathname);
        if (!cleanPath && countryCode.length > 0) {
          return `${parsed.origin}/routing/${countryCode}/api/v6`;
        }
        return `${parsed.origin}${cleanPath}`;
      } catch {
        return trimTrailingSlashes(withScheme);
      }
    }
  }

  const trimmedBase = motisPublicUrl?.trim();
  if (trimmedBase && trimmedBase.length > 0 && countryCode.length > 0) {
    return `${trimTrailingSlashes(trimmedBase)}/routing/${countryCode}/api/v6`;
  }

  return null;
}

function toPublicRegion(
  raw: RawRegionConfig,
  fallbackCountryCode: string,
  availability: ExposedRegionAvailability,
  routingBaseUrl: string | null,
  resolvedVersion: string,
): PublicRegion {
  const countryCode = String(
    raw.countryCode ?? fallbackCountryCode,
  ).trim();
  const rawBounds = raw.bounds ?? {};
  const bounds: RegionBounds = {
    longitudeWest: Number(rawBounds.longitudeWest ?? 0),
    longitudeEast: Number(rawBounds.longitudeEast ?? 0),
    latitudeSouth: Number(rawBounds.latitudeSouth ?? 0),
    latitudeNorth: Number(rawBounds.latitudeNorth ?? 0),
  };

  // Explicit allow-list copy (no object spread) so internal/backend fields such
  // as `dataSources`, `staticGtfs`, `sourceUrl`, `gtfsRtTripUpdates`,
  // `gtfsRtVehiclePositions`, `apiKeyVar`, `authHeader`, `authParam`, `headers`,
  // `osmUrl`, `supportedRideProviders`, and `gtfsDbPath` never leak to clients.
  const entry: PublicRegion = {
    id: String(raw.id ?? ''),
    nameEn: String(raw.nameEn ?? ''),
    nameAr: String(raw.nameAr ?? ''),
    subtitleEn: String(raw.subtitleEn ?? ''),
    subtitleAr: String(raw.subtitleAr ?? ''),
    countryCode,
    version: resolvedVersion,
    estimatedSizeMb: Number(raw.estimatedSizeMb ?? 0),
    isDefaultSelected: raw.isDefaultSelected === true,
    fetchOnline: raw.fetchOnline === true,
    isSupportRT: raw.isSupportRT === true,
    icon:
      typeof raw.icon === 'string' && raw.icon.trim().length > 0
        ? raw.icon
        : 'location_city_rounded',
    availability,
    routingBaseUrl,
    bounds,
    attribution: Array.isArray(raw.attribution) ? raw.attribution : [],
    ...(raw.paymentConfig !== undefined ? { paymentConfig: raw.paymentConfig } : {}),
    transitCards: Array.isArray(raw.transitCards) ? raw.transitCards : [],
  };

  return entry;
}

/**
 * Builds the filtered, client-safe region catalog from raw configuration.
 */
export function buildPublicRegionCatalog(
  raw: RawRegionsConfig,
  opts: BuildOptions,
): PublicRegionCatalog {
  const normalizedCountryFilter = opts.countryFilter?.trim().toUpperCase();
  const countries: PublicCountry[] = [];

  for (const rawCountry of raw.countries ?? []) {
    const countryCode = String(rawCountry.code ?? '').trim();
    if (
      normalizedCountryFilter &&
      normalizedCountryFilter.length > 0 &&
      countryCode.toUpperCase() !== normalizedCountryFilter
    ) {
      continue;
    }

    const regions: PublicRegion[] = [];
    for (const rawRegion of rawCountry.regions ?? []) {
      const regionId = String(rawRegion.id ?? '').trim();
      if (!regionId) continue;

      const availability = normalizeAvailability(rawRegion.availability);
      if (availability === 'hidden') continue;
      if (availability === 'preview' && !opts.includePreview) continue;

      const regionIdLower = regionId.toLowerCase();
      if (
        opts.idFilter &&
        opts.idFilter.size > 0 &&
        !opts.idFilter.has(regionIdLower)
      ) {
        continue;
      }

      const regionCountryCode = String(
        rawRegion.countryCode ?? countryCode,
      )
        .trim()
        .toUpperCase();
      if (!opts.hasPublishedDb(regionCountryCode, regionIdLower)) {
        opts.onWarn?.(
          `Dropping region '${regionId}' (${regionCountryCode}): no published DB entry in GTFS_CATALOG`,
        );
        continue;
      }

      const routingBaseUrl = resolveRoutingBaseUrl(
        {
          fetchOnline: rawRegion.fetchOnline,
          routingBaseUrl: rawRegion.routingBaseUrl,
          countryCode: regionCountryCode,
        },
        opts.motisPublicUrl,
      );

      if (rawRegion.fetchOnline === true && routingBaseUrl === null) {
        opts.onWarn?.(
          `Region '${regionId}' has fetchOnline=true but routingBaseUrl resolved to null (missing MOTIS_PUBLIC_URL / override)`,
        );
      }

      const catalogVersionStr = opts
        .resolveLatestVersion?.(regionCountryCode, regionIdLower)
        ?.trim();
      const resolvedVersion =
        catalogVersionStr && catalogVersionStr.length > 0
          ? catalogVersionStr
          : String(rawRegion.version ?? '1.0.0');

      regions.push(
        toPublicRegion(
          rawRegion,
          countryCode,
          availability,
          routingBaseUrl,
          resolvedVersion,
        ),
      );
    }

    if (regions.length > 0) {
      countries.push({
        code: countryCode,
        nameEn: String(rawCountry.nameEn ?? ''),
        nameAr: String(rawCountry.nameAr ?? ''),
        flag: String(rawCountry.flag ?? ''),
        regions,
      });
    }
  }

  const catalogVersion = createHash('sha256')
    .update(JSON.stringify(countries))
    .digest('hex')
    .slice(0, 16);

  return {
    schemaVersion: REGION_CATALOG_SCHEMA_VERSION,
    catalogVersion,
    countries,
  };
}

export const MAX_CATALOG_MEMO_ENTRIES = 64;

let catalogResponseMemo = new WeakMap<
  RawRegionsConfig,
  WeakMap<object, Map<string, PublicRegionCatalog>>
>();

export function getCatalogMemo(
  rawConfig: RawRegionsConfig,
  catalogRef?: object,
): Map<string, PublicRegionCatalog> {
  let byCatalogRef = catalogResponseMemo.get(rawConfig);
  if (!byCatalogRef) {
    byCatalogRef = new WeakMap<object, Map<string, PublicRegionCatalog>>();
    catalogResponseMemo.set(rawConfig, byCatalogRef);
  }
  const resolvedRef = catalogRef ?? rawConfig;
  let memo = byCatalogRef.get(resolvedRef);
  if (!memo) {
    memo = new Map<string, PublicRegionCatalog>();
    byCatalogRef.set(resolvedRef, memo);
  }
  return memo;
}

export function getCachedCatalog(
  rawConfig: RawRegionsConfig,
  catalogRef: object | undefined,
  key: string,
): PublicRegionCatalog | undefined {
  const memo = getCatalogMemo(rawConfig, catalogRef);
  const hit = memo.get(key);
  if (hit !== undefined) {
    // Refresh recency for LRU eviction.
    memo.delete(key);
    memo.set(key, hit);
  }
  return hit;
}

export function setCachedCatalog(
  rawConfig: RawRegionsConfig,
  catalogRef: object | undefined,
  key: string,
  catalog: PublicRegionCatalog,
): void {
  const memo = getCatalogMemo(rawConfig, catalogRef);
  if (memo.has(key)) {
    memo.delete(key);
  } else if (memo.size >= MAX_CATALOG_MEMO_ENTRIES) {
    const oldestKey = memo.keys().next().value;
    if (oldestKey !== undefined) {
      memo.delete(oldestKey);
    }
  }
  memo.set(key, catalog);
}

function stripWeakPrefix(etag: string): string {
  const trimmed = etag.trim();
  return trimmed.startsWith('W/') || trimmed.startsWith('w/')
    ? trimmed.slice(2)
    : trimmed;
}

/**
 * RFC 9110 §13.1.2 weak ETag comparison supporting `*`, comma-separated
 * entity-tags, and `W/` prefixes injected by Vercel Edge compression.
 */
export function matchesIfNoneMatch(
  ifNoneMatchHeader: string | null | undefined,
  currentEtag: string,
): boolean {
  if (!ifNoneMatchHeader) return false;
  const trimmed = ifNoneMatchHeader.trim();
  if (!trimmed) return false;
  if (trimmed === '*') return true;

  const target = stripWeakPrefix(currentEtag);
  return trimmed
    .split(',')
    .some((candidate) => stripWeakPrefix(candidate) === target);
}

export function clearRegionCatalogMemoForTests(): void {
  catalogResponseMemo = new WeakMap<
    RawRegionsConfig,
    WeakMap<object, Map<string, PublicRegionCatalog>>
  >();
}

