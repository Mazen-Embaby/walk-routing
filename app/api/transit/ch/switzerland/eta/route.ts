import { handleGtfsRtEtas } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtEtas('CH', 'CH_Switzerland', request);
}
