import { NextResponse } from 'next/server';
import { getOpenApiSpec } from '@/lib/openapi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const spec = getOpenApiSpec();

  return NextResponse.json(spec, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
