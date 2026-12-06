import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    const provider = searchParams.get('provider') || 'google';

    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'Search query parameter "q" is required' }, { status: 400 });
    }

    if (provider === 'google') {
      const key = process.env.GOOGLE_MAPS_API_KEY;
      if (!key) {
        return NextResponse.json({ error: 'GOOGLE_MAPS_API_KEY is not configured in .env' }, { status: 400 });
      }

      const region = searchParams.get('region') || 'eg';
      const lat = searchParams.get('lat');
      const lng = searchParams.get('lng');

      const requestBody: any = {
        textQuery: query,
        regionCode: region.toUpperCase(),
      };

      if (lat && lng) {
        requestBody.locationBias = {
          circle: {
            center: {
              latitude: parseFloat(lat),
              longitude: parseFloat(lng),
            },
            radius: 50000.0,
          },
        };
      }

      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) {
        return NextResponse.json({ error: data.error?.message || 'Failed to contact Google Places API (New)' }, { status: response.status });
      }

      const results = (data.places || []).map((item: any) => ({
        display_name: item.displayName?.text 
          ? `${item.displayName.text}, ${item.formattedAddress}` 
          : item.formattedAddress,
        lat: item.location?.latitude?.toString() || '0',
        lon: item.location?.longitude?.toString() || '0',
        _source: 'google'
      }));

      return NextResponse.json(results);

    } else if (provider === 'mapbox') {
      const token = process.env.MAPBOX_ACCESS_TOKEN;
      if (!token) {
        return NextResponse.json({ error: 'MAPBOX_ACCESS_TOKEN is not configured in .env' }, { status: 400 });
      }

      const countryCode = (searchParams.get('region') || 'eg').toUpperCase();
      const mapboxUrl = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${token}&country=${countryCode}&limit=5`;
      const response = await fetch(mapboxUrl);
      const data = await response.json();

      if (!response.ok) {
        return NextResponse.json({ error: data.message || 'Failed to contact Mapbox Places API' }, { status: response.status });
      }

      const results = (data.features || []).map((feat: any) => ({
        name: feat.place_name,
        lat: feat.center[1],
        lng: feat.center[0],
        provider: 'mapbox'
      }));

      return NextResponse.json({ results });

    } else {
      return NextResponse.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
    }

  } catch (error: any) {
    console.error('Search API error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
