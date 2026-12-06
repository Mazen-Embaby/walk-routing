import { handleGtfsRtEtas } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtEtas('GB', 'GB_WestMidlands', request);
}
