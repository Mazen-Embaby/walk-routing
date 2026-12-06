import { handleGtfsRtVehicles } from '../../../utils/gtfsRtFetcher';

export async function GET(request: Request) {
  return handleGtfsRtVehicles('ID', 'ID_Jabodetabek', request);
}
