import { NextRequest, NextResponse } from 'next/server';
import regionsConfig from '../../../../config/regions.json';
import {
  EXCHANGE_RATES_PER_USD,
  PROVIDER_DISPLAY_NAMES,
  REGIONAL_MOBILITY_TARIFFS,
  RideProviderId,
  buildProviderDeepLink,
  convertCurrency,
  roundForCurrency,
} from './regionalTariffs';

export interface RideEstimateItem {
  provider: RideProviderId;
  displayName: string;
  tier: string;
  minFare: number;
  maxFare: number;
  currency: string;
  etaMinutes: number;
  deepLinkUrl: string;
}

export interface MobilityEstimateResponse {
  region: string;
  country: string;
  currency: string;
  distanceKm: number;
  durationMinutes: number;
  estimates: RideEstimateItem[];
}

interface RegionBounds {
  longitudeWest: number;
  longitudeEast: number;
  latitudeSouth: number;
  latitudeNorth: number;
}

interface IndexedRegionConfig {
  id: string;
  countryCode: string;
  bounds: RegionBounds;
  supportedRideProviders: string[];
}

const EARTH_RADIUS_KM = 6371;
/** ~55 km buffer around regional GTFS bounds to cover suburban airports & commuter towns */
const BOUNDS_BUFFER_DEG = 0.5;

const REGION_CONFIG_INDEX: ReadonlyMap<string, IndexedRegionConfig> = (() => {
  const index = new Map<string, IndexedRegionConfig>();
  for (const country of regionsConfig.countries) {
    for (const region of country.regions) {
      index.set(region.id.toLowerCase(), {
        id: region.id,
        countryCode: region.countryCode || country.code,
        bounds: region.bounds,
        supportedRideProviders: region.supportedRideProviders ?? [],
      });
    }
  }
  return index;
})();

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function isWithinBufferedBounds(lat: number, lng: number, bounds: RegionBounds): boolean {
  return (
    lat >= bounds.latitudeSouth - BOUNDS_BUFFER_DEG &&
    lat <= bounds.latitudeNorth + BOUNDS_BUFFER_DEG &&
    lng >= bounds.longitudeWest - BOUNDS_BUFFER_DEG &&
    lng <= bounds.longitudeEast + BOUNDS_BUFFER_DEG
  );
}

function computeDeterministicEta(
  provider: string,
  pickupLat: number,
  pickupLng: number,
  etaWindow: readonly [number, number],
): number {
  const [minEta, maxEta] = etaWindow;
  if (maxEta <= minEta) return minEta;
  const seed = `${provider}:${pickupLat.toFixed(3)},${pickupLng.toFixed(3)}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return minEta + (hash % (maxEta - minEta + 1));
}

function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const regionParam = searchParams.get('region')?.trim();
  const pickupLatParam = searchParams.get('pickupLat')?.trim();
  const pickupLngParam = searchParams.get('pickupLng')?.trim();
  const dropoffLatParam = searchParams.get('dropoffLat')?.trim();
  const dropoffLngParam = searchParams.get('dropoffLng')?.trim();

  if (
    !regionParam ||
    !pickupLatParam ||
    !pickupLngParam ||
    !dropoffLatParam ||
    !dropoffLngParam
  ) {
    return NextResponse.json(
      {
        error:
          'Missing required parameters (region, pickupLat, pickupLng, dropoffLat, dropoffLng)',
      },
      { status: 400 },
    );
  }

  const pickupLat = Number(pickupLatParam);
  const pickupLng = Number(pickupLngParam);
  const dropoffLat = Number(dropoffLatParam);
  const dropoffLng = Number(dropoffLngParam);

  if (
    !isValidCoordinate(pickupLat, pickupLng) ||
    !isValidCoordinate(dropoffLat, dropoffLng)
  ) {
    return NextResponse.json(
      { error: 'Invalid coordinate values for pickup or dropoff' },
      { status: 400 },
    );
  }

  const regionConfig = REGION_CONFIG_INDEX.get(regionParam.toLowerCase());
  const profile = regionConfig ? REGIONAL_MOBILITY_TARIFFS[regionConfig.id] : undefined;

  if (!regionConfig || !profile) {
    return NextResponse.json(
      { error: `Unsupported region: ${regionParam}` },
      { status: 404 },
    );
  }

  const requestedCurrency = (
    searchParams.get('currency')?.trim() || profile.localCurrency
  ).toUpperCase();

  if (!(requestedCurrency in EXCHANGE_RATES_PER_USD)) {
    return NextResponse.json(
      { error: `Unsupported currency: ${requestedCurrency}` },
      { status: 400 },
    );
  }

  if (
    !isWithinBufferedBounds(pickupLat, pickupLng, regionConfig.bounds) ||
    !isWithinBufferedBounds(dropoffLat, dropoffLng, regionConfig.bounds)
  ) {
    const emptyBody: MobilityEstimateResponse = {
      region: profile.regionId,
      country: profile.countryCode,
      currency: requestedCurrency,
      distanceKm: 0,
      durationMinutes: 0,
      estimates: [],
    };
    return NextResponse.json(emptyBody);
  }

  const straightLineKm = haversineDistanceKm(pickupLat, pickupLng, dropoffLat, dropoffLng);
  const roadDistanceKm = Math.max(1.2, straightLineKm * profile.roadCircuityFactor);
  const distanceKm = Number(roadDistanceKm.toFixed(1));
  const durationMinutes = Math.max(
    4,
    Math.round((roadDistanceKm / profile.avgUrbanSpeedKmh) * 60),
  );

  const estimates: RideEstimateItem[] = [];

  for (const rawProvider of regionConfig.supportedRideProviders) {
    const providerId = rawProvider.toLowerCase() as RideProviderId;
    const tariff = profile.providers[providerId];
    if (!tariff) continue;

    const rawLocalFare =
      tariff.baseFare +
      tariff.bookingFee +
      roadDistanceKm * tariff.perKm +
      durationMinutes * tariff.perMin;

    const minLocalFare = Math.max(tariff.minFare, rawLocalFare * tariff.spreadLow);
    const maxLocalFare = Math.max(
      minLocalFare,
      Math.max(tariff.minFare, rawLocalFare) * tariff.spreadHigh,
    );

    const convertedMin = convertCurrency(
      minLocalFare,
      profile.localCurrency,
      requestedCurrency,
    );
    const convertedMax = convertCurrency(
      maxLocalFare,
      profile.localCurrency,
      requestedCurrency,
    );

    const minFare = roundForCurrency(convertedMin, requestedCurrency);
    const maxFare = Math.max(minFare, roundForCurrency(convertedMax, requestedCurrency));

    estimates.push({
      provider: providerId,
      displayName: PROVIDER_DISPLAY_NAMES[providerId],
      tier: tariff.tier,
      minFare,
      maxFare,
      currency: requestedCurrency,
      etaMinutes: computeDeterministicEta(
        providerId,
        pickupLat,
        pickupLng,
        tariff.etaWindow,
      ),
      deepLinkUrl: buildProviderDeepLink(
        providerId,
        pickupLat,
        pickupLng,
        dropoffLat,
        dropoffLng,
      ),
    });
  }

  const responseBody: MobilityEstimateResponse = {
    region: profile.regionId,
    country: profile.countryCode,
    currency: requestedCurrency,
    distanceKm,
    durationMinutes,
    estimates,
  };

  return NextResponse.json(responseBody);
}
