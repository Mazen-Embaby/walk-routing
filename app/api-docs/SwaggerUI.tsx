'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import type { OpenApiSpec } from '@/lib/openapi';

interface SwaggerUIProps {
  spec: OpenApiSpec;
}

export default function SwaggerUI({ spec }: SwaggerUIProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [bundleLoaded, setBundleLoaded] = useState(false);
  const [presetLoaded, setPresetLoaded] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initSwagger = useCallback(() => {
    const w = window as any;
    if (!w.SwaggerUIBundle || !containerRef.current) {
      return false;
    }

    try {
      containerRef.current.innerHTML = '';
      w.SwaggerUIBundle({
        spec,
        domNode: containerRef.current,
        deepLinking: false, // Avoids Swagger UI 4.x deep-link whitespace deprecation warning
        displayRequestDuration: true,
        docExpansion: 'list',
        defaultModelsExpandDepth: 1,
        defaultModelExpandDepth: 1,
        persistAuthorization: true,
        presets: [
          w.SwaggerUIBundle.presets.apis,
          w.SwaggerUIStandalonePreset || w.SwaggerUIBundle.SwaggerUIStandalonePreset,
        ],
        layout: 'BaseLayout',
      });
      setInitialized(true);
      setError(null);
      return true;
    } catch (err: any) {
      console.error('Failed to initialize Swagger UI:', err);
      setError(err?.message || 'Failed to render API documentation');
      return true;
    }
  }, [spec]);

  // Try initializing when scripts load
  const handleScriptReady = (type: 'bundle' | 'preset') => {
    if (type === 'bundle') setBundleLoaded(true);
    if (type === 'preset') setPresetLoaded(true);

    const w = window as any;
    if (w.SwaggerUIBundle && containerRef.current && !initialized) {
      initSwagger();
    }
  };

  // Check if scripts are already present on window (e.g. client-side navigation)
  useEffect(() => {
    const w = window as any;
    if (w.SwaggerUIBundle && containerRef.current && !initialized) {
      initSwagger();
    }
  }, [bundleLoaded, presetLoaded, initialized, initSwagger]);

  return (
    <>
      <link rel="stylesheet" href="/swagger-ui/swagger-ui.css" />

      {/* Official Next.js script tags for optimal asset loading */}
      <Script
        src="/swagger-ui/swagger-ui-bundle.js"
        strategy="afterInteractive"
        onLoad={() => handleScriptReady('bundle')}
        onReady={() => handleScriptReady('bundle')}
        onError={() => setError('Failed to load Swagger UI bundle script.')}
      />
      <Script
        src="/swagger-ui/swagger-ui-standalone-preset.js"
        strategy="afterInteractive"
        onLoad={() => handleScriptReady('preset')}
        onReady={() => handleScriptReady('preset')}
        onError={() => setError('Failed to load Swagger UI standalone preset script.')}
      />

      {/* Loading state spinner */}
      {!initialized && !error && (
        <div className="max-w-7xl mx-auto p-12 text-center text-slate-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-slate-300 border-t-emerald-600 mb-4" />
          <p className="text-sm">Initializing Swagger UI API documentation...</p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="max-w-4xl mx-auto my-8 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          <strong>Initialization Error:</strong> {error}
        </div>
      )}

      {/* Interactive API mount container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div
          ref={containerRef}
          id="swagger-ui"
          className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 min-h-[500px]"
        />
      </main>
    </>
  );
}

