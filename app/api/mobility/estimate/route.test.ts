import { NextRequest } from 'next/server';
import regionsConfig from '../../../../config/regions.json';
import { REGIONAL_MOBILITY_TARIFFS } from './regionalTariffs';
import { GET, MobilityEstimateResponse } from './route';

describe('Mobility Estimate API (/api/mobility/estimate)', () => {
  const createRequest = (params: Record<string, string>) => {
    const searchParams = new URLSearchParams(params);
    return new NextRequest(
      `http://localhost/api/mobility/estimate?${searchParams.toString()}`,
    );
  };

  const allConfiguredRegions = regionsConfig.countries.flatMap((country) =>
    country.regions.map((region) => ({
      countryCode: country.code,
      region,
    })),
  );

  describe('Input validation & error handling', () => {
    it('returns 400 when required parameters are missing', async () => {
      const res = await GET(createRequest({}));
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toMatch(/Missing required parameters/);
    });

    it('returns 400 when legacy country param is passed without region', async () => {
      const res = await GET(
        createRequest({
          country: 'EG',
          pickupLat: '30.0444',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
        }),
      );
      expect(res.status).toBe(400);
    });

    it('returns 400 for non-numeric or out-of-range coordinates', async () => {
      const nanRes = await GET(
        createRequest({
          region: 'EG_Cairo',
          pickupLat: 'abc',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
        }),
      );
      expect(nanRes.status).toBe(400);

      const rangeRes = await GET(
        createRequest({
          region: 'EG_Cairo',
          pickupLat: '95.0',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
        }),
      );
      expect(rangeRes.status).toBe(400);
    });

    it('returns 404 when region does not exist', async () => {
      const res = await GET(
        createRequest({
          region: 'XX_Atlantis',
          pickupLat: '30.0444',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
        }),
      );
      expect(res.status).toBe(404);
      const json = await res.json();
      expect(json.error).toContain('Unsupported region');
    });

    it('returns 400 when currency code is unsupported', async () => {
      const res = await GET(
        createRequest({
          region: 'EG_Cairo',
          pickupLat: '30.0444',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
          currency: 'BTC',
        }),
      );
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain('Unsupported currency');
    });
  });

  describe('Complete 50-region catalog coverage', () => {
    it('maintains 1-to-1 parity between regions.json and REGIONAL_MOBILITY_TARIFFS', () => {
      const configIds = allConfiguredRegions.map((entry) => entry.region.id).sort();
      const tariffIds = Object.keys(REGIONAL_MOBILITY_TARIFFS).sort();
      expect(configIds.length).toBeGreaterThanOrEqual(50);
      expect(tariffIds).toEqual(configIds);
    });

    it.each(
      allConfiguredRegions.map(({ countryCode, region }) => [
        region.id,
        countryCode,
        region.bounds,
        region.supportedRideProviders ?? [],
      ]),
    )(
      'computes valid native-currency estimates for %s (%s)',
      async (regionId, expectedCountry, bounds, supportedProviders) => {
        const midLat = (bounds.latitudeSouth + bounds.latitudeNorth) / 2;
        const midLng = (bounds.longitudeWest + bounds.longitudeEast) / 2;
        const deltaLat = Math.min(0.03, (bounds.latitudeNorth - bounds.latitudeSouth) / 4);
        const deltaLng = Math.min(0.03, (bounds.longitudeEast - bounds.longitudeWest) / 4);

        const res = await GET(
          createRequest({
            region: regionId,
            pickupLat: midLat.toFixed(5),
            pickupLng: midLng.toFixed(5),
            dropoffLat: (midLat + deltaLat).toFixed(5),
            dropoffLng: (midLng + deltaLng).toFixed(5),
          }),
        );

        expect(res.status).toBe(200);
        const body: MobilityEstimateResponse = await res.json();

        const expectedProfile = REGIONAL_MOBILITY_TARIFFS[regionId];
        expect(body.region).toBe(regionId);
        expect(body.country).toBe(expectedCountry);
        expect(body.currency).toBe(expectedProfile.localCurrency);
        expect(body.distanceKm).toBeGreaterThanOrEqual(1.2);
        expect(body.durationMinutes).toBeGreaterThanOrEqual(4);
        expect(body.estimates.length).toBe(supportedProviders.length);
        expect(body.estimates.length).toBeGreaterThan(0);

        for (const item of body.estimates) {
          expect(supportedProviders).toContain(item.provider);
          expect(item.displayName.length).toBeGreaterThan(0);
          expect(item.tier.length).toBeGreaterThan(0);
          expect(item.currency).toBe(expectedProfile.localCurrency);
          expect(item.minFare).toBeGreaterThan(0);
          expect(item.maxFare).toBeGreaterThanOrEqual(item.minFare);
          expect(item.etaMinutes).toBeGreaterThan(0);
          expect(item.deepLinkUrl).toMatch(/^https:\/\//);
        }
      },
    );
  });

  describe('Regional fare differentiation & local market accuracy', () => {
    it('resolves region identifiers case-insensitively', async () => {
      const res = await GET(
        createRequest({
          region: 'eg_cairo',
          pickupLat: '30.0444',
          pickupLng: '31.2357',
          dropoffLat: '30.0626',
          dropoffLng: '31.2497',
        }),
      );
      expect(res.status).toBe(200);
      const body: MobilityEstimateResponse = await res.json();
      expect(body.region).toBe('EG_Cairo');
      expect(body.currency).toBe('EGP');
    });

    it('differentiates intra-country fares (EG_Cairo > EG_Alexandria, GB_London > GB_NorthEast, PL_Warszawa > PL_Ilawa, ID_Bali > ID_Jabodetabek)', async () => {
      // Egypt: ~8km trip in Cairo vs Alexandria
      const cairoRes = await GET(
        createRequest({
          region: 'EG_Cairo',
          pickupLat: '30.0444',
          pickupLng: '31.2357',
          dropoffLat: '30.0944',
          dropoffLng: '31.2857',
        }),
      );
      const alexRes = await GET(
        createRequest({
          region: 'EG_Alexandria',
          pickupLat: '31.2001',
          pickupLng: '29.9187',
          dropoffLat: '31.2501',
          dropoffLng: '29.9687',
        }),
      );
      const cairoBody: MobilityEstimateResponse = await cairoRes.json();
      const alexBody: MobilityEstimateResponse = await alexRes.json();
      const cairoUber = cairoBody.estimates.find((e) => e.provider === 'uber')!;
      const alexUber = alexBody.estimates.find((e) => e.provider === 'uber')!;
      expect(cairoUber.minFare).toBeGreaterThan(alexUber.minFare);

      // UK: London vs North East
      const londonRes = await GET(
        createRequest({
          region: 'GB_London',
          pickupLat: '51.5074',
          pickupLng: '-0.1278',
          dropoffLat: '51.5474',
          dropoffLng: '-0.0778',
        }),
      );
      const neRes = await GET(
        createRequest({
          region: 'GB_NorthEast',
          pickupLat: '54.9783',
          pickupLng: '-1.6178',
          dropoffLat: '55.0183',
          dropoffLng: '-1.5678',
        }),
      );
      const londonBody: MobilityEstimateResponse = await londonRes.json();
      const neBody: MobilityEstimateResponse = await neRes.json();
      expect(
        londonBody.estimates.find((e) => e.provider === 'uber')!.minFare,
      ).toBeGreaterThan(neBody.estimates.find((e) => e.provider === 'uber')!.minFare);

      // Poland: Warsaw vs Iława
      const warsawRes = await GET(
        createRequest({
          region: 'PL_Warszawa',
          pickupLat: '52.2297',
          pickupLng: '21.0122',
          dropoffLat: '52.2697',
          dropoffLng: '21.0622',
        }),
      );
      const ilawaRes = await GET(
        createRequest({
          region: 'PL_Ilawa',
          pickupLat: '53.5960',
          pickupLng: '19.5680',
          dropoffLat: '53.6360',
          dropoffLng: '19.6180',
        }),
      );
      const warsawBody: MobilityEstimateResponse = await warsawRes.json();
      const ilawaBody: MobilityEstimateResponse = await ilawaRes.json();
      expect(warsawBody.estimates.map((e) => e.provider)).toContain('freenow');
      expect(ilawaBody.estimates.map((e) => e.provider)).not.toContain('freenow');
      expect(
        warsawBody.estimates.find((e) => e.provider === 'bolt')!.minFare,
      ).toBeGreaterThan(ilawaBody.estimates.find((e) => e.provider === 'bolt')!.minFare);

      // Indonesia: Bali short trip vs Jabodetabek short trip
      const baliRes = await GET(
        createRequest({
          region: 'ID_Bali',
          pickupLat: '-8.7218',
          pickupLng: '115.1686',
          dropoffLat: '-8.7118',
          dropoffLng: '115.1756',
        }),
      );
      const jktRes = await GET(
        createRequest({
          region: 'ID_Jabodetabek',
          pickupLat: '-6.2088',
          pickupLng: '106.8456',
          dropoffLat: '-6.1988',
          dropoffLng: '106.8526',
        }),
      );
      const baliBody: MobilityEstimateResponse = await baliRes.json();
      const jktBody: MobilityEstimateResponse = await jktRes.json();
      expect(
        baliBody.estimates.find((e) => e.provider === 'gojek')!.minFare,
      ).toBeGreaterThan(jktBody.estimates.find((e) => e.provider === 'gojek')!.minFare);
    });

    it('reflects real local operators in UG_Kampala, OM_Oman, QA_Metro, and TN_Tunis', async () => {
      const kampalaRes = await GET(
        createRequest({
          region: 'UG_Kampala',
          pickupLat: '0.3136',
          pickupLng: '32.5811',
          dropoffLat: '0.3336',
          dropoffLng: '32.6011',
        }),
      );
      const kampalaBody: MobilityEstimateResponse = await kampalaRes.json();
      expect(kampalaBody.currency).toBe('UGX');
      expect(kampalaBody.estimates.map((e) => e.provider)).toEqual([
        'bolt',
        'safeboda',
        'indrive',
      ]);

      const omanRes = await GET(
        createRequest({
          region: 'OM_Oman',
          pickupLat: '23.5880',
          pickupLng: '58.3829',
          dropoffLat: '23.6080',
          dropoffLng: '58.4129',
        }),
      );
      const omanBody: MobilityEstimateResponse = await omanRes.json();
      expect(omanBody.currency).toBe('OMR');
      expect(omanBody.estimates.map((e) => e.provider)).toEqual(['otaxi', 'yango']);
      // OMR fares are small (~1.2 - 2.5 OMR) and retain 0.1 precision
      expect(omanBody.estimates[0].minFare).toBeLessThan(10);

      const qatarRes = await GET(
        createRequest({
          region: 'QA_Metro',
          pickupLat: '25.2854',
          pickupLng: '51.5310',
          dropoffLat: '25.3154',
          dropoffLng: '51.5510',
        }),
      );
      const qatarBody: MobilityEstimateResponse = await qatarRes.json();
      expect(qatarBody.currency).toBe('QAR');
      expect(qatarBody.estimates.map((e) => e.provider)).toEqual(['karwa', 'uber']);

      const tunisRes = await GET(
        createRequest({
          region: 'TN_Tunis',
          pickupLat: '36.8065',
          pickupLng: '10.1815',
          dropoffLat: '36.8365',
          dropoffLng: '10.2015',
        }),
      );
      const tunisBody: MobilityEstimateResponse = await tunisRes.json();
      expect(tunisBody.currency).toBe('TND');
      expect(tunisBody.estimates.map((e) => e.provider)).toEqual(['bolt', 'indrive']);
    });

    it('converts fares accurately when an explicit currency override is requested', async () => {
      const aedRes = await GET(
        createRequest({
          region: 'AE_Dubai',
          pickupLat: '25.2048',
          pickupLng: '55.2708',
          dropoffLat: '25.2532',
          dropoffLng: '55.3657',
        }),
      );
      const usdRes = await GET(
        createRequest({
          region: 'AE_Dubai',
          pickupLat: '25.2048',
          pickupLng: '55.2708',
          dropoffLat: '25.2532',
          dropoffLng: '55.3657',
          currency: 'USD',
        }),
      );
      const aedBody: MobilityEstimateResponse = await aedRes.json();
      const usdBody: MobilityEstimateResponse = await usdRes.json();

      expect(aedBody.currency).toBe('AED');
      expect(usdBody.currency).toBe('USD');

      const careemAed = aedBody.estimates.find((e) => e.provider === 'careem')!;
      const careemUsd = usdBody.estimates.find((e) => e.provider === 'careem')!;
      expect(careemUsd.minFare).toBeGreaterThan(0);
      expect(careemUsd.minFare).toBeLessThan(careemAed.minFare);
    });

    it('returns empty estimates when coordinates lie outside buffered region bounds', async () => {
      const res = await GET(
        createRequest({
          region: 'EG_Cairo',
          pickupLat: '0.0',
          pickupLng: '0.0',
          dropoffLat: '0.5',
          dropoffLng: '0.5',
        }),
      );
      expect(res.status).toBe(200);
      const body: MobilityEstimateResponse = await res.json();
      expect(body.region).toBe('EG_Cairo');
      expect(body.distanceKm).toBe(0);
      expect(body.durationMinutes).toBe(0);
      expect(body.estimates).toEqual([]);
    });
  });
});
