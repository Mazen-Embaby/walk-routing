import { handleGtfsRtRawPb } from '../../../utils/gtfsRtFetcher';

export async function GET(
  request: Request,
  context: { params: Promise<{ country: string; region: string }> },
) {
  const { country, region } = await context.params;
  return handleGtfsRtRawPb(country, region, request);
}

