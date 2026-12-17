import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  buildPublicRegionCatalog,
  getCachedCatalog,
  matchesIfNoneMatch,
  setCachedCatalog,
} from '../../../lib/regions/publicRegionCatalog';
import {
  getRawRegionsConfig,
  resolvePublishedRegionMeta,
} from '../../../lib/regions/regionConfig';
import { getCatalogMap, getLatestVersion, getRegionConfig } from '../gtfs/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_WARNED_MESSAGES = 128;
const MAX_IDS_QUERY_LENGTH = 2048;
const MAX_IDS_COUNT = 100;
const ISO_COUNTRY_REGEX = /^[A-Z]{2,3}$/;

const warnedMessages = new Set<string>();

function emitWarnOnce(message: string): void {
  if (warnedMessages.has(message)) return;
  if (warnedMessages.size >= MAX_WARNED_MESSAGES) {
    warnedMessages.clear();
  }
  warnedMessages.add(message);
  console.warn('[regions]', message);
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function isPreviewAuthorized(request: NextRequest): boolean {
  const configuredKey = process.env.REGIONS_PREVIEW_KEY?.trim();
  const providedKey = request.headers.get('x-regions-preview-key')?.trim();
  if (!configuredKey || !providedKey) {
    return false;
  }

  return crypto.timingSafeEqual(
    sha256Digest(configuredKey),
    sha256Digest(providedKey),
  );
}

interface ParsedQueryParams {
  country?: string;
  idFilter?: Set<string>;
  error?: string;
}

function parseQueryParams(searchParams: URLSearchParams): ParsedQueryParams {
  const rawCountry = searchParams.get('country')?.trim();
  let country: string | undefined = undefined;
  if (rawCountry && rawCountry.length > 0) {
    const upper = rawCountry.toUpperCase();
    if (!ISO_COUNTRY_REGEX.test(upper)) {
      return {
        error: "Invalid 'country' query parameter; expected 2-3 letter ISO code",
      };
    }
    country = upper;
  }

  const rawIds = searchParams.get('ids');
  let idFilter: Set<string> | undefined = undefined;
  if (rawIds !== null) {
    if (rawIds.length > MAX_IDS_QUERY_LENGTH) {
      return {
        error: `Query parameter 'ids' exceeds maximum length of ${MAX_IDS_QUERY_LENGTH}`,
      };
    }
    const parsed = rawIds
      .split(',')
      .map((id) => id.trim().toLowerCase())
      .filter((id) => id.length > 0);
    if (parsed.length > MAX_IDS_COUNT) {
      return {
        error: `Query parameter 'ids' exceeds maximum count of ${MAX_IDS_COUNT}`,
      };
    }
    if (parsed.length > 0) {
      idFilter = new Set(parsed);
    }
  }

  return { country, idFilter };
}

export async function GET(request: NextRequest) {
  const { country, idFilter, error } = parseQueryParams(
    request.nextUrl.searchParams,
  );
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  const rawConfig = getRawRegionsConfig({ onWarn: emitWarnOnce });

  if (country) {
    const countryExists = (rawConfig.countries ?? []).some(
      (c) => String(c.code ?? '').trim().toUpperCase() === country,
    );
    if (!countryExists) {
      return NextResponse.json(
        { error: `Country '${country}' not found` },
        { status: 404 },
      );
    }
  }

  const includePreview = isPreviewAuthorized(request);
  const motisPublicUrl =
    process.env.MOTIS_PUBLIC_URL?.trim() ||
    process.env.MOTIS_GATEWAY_URL?.trim() ||
    undefined;

  const idsKey = idFilter ? Array.from(idFilter).sort().join(',') : '';
  const memoKey = `${includePreview}|${motisPublicUrl ?? ''}|${country ?? ''}|${idsKey}`;
  const catalogRef = getCatalogMap();

  let catalog = getCachedCatalog(rawConfig, catalogRef, memoKey);
  if (!catalog) {
    const deps = { getRegionConfig, getLatestVersion };
    catalog = buildPublicRegionCatalog(rawConfig, {
      includePreview,
      motisPublicUrl,
      countryFilter: country,
      idFilter,
      hasPublishedDb: (countryCode, regionIdLower) =>
        resolvePublishedRegionMeta(countryCode, regionIdLower, deps)
          .isPublished,
      resolveLatestVersion: (countryCode, regionIdLower) =>
        resolvePublishedRegionMeta(countryCode, regionIdLower, deps)
          .latestVersion,
      onWarn: emitWarnOnce,
    });
    setCachedCatalog(rawConfig, catalogRef, memoKey, catalog);
  }

  const etag = `"${catalog.catalogVersion}"`;
  const headers = {
    ETag: etag,
    'Cache-Control': 'private, no-cache, must-revalidate',
    Vary: 'X-Regions-Preview-Key',
  };

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
    return new NextResponse(null, { status: 304, headers });
  }

  return NextResponse.json(catalog, { headers });
}
