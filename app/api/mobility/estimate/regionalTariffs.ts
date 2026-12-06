export type RideProviderId =
  | 'uber'
  | 'careem'
  | 'bolt'
  | 'yango'
  | 'grab'
  | 'gojek'
  | 'freenow'
  | 'indrive'
  | 'didi'
  | 'karwa'
  | 'otaxi'
  | 'safeboda';

export interface ProviderTariff {
  /** Product tier shown to riders (e.g., "UberX", "Hala Taxi", "GoCar", "Karwa Taxi") */
  tier: string;
  /** Flag-down / base pickup fee in the region's local currency */
  baseFare: number;
  /** Distance rate per road kilometer in local currency */
  perKm: number;
  /** Duration rate per travel minute in local currency */
  perMin: number;
  /** Platform / dispatch booking fee in local currency */
  bookingFee: number;
  /** Regulated or platform minimum fare floor in local currency */
  minFare: number;
  /** Lower-bound multiplier (e.g., Saver / off-peak variance) */
  spreadLow: number;
  /** Upper-bound multiplier reflecting peak traffic / demand surge */
  spreadHigh: number;
  /** Typical pickup ETA window [minMinutes, maxMinutes] in this region */
  etaWindow: readonly [number, number];
}

export interface RegionMobilityProfile {
  regionId: string;
  countryCode: string;
  localCurrency: string;
  /** Multiplier converting straight-line Haversine distance to urban road distance */
  roadCircuityFactor: number;
  /** Typical urban traffic speed (km/h) used to estimate trip duration */
  avgUrbanSpeedKmh: number;
  providers: Partial<Record<RideProviderId, ProviderTariff>>;
}

/**
 * 2025/2026 reference FX units per 1.00 USD across all supported transit & rider currencies.
 */
export const EXCHANGE_RATES_PER_USD: Record<string, number> = {
  USD: 1.0,
  EGP: 50.5,
  AED: 3.6725,
  QAR: 3.64,
  OMR: 0.385,
  SAR: 3.75,
  GBP: 0.78,
  EUR: 0.92,
  CHF: 0.88,
  PLN: 3.98,
  IDR: 16200.0,
  MYR: 4.42,
  MAD: 9.95,
  TND: 3.12,
  NGN: 1580.0,
  KES: 129.0,
  UGX: 3680.0,
  ZAR: 18.2,
  ZMW: 27.8,
};

const CURRENCY_ROUNDING_STEP: Record<string, number> = {
  OMR: 0.1,
  TND: 0.5,
  IDR: 500,
  UGX: 500,
  NGN: 100,
  KES: 10,
};

export function roundForCurrency(amount: number, currency: string): number {
  if (amount <= 0) return 0;
  let step = CURRENCY_ROUNDING_STEP[currency] ?? 1;
  // Preserve 0.1 precision when converting low-cost regional fares into high-value currencies (e.g. USD/GBP/EUR/CHF)
  if (step === 1 && amount < 5) {
    step = 0.1;
  }
  const rounded = Math.max(step, Math.round(amount / step) * step);
  if (step < 1) {
    const decimals = step === 0.1 ? 1 : 2;
    return Number(rounded.toFixed(decimals));
  }
  return Math.round(rounded);
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): number {
  if (fromCurrency === toCurrency) return amount;
  const fromRate = EXCHANGE_RATES_PER_USD[fromCurrency];
  const toRate = EXCHANGE_RATES_PER_USD[toCurrency];
  if (!fromRate || !toRate) {
    throw new Error(`Unsupported currency conversion: ${fromCurrency} -> ${toCurrency}`);
  }
  return (amount / fromRate) * toRate;
}

export const PROVIDER_DISPLAY_NAMES: Record<RideProviderId, string> = {
  uber: 'Uber',
  careem: 'Careem',
  bolt: 'Bolt',
  yango: 'Yango',
  grab: 'Grab',
  gojek: 'Gojek',
  freenow: 'FreeNow',
  indrive: 'inDrive',
  didi: 'DiDi',
  karwa: 'Karwa',
  otaxi: 'OTaxi',
  safeboda: 'SafeBoda',
};

export function buildProviderDeepLink(
  provider: RideProviderId,
  pickupLat: number,
  pickupLng: number,
  dropoffLat: number,
  dropoffLng: number,
): string {
  switch (provider) {
    case 'uber': {
      const params = new URLSearchParams({
        action: 'setPickup',
        'pickup[latitude]': String(pickupLat),
        'pickup[longitude]': String(pickupLng),
        'dropoff[latitude]': String(dropoffLat),
        'dropoff[longitude]': String(dropoffLng),
      });
      return `https://m.uber.com/ul/?${params.toString()}`;
    }
    case 'careem':
      return `https://app.careem.com/ride?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'yango':
      return `https://yango.go.link/route?start-lat=${pickupLat}&start-lon=${pickupLng}&end-lat=${dropoffLat}&end-lon=${dropoffLng}`;
    case 'bolt':
      return `https://bolt.eu/en/rides/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'grab':
      return `https://r.grab.com/g/6-20210716_100000_0?pickupLat=${pickupLat}&pickupLng=${pickupLng}&dropoffLat=${dropoffLat}&dropoffLng=${dropoffLng}`;
    case 'gojek':
      return `https://gojek.link/gocar?pickup=${pickupLat},${pickupLng}&destination=${dropoffLat},${dropoffLng}`;
    case 'freenow':
      return `https://free-now.com/ride/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'indrive':
      return `https://indrive.com/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'didi':
      return `https://web.didiglobal.com/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'karwa':
      return `https://www.mowasalat.com/karwa-taxi?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'otaxi':
      return `https://otaxi.om/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
    case 'safeboda':
      return `https://safeboda.com/?pickup_lat=${pickupLat}&pickup_lng=${pickupLng}&dropoff_lat=${dropoffLat}&dropoff_lng=${dropoffLng}`;
  }
}

