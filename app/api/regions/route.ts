import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import regionsConfig from '../../../config/regions.json';
import {
  buildPublicRegionCatalog,
  getCatalogMemo,
  type RawRegionsConfig,
} from '../../../lib/regions/publicRegionCatalog';
import { getCatalogMap, getLatestVersion, getRegionConfig } from '../gtfs/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const warnedMessages = new Set<string>();

function emitWarnOnce(message: string): void {
  if (warnedMessages.has(message)) return;
  warnedMessages.add(message);
  console.warn('[regions]', message);
}

function isPreviewAuthorized(request: NextRequest): boolean {
  const configuredKey = process.env.REGIONS_PREVIEW_KEY?.trim();
  const providedKey = request.headers.get('x-regions-preview-key')?.trim();
  if (!configuredKey || !providedKey) {
    return false;
  }

  const configuredBuf = Buffer.from(configuredKey);
  const providedBuf = Buffer.from(providedKey);
  if (configuredBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(configuredBuf, providedBuf);
}

function parseIdFilter(rawIds: string | null): Set<string> | undefined {
  if (!rawIds) return undefined;
  const parsed = rawIds
    .split(',')
    .map((id) => id.trim().toLowerCase())
    .filter((id) => id.length > 0);
  return parsed.length > 0 ? new Set(parsed) : undefined;
}

function hasPublishedDb(countryCode: string, regionIdLower: string): boolean {
  return getRegionConfig(countryCode, regionIdLower, null) !== null;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const country = searchParams.get('country')?.trim().toUpperCase();
  const idFilter = parseIdFilter(searchParams.get('ids'));
  const rawConfig = regionsConfig as RawRegionsConfig;

  if (country && country.length > 0) {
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

  const memo = getCatalogMemo(rawConfig, getCatalogMap());
  let catalog = memo.get(memoKey);
  if (!catalog) {
    catalog = buildPublicRegionCatalog(rawConfig, {
      includePreview,
      motisPublicUrl,
      countryFilter: country || undefined,
      idFilter,
      hasPublishedDb,
      resolveLatestVersion: getLatestVersion,
      onWarn: emitWarnOnce,
    });
    memo.set(memoKey, catalog);
  }

  const etag = `"${catalog.catalogVersion}"`;
  const headers = {
    ETag: etag,
    'Cache-Control': 'private, no-cache',
    Vary: 'X-Regions-Preview-Key',
  };

  const ifNoneMatch = request.headers.get('if-none-match')?.trim();
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new NextResponse(null, { status: 304, headers });
  }

  return NextResponse.json(catalog, { headers });
}

