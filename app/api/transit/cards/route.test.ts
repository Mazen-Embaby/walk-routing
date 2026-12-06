import { NextRequest } from 'next/server';
import { GET } from './route';

describe('Transit Cards Catalog API (/api/transit/cards)', () => {
  const createRequest = (params: Record<string, string>) => {
    const searchParams = new URLSearchParams(params);
    const query = searchParams.toString();
    return new NextRequest(
      `http://localhost/api/transit/cards${query ? `?${query}` : ''}`
    );
  };

  it('returns Dubai Nol card variants (Silver, Gold, Blue, Red) for regionId=AE_Dubai', async () => {
    const req = createRequest({ regionId: 'AE_Dubai' });
    const res = await GET(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.regionId).toBe('AE_Dubai');
    expect(json.countryCode).toBe('AE');
    expect(json.paymentConfig.officialAppName).toContain('nol Pay');
    expect(json.transitCards.length).toBeGreaterThanOrEqual(4);

    const codes = json.transitCards.map((c: any) => c.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'ae_dubai_nol_silver',
        'ae_dubai_nol_gold',
        'ae_dubai_nol_blue',
        'ae_dubai_nol_red',
      ])
    );
  });

  it('returns Jakarta electronic money cards (JakLingko, KMT, BCA Flazz, Mandiri e-Money, BNI TapCash) for ID_Jabodetabek', async () => {
    const req = createRequest({ regionId: 'ID_Jabodetabek' });
    const res = await GET(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.regionId).toBe('ID_Jabodetabek');
    expect(json.countryCode).toBe('ID');
    const codes = json.transitCards.map((c: any) => c.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'id_jakarta_jaklingko',
        'id_jakarta_kai_kmt',
        'id_jakarta_bca_flazz',
        'id_jakarta_mandiri_emoney',
        'id_jakarta_bni_tapcash',
      ])
    );
  });

  it('returns all regions and cards when queried by country=QA', async () => {
    const req = createRequest({ country: 'QA' });
    const res = await GET(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.countryCode).toBe('QA');
    expect(json.regions.length).toBeGreaterThanOrEqual(3);
  });

  it('returns London Oyster card and 11 UK regions when queried for GB', async () => {
    const londonReq = createRequest({ regionId: 'GB_London' });
    const londonRes = await GET(londonReq);
    expect(londonRes.status).toBe(200);

    const londonJson = await londonRes.json();
    expect(londonJson.regionId).toBe('GB_London');
    expect(londonJson.countryCode).toBe('GB');
    expect(londonJson.transitCards[0].code).toBe('gb_london_oyster');
    expect(londonJson.transitCards[0].defaultTapFare).toBe(1.75);
    expect(londonJson.transitCards[0].dailyCap).toBe(5.25);

    const countryReq = createRequest({ country: 'GB' });
    const countryRes = await GET(countryReq);
    expect(countryRes.status).toBe(200);

    const countryJson = await countryRes.json();
    expect(countryJson.countryCode).toBe('GB');
    expect(countryJson.regions.length).toBe(11);
  });

  it('returns 404 when regionId does not exist', async () => {
    const req = createRequest({ regionId: 'UNKNOWN_REGION' });
    const res = await GET(req);
    expect(res.status).toBe(404);
  });
});
