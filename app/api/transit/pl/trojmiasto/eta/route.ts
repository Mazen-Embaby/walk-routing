import { handleGtfsRtEtas } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtEtas('PL', 'PL_Trojmiasto', request);
}