// ---------------------------------------------------------------------------
// Reusable Regional Tariff Builders for Multi-Region Countries (PL & GB)
// ---------------------------------------------------------------------------

function buildPolishMetroProviders(scale: number): Partial<Record<RideProviderId, ProviderTariff>> {
  return {
    uber: {
      tier: 'UberX',
      baseFare: Number((7.0 * scale).toFixed(2)),
      perKm: Number((2.15 * scale).toFixed(2)),
      perMin: Number((0.36 * scale).toFixed(2)),
      bookingFee: 1.5,
      minFare: Math.round(15 * scale),
      spreadLow: 0.95,
      spreadHigh: 1.28,
      etaWindow: [3, 6],
    },
    bolt: {
      tier: 'Bolt',
      baseFare: Number((6.5 * scale).toFixed(2)),
      perKm: Number((2.0 * scale).toFixed(2)),
      perMin: Number((0.33 * scale).toFixed(2)),
      bookingFee: 1.2,
      minFare: Math.round(14 * scale),
      spreadLow: 0.93,
      spreadHigh: 1.25,
      etaWindow: [2, 5],
    },
    freenow: {
      tier: 'FreeNow Lite',
      baseFare: Number((7.2 * scale).toFixed(2)),
      perKm: Number((2.2 * scale).toFixed(2)),
      perMin: Number((0.35 * scale).toFixed(2)),
      bookingFee: 1.5,
      minFare: Math.round(15 * scale),
      spreadLow: 0.96,
      spreadHigh: 1.26,
      etaWindow: [3, 7],
    },
  };
}

function buildPolishRegionalProviders(scale: number): Partial<Record<RideProviderId, ProviderTariff>> {
  return {
    bolt: {
      tier: 'Bolt',
      baseFare: Number((5.8 * scale).toFixed(2)),
      perKm: Number((1.78 * scale).toFixed(2)),
      perMin: Number((0.28 * scale).toFixed(2)),
      bookingFee: 1.0,
      minFare: Math.round(12 * scale),
      spreadLow: 0.94,
      spreadHigh: 1.22,
      etaWindow: [4, 8],
    },
    uber: {
      tier: 'UberX',
      baseFare: Number((6.2 * scale).toFixed(2)),
      perKm: Number((1.88 * scale).toFixed(2)),
      perMin: Number((0.30 * scale).toFixed(2)),
      bookingFee: 1.2,
      minFare: Math.round(13 * scale),
      spreadLow: 0.95,
      spreadHigh: 1.25,
      etaWindow: [4, 9],
    },
  };
}

function buildUkRegionalProviders(
  scale: number,
  includeFreeNow: boolean,
): Partial<Record<RideProviderId, ProviderTariff>> {
  const providers: Partial<Record<RideProviderId, ProviderTariff>> = {
    uber: {
      tier: 'UberX',
      baseFare: Number((2.6 * scale).toFixed(2)),
      perKm: Number((1.12 * scale).toFixed(2)),
      perMin: Number((0.19 * scale).toFixed(2)),
      bookingFee: Number((0.8 * scale).toFixed(2)),
      minFare: Number((5.8 * scale).toFixed(1)),
      spreadLow: 0.95,
      spreadHigh: 1.28,
      etaWindow: [3, 7],
    },
    bolt: {
      tier: 'Bolt',
      baseFare: Number((2.4 * scale).toFixed(2)),
      perKm: Number((1.04 * scale).toFixed(2)),
      perMin: Number((0.17 * scale).toFixed(2)),
      bookingFee: Number((0.7 * scale).toFixed(2)),
      minFare: Number((5.4 * scale).toFixed(1)),
      spreadLow: 0.93,
      spreadHigh: 1.25,
      etaWindow: [3, 8],
    },
  };

  if (includeFreeNow) {
    providers.freenow = {
      tier: 'FreeNow PHV',
      baseFare: Number((2.55 * scale).toFixed(2)),
      perKm: Number((1.1 * scale).toFixed(2)),
      perMin: Number((0.18 * scale).toFixed(2)),
      bookingFee: Number((0.75 * scale).toFixed(2)),
      minFare: Number((5.6 * scale).toFixed(1)),
      spreadLow: 0.95,
      spreadHigh: 1.26,
      etaWindow: [4, 8],
    };
  }

  return providers;
}

