import fs from 'node:fs';
import path from 'node:path';
import bundledRegionsConfig from '../../config/regions.json';
import type { RawRegionsConfig } from './publicRegionCatalog';

export interface PublishedRegionVersionEntry {
  sha256?: string;
}

export interface PublishedRegionLookupDeps {
  getRegionConfig: (
    countryCode: string,
    region: string,
    version: string | null,
  ) => PublishedRegionVersionEntry | null;
  getLatestVersion: (countryCode: string, region: string) => string | null;
}

export interface PublishedRegionMeta {
  isPublished: boolean;
  latestVersion: string | null;
}

let regionsConfigPathOverride: string | null | undefined = undefined;
let cachedDiskRegionsConfig: RawRegionsConfig | null = null;
let lastRegionsFilePath: string | null = null;
let lastRegionsFileMtimeMs: number | undefined = undefined;

let cachedEnvRegionsConfig: RawRegionsConfig | null = null;
let lastRegionsEnvRaw: string | undefined = undefined;

/**
 * Returns `true` when running inside Vercel Serverless or a production Next.js
 * build where the bundled `regions.json` module is immutable and runtime disk
 * polling should be skipped.
 */
export function isServerlessOrProduction(): boolean {
  return (
    process.env.VERCEL === '1' ||
    Boolean(process.env.VERCEL_ENV) ||
    process.env.NODE_ENV === 'production'
  );
}

/**
 * Overrides the disk config path in unit tests (`string`), disables disk reload
 * (`null`), or restores environment-based defaults (`undefined`).
 */
export function setRegionsConfigPathOverrideForTests(
  overridePath: string | null | undefined,
): void {
  regionsConfigPathOverride = overridePath;
  cachedDiskRegionsConfig = null;
  lastRegionsFilePath = null;
  lastRegionsFileMtimeMs = undefined;
}

export function clearRegionsEnvCacheForTests(): void {
  cachedEnvRegionsConfig = null;
  lastRegionsEnvRaw = undefined;
}

function parseRegionsConfigEnv(
  rawEnv: string,
  onWarn?: (message: string) => void,
): RawRegionsConfig | null {
  let payload = rawEnv.trim();
  if (!payload) return null;

  if (
    (payload.startsWith('"') && payload.endsWith('"')) ||
    (payload.startsWith("'") && payload.endsWith("'"))
  ) {
    payload = payload.slice(1, -1);
  }

  // Base64-encoded JSON objects start with "ey" ('{"') or "ew" ('{ ').
  if (payload.startsWith('ey') || payload.startsWith('ew')) {
    try {
      payload = Buffer.from(payload, 'base64').toString('utf-8');
    } catch {
      // Fall back to direct JSON parsing if base64 decode fails.
    }
  } else if (payload.startsWith('{\\"')) {
    payload = payload.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }

  try {
    const parsed = JSON.parse(payload) as RawRegionsConfig;
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray(parsed.countries)
    ) {
      return parsed;
    }
    onWarn?.(
      'REGIONS_CONFIG env var does not contain a valid countries array; falling back to bundled regions.json.',
    );
  } catch (err) {
    onWarn?.(
      `Failed to parse REGIONS_CONFIG env var; falling back to bundled regions.json: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  return null;
}

function resolveDiskRegionsConfigPath(): string | null {
  if (typeof regionsConfigPathOverride === 'string') {
    return fs.existsSync(regionsConfigPathOverride)
      ? regionsConfigPathOverride
      : null;
  }

  const candidates = [
    path.resolve(process.cwd(), 'config/regions.json'),
    path.resolve(process.cwd(), 'nextjs/config/regions.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore filesystem errors in restricted serverless runtimes.
    }
  }
  return null;
}

/**
 * Resolves the raw region catalog configuration cleanly for all runtimes:
 *
 * 1. Explicit test override path OR local `next dev` (`NODE_ENV === 'development'`)
 *    reloads `config/regions.json` via `mtimeMs` caching so edits take effect immediately.
 * 2. Optional `process.env.REGIONS_CONFIG` (raw or Base64 JSON) overrides the
 *    bundled config on Vercel without requiring a rebuild or filesystem writes.
 * 3. Production / Vercel Serverless / default test runs return the bundled ESM
 *    `config/regions.json` directly with zero `node:fs` syscalls.
 */
export function getRawRegionsConfig(opts?: {
  onWarn?: (message: string) => void;
}): RawRegionsConfig {
  const shouldUseDiskReload =
    typeof regionsConfigPathOverride === 'string' ||
    (regionsConfigPathOverride === undefined &&
      !isServerlessOrProduction() &&
      process.env.NODE_ENV === 'development');

  if (shouldUseDiskReload) {
    const filePath = resolveDiskRegionsConfigPath();
    if (filePath) {
      try {
        const stat = fs.statSync(filePath);
        if (
          cachedDiskRegionsConfig !== null &&
          lastRegionsFilePath === filePath &&
          lastRegionsFileMtimeMs === stat.mtimeMs
        ) {
          return cachedDiskRegionsConfig;
        }

        const parsed = JSON.parse(
          fs.readFileSync(filePath, 'utf-8'),
        ) as RawRegionsConfig;
        cachedDiskRegionsConfig = parsed;
        lastRegionsFilePath = filePath;
        lastRegionsFileMtimeMs = stat.mtimeMs;
        return parsed;
      } catch (err) {
        opts?.onWarn?.(
          `Failed to reload regions.json from disk (${filePath}), using fallback: ${err instanceof Error ? err.message : String(err)}`,
        );
        if (cachedDiskRegionsConfig !== null) {
          return cachedDiskRegionsConfig;
        }
      }
    }
  }

  const rawEnv = process.env.REGIONS_CONFIG?.trim();
  if (rawEnv) {
    if (lastRegionsEnvRaw !== rawEnv) {
      cachedEnvRegionsConfig = parseRegionsConfigEnv(rawEnv, opts?.onWarn);
      lastRegionsEnvRaw = rawEnv;
    }
    if (cachedEnvRegionsConfig !== null) {
      return cachedEnvRegionsConfig;
    }
  }

  return bundledRegionsConfig as RawRegionsConfig;
}

/**
 * Checks whether a region has a published (non-placeholder) GTFS SQLite build in
 * `GTFS_CATALOG`, checking both canonical (`eg_cairo`) and legacy short (`cairo`)
 * keys and resolving its latest version string.
 */
export function resolvePublishedRegionMeta(
  countryCode: string,
  regionIdLower: string,
  deps: PublishedRegionLookupDeps,
): PublishedRegionMeta {
  const ccUpper = countryCode.trim().toUpperCase();
  const ccPrefix = `${ccUpper.toLowerCase()}_`;
  const candidates = [regionIdLower];
  if (regionIdLower.startsWith(ccPrefix)) {
    const shortSlug = regionIdLower.slice(ccPrefix.length);
    if (shortSlug.length > 0) {
      candidates.push(shortSlug);
    }
  }

  for (const key of candidates) {
    const entry = deps.getRegionConfig(ccUpper, key, null);
    if (!entry) continue;

    const sha =
      typeof entry.sha256 === 'string'
        ? entry.sha256.trim().toLowerCase()
        : '';
    if (sha === 'placeholder') {
      continue;
    }

    return {
      isPublished: true,
      latestVersion: deps.getLatestVersion(ccUpper, key),
    };
  }

  return { isPublished: false, latestVersion: null };
}
