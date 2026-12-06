import { handleGtfsRtEtas } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtEtas('GB', 'GB_NorthEast', request);
}