/**
 * Exhaustive 50-region mobility tariff catalog matching every region in `config/regions.json`.
 */
export const REGIONAL_MOBILITY_TARIFFS: Record<string, RegionMobilityProfile> = {
  // =========================================================================
  // EGYPT (EG) — Post-2025 Fuel Adjustment Tariffs (EGP)
  // =========================================================================
  EG_Cairo: {
    regionId: 'EG_Cairo',
    countryCode: 'EG',
    localCurrency: 'EGP',
    roadCircuityFactor: 1.34,
    avgUrbanSpeedKmh: 21,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 16.0,
        perKm: 7.8,
        perMin: 1.15,
        bookingFee: 4.0,
        minFare: 48,
        spreadLow: 0.96,
        spreadHigh: 1.28,
        etaWindow: [3, 6],
      },
      careem: {
        tier: 'Careem GO',
        baseFare: 15.0,
        perKm: 7.3,
        perMin: 1.05,
        bookingFee: 3.5,
        minFare: 45,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [3, 7],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 12.0,
        perKm: 6.2,
        perMin: 0.8,
        bookingFee: 0.0,
        minFare: 38,
        spreadLow: 0.9,
        spreadHigh: 1.18,
        etaWindow: [2, 6],
      },
      didi: {
        tier: 'DiDi Arrival',
        baseFare: 13.5,
        perKm: 6.7,
        perMin: 0.95,
        bookingFee: 2.5,
        minFare: 40,
        spreadLow: 0.93,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
    },
  },
  EG_Alexandria: {
    regionId: 'EG_Alexandria',
    countryCode: 'EG',
    localCurrency: 'EGP',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 25,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 14.0,
        perKm: 6.8,
        perMin: 0.95,
        bookingFee: 3.5,
        minFare: 40,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 6],
      },
      careem: {
        tier: 'Careem GO',
        baseFare: 13.0,
        perKm: 6.4,
        perMin: 0.88,
        bookingFee: 3.0,
        minFare: 38,
        spreadLow: 0.95,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 10.5,
        perKm: 5.5,
        perMin: 0.72,
        bookingFee: 0.0,
        minFare: 32,
        spreadLow: 0.9,
        spreadHigh: 1.18,
        etaWindow: [2, 5],
      },
      didi: {
        tier: 'DiDi Arrival',
        baseFare: 12.0,
        perKm: 5.9,
        perMin: 0.82,
        bookingFee: 2.0,
        minFare: 35,
        spreadLow: 0.93,
        spreadHigh: 1.22,
        etaWindow: [3, 6],
      },
    },
  },
  EG_Train: {
    regionId: 'EG_Train',
    countryCode: 'EG',
    localCurrency: 'EGP',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 28,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 13.5,
        perKm: 6.6,
        perMin: 0.9,
        bookingFee: 3.0,
        minFare: 38,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [4, 8],
      },
      careem: {
        tier: 'Careem GO',
        baseFare: 12.5,
        perKm: 6.2,
        perMin: 0.85,
        bookingFee: 3.0,
        minFare: 36,
        spreadLow: 0.95,
        spreadHigh: 1.23,
        etaWindow: [4, 9],
      },
      indrive: {
        tier: 'Intercity / Station Bid',
        baseFare: 10.0,
        perKm: 5.4,
        perMin: 0.7,
        bookingFee: 0.0,
        minFare: 30,
        spreadLow: 0.9,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
    },
  },

  // =========================================================================
  // UNITED ARAB EMIRATES (AE) — RTA / ITC / SRTA / Masaar Regulated Tariffs (AED)
  // =========================================================================
  AE_Dubai: {
    regionId: 'AE_Dubai',
    countryCode: 'AE',
    localCurrency: 'AED',
    roadCircuityFactor: 1.32,
    avgUrbanSpeedKmh: 34,
    providers: {
      careem: {
        tier: 'Hala Taxi',
        baseFare: 9.0,
        perKm: 2.26,
        perMin: 0.5,
        bookingFee: 2.0,
        minFare: 13,
        spreadLow: 0.98,
        spreadHigh: 1.22,
        etaWindow: [2, 5],
      },
      uber: {
        tier: 'UberX',
        baseFare: 8.5,
        perKm: 2.65,
        perMin: 0.55,
        bookingFee: 3.0,
        minFare: 19,
        spreadLow: 0.96,
        spreadHigh: 1.28,
        etaWindow: [3, 6],
      },
      yango: {
        tier: 'Yango Comfort',
        baseFare: 8.0,
        perKm: 2.45,
        perMin: 0.5,
        bookingFee: 2.5,
        minFare: 17,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [3, 6],
      },
    },
  },
  AE_AbuDhabi: {
    regionId: 'AE_AbuDhabi',
    countryCode: 'AE',
    localCurrency: 'AED',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 38,
    providers: {
      yango: {
        tier: 'Abu Dhabi Taxi',
        baseFare: 5.0,
        perKm: 1.82,
        perMin: 0.5,
        bookingFee: 4.0,
        minFare: 13,
        spreadLow: 0.98,
        spreadHigh: 1.18,
        etaWindow: [3, 6],
      },
      careem: {
        tier: 'Careem Comfort',
        baseFare: 6.5,
        perKm: 2.2,
        perMin: 0.5,
        bookingFee: 3.0,
        minFare: 16,
        spreadLow: 0.96,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
      uber: {
        tier: 'UberX',
        baseFare: 7.0,
        perKm: 2.35,
        perMin: 0.55,
        bookingFee: 3.0,
        minFare: 18,
        spreadLow: 0.96,
        spreadHigh: 1.26,
        etaWindow: [4, 7],
      },
    },
  },
  AE_Sharjah: {
    regionId: 'AE_Sharjah',
    countryCode: 'AE',
    localCurrency: 'AED',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 28,
    providers: {
      yango: {
        tier: 'Yango Economy',
        baseFare: 5.0,
        perKm: 1.78,
        perMin: 0.45,
        bookingFee: 4.0,
        minFare: 12,
        spreadLow: 0.96,
        spreadHigh: 1.2,
        etaWindow: [3, 6],
      },
      careem: {
        tier: 'Careem Economy',
        baseFare: 5.5,
        perKm: 1.95,
        perMin: 0.48,
        bookingFee: 4.0,
        minFare: 14,
        spreadLow: 0.96,
        spreadHigh: 1.22,
        etaWindow: [3, 7],
      },
      uber: {
        tier: 'UberX',
        baseFare: 6.0,
        perKm: 2.1,
        perMin: 0.5,
        bookingFee: 4.0,
        minFare: 15,
        spreadLow: 0.96,
        spreadHigh: 1.25,
        etaWindow: [4, 8],
      },
    },
  },
  AE_Ajman: {
    regionId: 'AE_Ajman',
    countryCode: 'AE',
    localCurrency: 'AED',
    roadCircuityFactor: 1.26,
    avgUrbanSpeedKmh: 31,
    providers: {
      yango: {
        tier: 'Yango Economy',
        baseFare: 5.0,
        perKm: 1.7,
        perMin: 0.4,
        bookingFee: 3.5,
        minFare: 11,
        spreadLow: 0.96,
        spreadHigh: 1.18,
        etaWindow: [3, 7],
      },
      careem: {
        tier: 'Careem GO',
        baseFare: 5.0,
        perKm: 1.82,
        perMin: 0.42,
        bookingFee: 3.5,
        minFare: 12,
        spreadLow: 0.96,
        spreadHigh: 1.2,
        etaWindow: [4, 7],
      },
      uber: {
        tier: 'UberX',
        baseFare: 5.5,
        perKm: 1.95,
        perMin: 0.45,
        bookingFee: 3.5,
        minFare: 14,
        spreadLow: 0.96,
        spreadHigh: 1.24,
        etaWindow: [4, 8],
      },
    },
  },
  AE_Train: {
    regionId: 'AE_Train',
    countryCode: 'AE',
    localCurrency: 'AED',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 36,
    providers: {
      careem: {
        tier: 'Hala / Intercity',
        baseFare: 7.5,
        perKm: 2.1,
        perMin: 0.48,
        bookingFee: 3.0,
        minFare: 14,
        spreadLow: 0.97,
        spreadHigh: 1.22,
        etaWindow: [4, 8],
      },
      uber: {
        tier: 'UberX',
        baseFare: 8.0,
        perKm: 2.4,
        perMin: 0.52,
        bookingFee: 3.0,
        minFare: 17,
        spreadLow: 0.96,
        spreadHigh: 1.26,
        etaWindow: [4, 8],
      },
      yango: {
        tier: 'Yango Economy',
        baseFare: 6.5,
        perKm: 2.05,
        perMin: 0.46,
        bookingFee: 3.0,
        minFare: 14,
        spreadLow: 0.95,
        spreadHigh: 1.22,
        etaWindow: [4, 8],
      },
    },
  },

  // =========================================================================
  // QATAR (QA) — Mowasalat Karwa & Uber Doha / Lusail Tariffs (QAR)
  // =========================================================================
  QA_Metro: {
    regionId: 'QA_Metro',
    countryCode: 'QA',
    localCurrency: 'QAR',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 34,
    providers: {
      karwa: {
        tier: 'Karwa Taxi',
        baseFare: 7.0,
        perKm: 1.6,
        perMin: 0.27,
        bookingFee: 0.0,
        minFare: 10,
        spreadLow: 0.98,
        spreadHigh: 1.18,
        etaWindow: [2, 5],
      },
      uber: {
        tier: 'UberX',
        baseFare: 6.5,
        perKm: 1.78,
        perMin: 0.35,
        bookingFee: 1.5,
        minFare: 12,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 6],
      },
    },
  },
  QA_Tram: {
    regionId: 'QA_Tram',
    countryCode: 'QA',
    localCurrency: 'QAR',
    roadCircuityFactor: 1.25,
    avgUrbanSpeedKmh: 36,
    providers: {
      karwa: {
        tier: 'Karwa Taxi',
        baseFare: 7.0,
        perKm: 1.6,
        perMin: 0.27,
        bookingFee: 0.0,
        minFare: 10,
        spreadLow: 0.98,
        spreadHigh: 1.18,
        etaWindow: [3, 6],
      },
      uber: {
        tier: 'UberX',
        baseFare: 7.0,
        perKm: 1.82,
        perMin: 0.36,
        bookingFee: 1.5,
        minFare: 13,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [3, 6],
      },
    },
  },
  QA_Bus: {
    regionId: 'QA_Bus',
    countryCode: 'QA',
    localCurrency: 'QAR',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 38,
    providers: {
      karwa: {
        tier: 'Karwa Taxi',
        baseFare: 7.0,
        perKm: 1.65,
        perMin: 0.27,
        bookingFee: 0.0,
        minFare: 10,
        spreadLow: 0.98,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
      uber: {
        tier: 'UberX',
        baseFare: 6.5,
        perKm: 1.8,
        perMin: 0.34,
        bookingFee: 1.5,
        minFare: 12,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 7],
      },
    },
  },

  // =========================================================================
  // OMAN (OM) — Muscat Licensed OTaxi & Yango Tariffs (OMR)
  // =========================================================================
  OM_Oman: {
    regionId: 'OM_Oman',
    countryCode: 'OM',
    localCurrency: 'OMR',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 38,
    providers: {
      otaxi: {
        tier: 'OTaxi Standard',
        baseFare: 0.8,
        perKm: 0.16,
        perMin: 0.04,
        bookingFee: 0.1,
        minFare: 1.2,
        spreadLow: 0.96,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
      yango: {
        tier: 'Yango Economy',
        baseFare: 0.75,
        perKm: 0.15,
        perMin: 0.04,
        bookingFee: 0.1,
        minFare: 1.1,
        spreadLow: 0.95,
        spreadHigh: 1.22,
        etaWindow: [3, 7],
      },
    },
  },

  // =========================================================================
  // INDONESIA (ID) — Jabodetabek Zone II vs Bali Tourism Tariffs (IDR)
  // =========================================================================
  ID_Jabodetabek: {
    regionId: 'ID_Jabodetabek',
    countryCode: 'ID',
    localCurrency: 'IDR',
    roadCircuityFactor: 1.35,
    avgUrbanSpeedKmh: 20,
    providers: {
      gojek: {
        tier: 'GoCar',
        baseFare: 8000,
        perKm: 4800,
        perMin: 350,
        bookingFee: 2000,
        minFare: 16000,
        spreadLow: 0.95,
        spreadHigh: 1.3,
        etaWindow: [3, 7],
      },
      grab: {
        tier: 'GrabCar',
        baseFare: 8500,
        perKm: 4900,
        perMin: 350,
        bookingFee: 2000,
        minFare: 16500,
        spreadLow: 0.95,
        spreadHigh: 1.32,
        etaWindow: [3, 7],
      },
    },
  },
  ID_Bali: {
    regionId: 'ID_Bali',
    countryCode: 'ID',
    localCurrency: 'IDR',
    roadCircuityFactor: 1.38,
    avgUrbanSpeedKmh: 22,
    providers: {
      grab: {
        tier: 'GrabCar Bali',
        baseFare: 10000,
        perKm: 5600,
        perMin: 320,
        bookingFee: 2500,
        minFare: 24000,
        spreadLow: 0.96,
        spreadHigh: 1.35,
        etaWindow: [3, 8],
      },
      gojek: {
        tier: 'GoCar Bali',
        baseFare: 9500,
        perKm: 5400,
        perMin: 300,
        bookingFee: 2500,
        minFare: 22000,
        spreadLow: 0.95,
        spreadHigh: 1.32,
        etaWindow: [3, 8],
      },
    },
  },

  // =========================================================================
  // MALAYSIA (MY) — Klang Valley / Kuala Lumpur Time-Weighted Tariffs (MYR)
  // =========================================================================
  MY_Rail: {
    regionId: 'MY_Rail',
    countryCode: 'MY',
    localCurrency: 'MYR',
    roadCircuityFactor: 1.32,
    avgUrbanSpeedKmh: 24,
    providers: {
      grab: {
        tier: 'JustGrab',
        baseFare: 2.0,
        perKm: 0.65,
        perMin: 0.43,
        bookingFee: 0.5,
        minFare: 5,
        spreadLow: 0.95,
        spreadHigh: 1.32,
        etaWindow: [3, 7],
      },
      bolt: {
        tier: 'Bolt',
        baseFare: 1.8,
        perKm: 0.6,
        perMin: 0.38,
        bookingFee: 0.4,
        minFare: 5,
        spreadLow: 0.92,
        spreadHigh: 1.26,
        etaWindow: [3, 8],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 1.7,
        perKm: 0.55,
        perMin: 0.35,
        bookingFee: 0.0,
        minFare: 5,
        spreadLow: 0.9,
        spreadHigh: 1.2,
        etaWindow: [4, 8],
      },
    },
  },

  // =========================================================================
  // SWITZERLAND (CH) & NETHERLANDS (NL)
  // =========================================================================
  CH_Switzerland: {
    regionId: 'CH_Switzerland',
    countryCode: 'CH',
    localCurrency: 'CHF',
    roadCircuityFactor: 1.35,
    avgUrbanSpeedKmh: 26,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 4.0,
        perKm: 2.45,
        perMin: 0.45,
        bookingFee: 1.0,
        minFare: 9,
        spreadLow: 0.96,
        spreadHigh: 1.25,
        etaWindow: [3, 7],
      },
      bolt: {
        tier: 'Bolt',
        baseFare: 3.8,
        perKm: 2.3,
        perMin: 0.42,
        bookingFee: 0.9,
        minFare: 8,
        spreadLow: 0.94,
        spreadHigh: 1.22,
        etaWindow: [3, 8],
      },
    },
  },
  NL_EU_Sleeper_Train: {
    regionId: 'NL_EU_Sleeper_Train',
    countryCode: 'NL',
    localCurrency: 'EUR',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 25,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 3.2,
        perKm: 1.95,
        perMin: 0.36,
        bookingFee: 0.8,
        minFare: 9,
        spreadLow: 0.96,
        spreadHigh: 1.26,
        etaWindow: [3, 7],
      },
      bolt: {
        tier: 'Bolt',
        baseFare: 2.9,
        perKm: 1.8,
        perMin: 0.33,
        bookingFee: 0.7,
        minFare: 8,
        spreadLow: 0.94,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
    },
  },

  // =========================================================================
  // NORTH, EAST, WEST & SOUTHERN AFRICA (MA, TN, NG, KE, UG, ZA, ZM)
  // =========================================================================
  MA_Tetouan: {
    regionId: 'MA_Tetouan',
    countryCode: 'MA',
    localCurrency: 'MAD',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 25,
    providers: {
      indrive: {
        tier: 'City Bid',
        baseFare: 7.0,
        perKm: 2.4,
        perMin: 0.4,
        bookingFee: 0.0,
        minFare: 15,
        spreadLow: 0.92,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
      careem: {
        tier: 'Careem GO',
        baseFare: 8.0,
        perKm: 2.8,
        perMin: 0.48,
        bookingFee: 1.5,
        minFare: 18,
        spreadLow: 0.95,
        spreadHigh: 1.24,
        etaWindow: [4, 8],
      },
      yango: {
        tier: 'Yango Economy',
        baseFare: 7.5,
        perKm: 2.6,
        perMin: 0.45,
        bookingFee: 1.0,
        minFare: 16,
        spreadLow: 0.94,
        spreadHigh: 1.22,
        etaWindow: [4, 8],
      },
    },
  },
  MA_Train: {
    regionId: 'MA_Train',
    countryCode: 'MA',
    localCurrency: 'MAD',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 24,
    providers: {
      indrive: {
        tier: 'City Bid',
        baseFare: 8.0,
        perKm: 2.7,
        perMin: 0.48,
        bookingFee: 0.0,
        minFare: 18,
        spreadLow: 0.92,
        spreadHigh: 1.22,
        etaWindow: [3, 6],
      },
      careem: {
        tier: 'Careem Taxi / GO',
        baseFare: 9.0,
        perKm: 3.2,
        perMin: 0.55,
        bookingFee: 2.0,
        minFare: 22,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [3, 7],
      },
      yango: {
        tier: 'Yango Economy',
        baseFare: 8.5,
        perKm: 2.95,
        perMin: 0.5,
        bookingFee: 1.5,
        minFare: 20,
        spreadLow: 0.94,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
      uber: {
        tier: 'UberTaxi',
        baseFare: 10.0,
        perKm: 3.5,
        perMin: 0.6,
        bookingFee: 2.0,
        minFare: 25,
        spreadLow: 0.96,
        spreadHigh: 1.26,
        etaWindow: [4, 8],
      },
    },
  },
  TN_Tunis: {
    regionId: 'TN_Tunis',
    countryCode: 'TN',
    localCurrency: 'TND',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 23,
    providers: {
      bolt: {
        tier: 'Bolt',
        baseFare: 2.2,
        perKm: 1.35,
        perMin: 0.22,
        bookingFee: 0.4,
        minFare: 6.5,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 7],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 1.8,
        perKm: 1.15,
        perMin: 0.18,
        bookingFee: 0.0,
        minFare: 5.5,
        spreadLow: 0.92,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
    },
  },
  NG_Lagos: {
    regionId: 'NG_Lagos',
    countryCode: 'NG',
    localCurrency: 'NGN',
    roadCircuityFactor: 1.36,
    avgUrbanSpeedKmh: 19,
    providers: {
      bolt: {
        tier: 'Bolt',
        baseFare: 750,
        perKm: 260,
        perMin: 45,
        bookingFee: 150,
        minFare: 2000,
        spreadLow: 0.95,
        spreadHigh: 1.3,
        etaWindow: [3, 8],
      },
      uber: {
        tier: 'UberX',
        baseFare: 800,
        perKm: 280,
        perMin: 50,
        bookingFee: 200,
        minFare: 2200,
        spreadLow: 0.95,
        spreadHigh: 1.32,
        etaWindow: [4, 8],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 650,
        perKm: 230,
        perMin: 40,
        bookingFee: 0,
        minFare: 1800,
        spreadLow: 0.9,
        spreadHigh: 1.22,
        etaWindow: [3, 7],
      },
    },
  },
  KE_Nairobi: {
    regionId: 'KE_Nairobi',
    countryCode: 'KE',
    localCurrency: 'KES',
    roadCircuityFactor: 1.33,
    avgUrbanSpeedKmh: 21,
    providers: {
      uber: {
        tier: 'Uber ChapChap / X',
        baseFare: 110,
        perKm: 42,
        perMin: 5.0,
        bookingFee: 20,
        minFare: 250,
        spreadLow: 0.95,
        spreadHigh: 1.28,
        etaWindow: [3, 7],
      },
      bolt: {
        tier: 'Bolt Lite / Base',
        baseFare: 100,
        perKm: 39,
        perMin: 4.5,
        bookingFee: 15,
        minFare: 230,
        spreadLow: 0.93,
        spreadHigh: 1.25,
        etaWindow: [2, 6],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 95,
        perKm: 36,
        perMin: 4.0,
        bookingFee: 0,
        minFare: 220,
        spreadLow: 0.9,
        spreadHigh: 1.2,
        etaWindow: [3, 7],
      },
    },
  },
  UG_Kampala: {
    regionId: 'UG_Kampala',
    countryCode: 'UG',
    localCurrency: 'UGX',
    roadCircuityFactor: 1.34,
    avgUrbanSpeedKmh: 20,
    providers: {
      bolt: {
        tier: 'Bolt Car',
        baseFare: 1500,
        perKm: 950,
        perMin: 150,
        bookingFee: 300,
        minFare: 6500,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 8],
      },
      safeboda: {
        tier: 'SafeCar',
        baseFare: 1400,
        perKm: 900,
        perMin: 140,
        bookingFee: 200,
        minFare: 6000,
        spreadLow: 0.94,
        spreadHigh: 1.22,
        etaWindow: [2, 6],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 1300,
        perKm: 850,
        perMin: 130,
        bookingFee: 0,
        minFare: 5500,
        spreadLow: 0.9,
        spreadHigh: 1.2,
        etaWindow: [3, 8],
      },
    },
  },
  ZA_Gqeberha: {
    regionId: 'ZA_Gqeberha',
    countryCode: 'ZA',
    localCurrency: 'ZAR',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 32,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 20.0,
        perKm: 9.8,
        perMin: 1.2,
        bookingFee: 3.0,
        minFare: 35,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 7],
      },
      bolt: {
        tier: 'Bolt Go',
        baseFare: 17.0,
        perKm: 8.8,
        perMin: 1.0,
        bookingFee: 2.5,
        minFare: 30,
        spreadLow: 0.93,
        spreadHigh: 1.24,
        etaWindow: [3, 7],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 15.0,
        perKm: 8.2,
        perMin: 0.9,
        bookingFee: 0.0,
        minFare: 28,
        spreadLow: 0.9,
        spreadHigh: 1.18,
        etaWindow: [4, 8],
      },
    },
  },
  ZM_Lusaka: {
    regionId: 'ZM_Lusaka',
    countryCode: 'ZM',
    localCurrency: 'ZMW',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 26,
    providers: {
      yango: {
        tier: 'Yango Economy',
        baseFare: 14.0,
        perKm: 6.8,
        perMin: 0.8,
        bookingFee: 2.0,
        minFare: 32,
        spreadLow: 0.95,
        spreadHigh: 1.25,
        etaWindow: [2, 6],
      },
      bolt: {
        tier: 'Bolt',
        baseFare: 15.0,
        perKm: 7.2,
        perMin: 0.9,
        bookingFee: 2.0,
        minFare: 34,
        spreadLow: 0.95,
        spreadHigh: 1.26,
        etaWindow: [3, 7],
      },
      indrive: {
        tier: 'City Bid',
        baseFare: 12.0,
        perKm: 6.2,
        perMin: 0.7,
        bookingFee: 0.0,
        minFare: 30,
        spreadLow: 0.9,
        spreadHigh: 1.2,
        etaWindow: [3, 8],
      },
    },
  },

  // =========================================================================
  // POLAND (PL) — 14 Voivodeship & Metropolitan Regions (PLN)
  // =========================================================================
  PL_Warszawa: {
    regionId: 'PL_Warszawa',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 25,
    providers: buildPolishMetroProviders(1.0),
  },
  PL_Krakow: {
    regionId: 'PL_Krakow',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.31,
    avgUrbanSpeedKmh: 24,
    providers: buildPolishMetroProviders(0.94),
  },
  PL_Trojmiasto: {
    regionId: 'PL_Trojmiasto',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 27,
    providers: buildPolishMetroProviders(0.95),
  },
  PL_Wroclaw: {
    regionId: 'PL_Wroclaw',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.31,
    avgUrbanSpeedKmh: 23,
    providers: buildPolishMetroProviders(0.93),
  },
  PL_Poznan: {
    regionId: 'PL_Poznan',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 26,
    providers: buildPolishMetroProviders(0.92),
  },
  PL_GZM: {
    regionId: 'PL_GZM',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 30,
    providers: buildPolishMetroProviders(0.89),
  },
  PL_Lodz: {
    regionId: 'PL_Lodz',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 26,
    providers: buildPolishMetroProviders(0.88),
  },
  PL_Szczecin: {
    regionId: 'PL_Szczecin',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 27,
    providers: buildPolishMetroProviders(0.9),
  },
  PL_Bialystok: {
    regionId: 'PL_Bialystok',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.26,
    avgUrbanSpeedKmh: 29,
    providers: buildPolishRegionalProviders(0.96),
  },
  PL_Rzeszow: {
    regionId: 'PL_Rzeszow',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.26,
    avgUrbanSpeedKmh: 29,
    providers: buildPolishRegionalProviders(0.95),
  },
  PL_Kielce: {
    regionId: 'PL_Kielce',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.26,
    avgUrbanSpeedKmh: 29,
    providers: buildPolishRegionalProviders(0.93),
  },
  PL_Lubuskie: {
    regionId: 'PL_Lubuskie',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 30,
    providers: buildPolishRegionalProviders(0.94),
  },
  PL_Ilawa: {
    regionId: 'PL_Ilawa',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.25,
    avgUrbanSpeedKmh: 31,
    providers: buildPolishRegionalProviders(0.9),
  },
  PL_Train: {
    regionId: 'PL_Train',
    countryCode: 'PL',
    localCurrency: 'PLN',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 28,
    providers: buildPolishRegionalProviders(1.0),
  },

  // =========================================================================
  // UNITED KINGDOM (GB) — 11 BODS / TfL Regional Tariffs (GBP)
  // =========================================================================
  GB_London: {
    regionId: 'GB_London',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.32,
    avgUrbanSpeedKmh: 19,
    providers: {
      uber: {
        tier: 'UberX',
        baseFare: 3.2,
        perKm: 1.35,
        perMin: 0.24,
        bookingFee: 1.0,
        minFare: 8,
        spreadLow: 0.96,
        spreadHigh: 1.3,
        etaWindow: [2, 6],
      },
      bolt: {
        tier: 'Bolt',
        baseFare: 2.9,
        perKm: 1.25,
        perMin: 0.22,
        bookingFee: 0.85,
        minFare: 7,
        spreadLow: 0.94,
        spreadHigh: 1.26,
        etaWindow: [2, 6],
      },
      freenow: {
        tier: 'FreeNow PHV',
        baseFare: 3.1,
        perKm: 1.32,
        perMin: 0.23,
        bookingFee: 0.95,
        minFare: 8,
        spreadLow: 0.95,
        spreadHigh: 1.28,
        etaWindow: [3, 7],
      },
    },
  },
  GB_SouthEast: {
    regionId: 'GB_SouthEast',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 26,
    providers: buildUkRegionalProviders(1.08, true),
  },
  GB_SouthWest: {
    regionId: 'GB_SouthWest',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.31,
    avgUrbanSpeedKmh: 25,
    providers: buildUkRegionalProviders(1.04, false),
  },
  GB_EastAnglia: {
    regionId: 'GB_EastAnglia',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 27,
    providers: buildUkRegionalProviders(1.03, false),
  },
  GB_Scotland: {
    regionId: 'GB_Scotland',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.3,
    avgUrbanSpeedKmh: 25,
    providers: buildUkRegionalProviders(1.02, true),
  },
  GB_NorthWest: {
    regionId: 'GB_NorthWest',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 24,
    providers: buildUkRegionalProviders(1.0, true),
  },
  GB_WestMidlands: {
    regionId: 'GB_WestMidlands',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 24,
    providers: buildUkRegionalProviders(0.98, false),
  },
  GB_EastMidlands: {
    regionId: 'GB_EastMidlands',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.28,
    avgUrbanSpeedKmh: 26,
    providers: buildUkRegionalProviders(0.96, false),
  },
  GB_Yorkshire: {
    regionId: 'GB_Yorkshire',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.29,
    avgUrbanSpeedKmh: 25,
    providers: buildUkRegionalProviders(0.95, false),
  },
  GB_Wales: {
    regionId: 'GB_Wales',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.31,
    avgUrbanSpeedKmh: 26,
    providers: buildUkRegionalProviders(0.96, false),
  },
  GB_NorthEast: {
    regionId: 'GB_NorthEast',
    countryCode: 'GB',
    localCurrency: 'GBP',
    roadCircuityFactor: 1.27,
    avgUrbanSpeedKmh: 28,
    providers: buildUkRegionalProviders(0.92, false),
  },
};
