import { handleGtfsRtEtas } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtEtas('ID', 'ID_Jabodetabek', request);
}
