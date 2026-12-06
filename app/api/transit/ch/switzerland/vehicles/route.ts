import { synthesizeSwissVehicles } from '../../../utils/swissVehicleSynthesizer';

export async function GET(request: Request) {
  return synthesizeSwissVehicles(request);
}

