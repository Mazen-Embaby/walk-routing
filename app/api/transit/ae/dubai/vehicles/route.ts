import { NextResponse } from 'next/server';
import regionsConfig from '../../../../../../config/regions.json';
import { fetchGtfsRtVehicles } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const routeId = searchParams.get('routeId');
  const vehicleId = searchParams.get('vehicleId');

  const country = regionsConfig.countries.find((r: any) => r.code === 'AE');
  const region = country?.regions.find((c: any) => c.id === 'AE_Dubai') as any;
  const feed = region?.dataSources?.feeds?.[0];
  const feedUrl = feed?.gtfsRtVehiclePositions;

  if (!feedUrl || feedUrl === '') {
    return NextResponse.json({ error: `No GTFS-RT Vehicle Positions feed found for region AE_Dubai` }, { status: 404 });
  }

  try {
    const data = await fetchGtfsRtVehicles(
      feedUrl,
      routeId,
      vehicleId,
      undefined,
      undefined,
      undefined,
      feed,
    );
    
    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=32, stale-while-revalidate=15',
      },
    });
  } catch (error) {
    console.error('Error fetching AE_Dubai Vehicles:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
