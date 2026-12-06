import { handleGtfsRtVehicles } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtVehicles('GB', 'GB_WestMidlands', request);
}
