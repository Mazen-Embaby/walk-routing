import { NextRequest, NextResponse } from 'next/server';
import regionsConfig from '../../../../config/regions.json';

export interface TransitCardCatalogEntry {
  code: string;
  nameEn: string;
  nameAr: string;
  tier: string;
  issuer: string;
  currency: string;
  cardFee: number;
  defaultTapFare: number;
  dailyCap?: number;
  primaryColorHex: string;
  secondaryColorHex: string;
  nfcProtocol: string;
  benefitsEn: string;
  benefitsAr: string;
  supportsDirectApi?: boolean;
  supportsNfcAutoBalance?: boolean;
}

export interface RegionPaymentConfig {
  supportedMethods: string[];
  officialAppName?: string;
  officialPortalUrl?: string;
  supportsDirectApi?: boolean;
  supportsNfcAutoBalance?: boolean;
  integrationMode?: 'direct_partner_api' | 'physical_nfc_link_only';
}

function normalizePaymentConfig(raw: any): RegionPaymentConfig {
  const base = raw || { supportedMethods: ['nfc_card', 'mobile_qr'] };
  const supportsDirectApi = Boolean(base.supportsDirectApi);
  const supportsNfcAutoBalance = Boolean(base.supportsNfcAutoBalance);
  return {
    ...base,
    supportsDirectApi,
    supportsNfcAutoBalance,
    integrationMode: supportsDirectApi
      ? 'direct_partner_api'
      : 'physical_nfc_link_only',
  };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const regionId = searchParams.get('regionId')?.trim();
  const countryCode = searchParams.get('country')?.trim().toUpperCase();

  const countries = (regionsConfig as any).countries || [];

  // 1. Lookup by specific regionId (case-insensitive)
  if (regionId) {
    for (const country of countries) {
      for (const region of country.regions || []) {
        if (String(region.id).toLowerCase() === regionId.toLowerCase()) {
          return NextResponse.json({
            regionId: region.id,
            regionNameEn: region.nameEn,
            regionNameAr: region.nameAr,
            countryCode: region.countryCode || country.code,
            paymentConfig: normalizePaymentConfig(region.paymentConfig),
            transitCards: region.transitCards || [],
          });
        }
      }
    }

    return NextResponse.json(
      { error: `Region '${regionId}' not found in regions.json` },
      { status: 404 }
    );
  }

  // 2. Lookup all regions for a specific countryCode
  if (countryCode) {
    const matchedCountry = countries.find(
      (c: any) => String(c.code).toUpperCase() === countryCode
    );
    if (!matchedCountry) {
      return NextResponse.json(
        { error: `Country '${countryCode}' not found in regions.json` },
        { status: 404 }
      );
    }

    const regions = (matchedCountry.regions || []).map((region: any) => ({
      regionId: region.id,
      regionNameEn: region.nameEn,
      regionNameAr: region.nameAr,
      countryCode: region.countryCode || matchedCountry.code,
      paymentConfig: normalizePaymentConfig(region.paymentConfig),
      transitCards: region.transitCards || [],
    }));

    return NextResponse.json({
      countryCode: matchedCountry.code,
      regions,
    });
  }

  // 3. Return full catalog across all countries
  const allRegions: any[] = [];
  for (const country of countries) {
    for (const region of country.regions || []) {
      allRegions.push({
        regionId: region.id,
        regionNameEn: region.nameEn,
        regionNameAr: region.nameAr,
        countryCode: region.countryCode || country.code,
        paymentConfig: normalizePaymentConfig(region.paymentConfig),
        transitCards: region.transitCards || [],
      });
    }
  }

  return NextResponse.json({
    regions: allRegions,
  });
}
