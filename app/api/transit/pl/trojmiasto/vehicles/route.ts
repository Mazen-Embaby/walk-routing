import { handleGtfsRtVehicles } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtVehicles('PL', 'PL_Trojmiasto', request);
}
