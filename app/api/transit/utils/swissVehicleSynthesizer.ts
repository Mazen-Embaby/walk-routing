import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import { NextResponse } from 'next/server';
import { matchesGtfsId, getFeedHeaders, resolveFeedUrl } from './gtfsRtFetcher';

// In-memory cache for Swiss station coordinates: stopId -> [lat, lon]
let stopsCache: Record<string, [number, number]> | null = null;

function getSwissStopsMap(): Record<string, [number, number]> {
  if (stopsCache) return stopsCache;

  const candidatePaths = [
    path.join(process.cwd(), 'data', 'ch_stops.json.gz'),
    path.join(process.cwd(), 'nextjs', 'data', 'ch_stops.json.gz'),
    path.join(__dirname, '..', '..', '..', '..', 'data', 'ch_stops.json.gz'),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        const compressed = fs.readFileSync(p);
        const decompressed = zlib.gunzipSync(compressed);
        stopsCache = JSON.parse(decompressed.toString('utf-8'));
        return stopsCache!;
      } catch (err) {
        console.error(`Failed to load Swiss stops from ${p}:`, err);
      }
    }
  }

  console.warn('Warning: ch_stops.json.gz not found in candidate paths:', candidatePaths);
  return {};
}

function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const lat1Rad = lat1 * (Math.PI / 180);
  const lat2Rad = lat2 * (Math.PI / 180);

  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);

  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

export interface SyntheticVehicle {
  id: string;
  label?: string;
  tripId: string;
  routeId: string;
  directionId?: number;
  position: {
    latitude: number;
    longitude: number;
    bearing: number;
    speed?: number | null;
  };
  currentStopSequence?: number;
  stopId?: string;
  currentStatus: 'IN_TRANSIT_TO' | 'STOPPED_AT' | 'INCOMING_AT';
  timestamp: number;
}

/**
 * Synthesizes real-time vehicle positions for Switzerland by interpolating
 * active trips from the Swiss GTFS-RT Trip Updates feed between calling stops.
 */
export async function synthesizeSwissVehicles(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const routeId = searchParams.get('routeId');
  const vehicleId = searchParams.get('vehicleId');
  const tripId = searchParams.get('tripId');
  const directionIdRaw = searchParams.get('directionId');
  const directionId =
    directionIdRaw !== null && directionIdRaw !== '' && !Number.isNaN(Number(directionIdRaw))
      ? Number(directionIdRaw)
      : null;

  const feedUrl = 'https://api.opentransportdata.swiss/la/gtfs-rt';
  const resolvedUrl = resolveFeedUrl(feedUrl);
  const requestHeaders = getFeedHeaders(resolvedUrl);

  try {
    const response = await fetch(resolvedUrl, {
      next: { revalidate: 30 },
      headers: requestHeaders,
    });

    if (!response.ok) {
      throw new Error(`Upstream GTFS-RT failed: ${response.status} ${response.statusText}`);
    }

    const buffer = await response.arrayBuffer();
    const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(
      new Uint8Array(buffer),
    );

    const stopsMap = getSwissStopsMap();
    const now = Math.floor(Date.now() / 1000);
    const vehicles: SyntheticVehicle[] = [];

    for (const entity of feed.entity || []) {
      const tu = entity.tripUpdate;
      if (!tu?.trip || !tu.stopTimeUpdate || tu.stopTimeUpdate.length === 0) continue;

      const trip = tu.trip;

      // Filter by routeId if requested
      if (routeId && trip.routeId && !matchesGtfsId(trip.routeId, routeId)) continue;

      // Filter by tripId if requested
      if (tripId && !matchesGtfsId(trip.tripId, tripId)) continue;

      // Filter by directionId if requested
      if (
        directionId !== undefined &&
        directionId !== null &&
        trip.directionId !== undefined &&
        trip.directionId !== null &&
        trip.directionId !== directionId
      ) {
        continue;
      }

      // Filter by vehicleId if requested
      const generatedVehicleId = `CH_VEH_${trip.tripId}`;
      if (vehicleId && !matchesGtfsId(generatedVehicleId, vehicleId)) continue;

      const updates = tu.stopTimeUpdate;

      // Find where vehicle is relative to `now`
      for (let i = 0; i < updates.length; i++) {
        const curr = updates[i];
        const next = updates[i + 1];

        const currDepTime =
          curr.departure?.time && typeof curr.departure.time === 'object' && 'low' in curr.departure.time
            ? (curr.departure.time as any).low
            : (curr.departure?.time as number | undefined);

        const currArrTime =
          curr.arrival?.time && typeof curr.arrival.time === 'object' && 'low' in curr.arrival.time
            ? (curr.arrival.time as any).low
            : (curr.arrival?.time as number | undefined) ?? currDepTime;

        // 1. Vehicle is currently stopped at station `curr`
        if (currArrTime && currDepTime && now >= currArrTime && now <= currDepTime) {
          const coords = curr.stopId ? stopsMap[curr.stopId] : undefined;
          if (coords) {
            vehicles.push({
              id: generatedVehicleId,
              label: trip.routeId || undefined,
              tripId: trip.tripId || '',
              routeId: trip.routeId || '',
              directionId: trip.directionId ?? undefined,
              position: {
                latitude: coords[0],
                longitude: coords[1],
                bearing: 0,
                speed: 0,
              },
              stopId: curr.stopId || undefined,
              currentStopSequence: curr.stopSequence ?? undefined,
              currentStatus: 'STOPPED_AT',
              timestamp: now,
            });
            break;
          }
        }

        // 2. Vehicle is in transit between station `curr` and station `next`
        if (next && currDepTime) {
          const nextArrTime =
            next.arrival?.time && typeof next.arrival.time === 'object' && 'low' in next.arrival.time
              ? (next.arrival.time as any).low
              : (next.arrival?.time as number | undefined);

          if (nextArrTime && now > currDepTime && now < nextArrTime) {
            const coordsA = curr.stopId ? stopsMap[curr.stopId] : undefined;
            const coordsB = next.stopId ? stopsMap[next.stopId] : undefined;

            if (coordsA && coordsB) {
              const duration = Math.max(1, nextArrTime - currDepTime);
              const elapsed = now - currDepTime;
              const ratio = Math.max(0, Math.min(1, elapsed / duration));

              const lat = coordsA[0] + ratio * (coordsB[0] - coordsA[0]);
              const lon = coordsA[1] + ratio * (coordsB[1] - coordsA[1]);
              const bearing = calculateBearing(coordsA[0], coordsA[1], coordsB[0], coordsB[1]);

              vehicles.push({
                id: generatedVehicleId,
                label: trip.routeId || undefined,
                tripId: trip.tripId || '',
                routeId: trip.routeId || '',
                directionId: trip.directionId ?? undefined,
                position: {
                  latitude: Number(lat.toFixed(5)),
                  longitude: Number(lon.toFixed(5)),
                  bearing: Number(bearing.toFixed(1)),
                  speed: null,
                },
                stopId: next.stopId || undefined,
                currentStopSequence: next.stopSequence ?? undefined,
                currentStatus: 'IN_TRANSIT_TO',
                timestamp: now,
              });
              break;
            }
          }
        }
      }
    }

    return NextResponse.json(
      {
        timestamp: now,
        vehicles,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=15',
        },
      },
    );
  } catch (error) {
    console.error('Error synthesizing Swiss vehicles:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
