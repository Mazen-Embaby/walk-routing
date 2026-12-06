import type { Metadata } from 'next';
import Link from 'next/link';
import { getOpenApiSpec } from '@/lib/openapi';
import SwaggerUI from './SwaggerUI';

export const metadata: Metadata = {
  title: 'API Documentation | Multi Transit',
  description: 'Interactive OpenAPI 3.0 Playground and Specification for Multi Transit APIs',
};

export default function ApiDocsPage() {
  // Server Component: evaluate OpenAPI spec directly on the server (avoids client-side fetch waterfall)
  const spec = getOpenApiSpec();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 bg-slate-900 text-white shadow-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-2xl">🚆</span>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                Multi Transit
                <span className="text-xs bg-emerald-500/20 text-emerald-400 font-medium px-2 py-0.5 rounded-full border border-emerald-500/30">
                  OpenAPI 3.0
                </span>
              </h1>
              <p className="text-xs text-slate-400">Interactive API Playground & Specifications</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <Link
              href="/api/doc"
              target="_blank"
              className="text-xs font-semibold px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              Raw OpenAPI JSON ↗
            </Link>
          </div>
        </div>
      </header>

      {/* Client-Side Swagger UI interactive component */}
      <SwaggerUI spec={spec} />
    </div>
  );
}
