import fs from "node:fs";
import path from "node:path";

/**
 * GTFS Regional Configuration Resolver
 * Resolves the centralized `GTFS_CATALOG` Map from the master
 * `airflow/config/GTFS_CATALOG.json` file (when available in the monorepo)
 * merged with `process.env.GTFS_CATALOG` (for serverless/production deployments).
 * Enforces explicit `country`, `region`, and `version` lookup (`json[country][regions][region][version]`).
 * Zero default values are used.
 */

export interface PatchInfo {
  fromVersion: string;
  toVersion: string;
  cdnUrl: string;
  sizeBytes: number;
  sha256: string;
  hmac: string;
  targetDbSha256: string;
}

export interface RegionVersionConfig {
  sizeBytes: number;
  sha256: string;
  DEK?: string;
  cdnUrl: string;
  contentHash?: string;
  patches?: PatchInfo[];
}

export interface RegionVersionsMap {
  [version: string]: RegionVersionConfig;
}

export interface CountryConfig {
  name?: string;
  regions?: {
    [regionName: string]: RegionVersionsMap;
  };
}

export interface GtfsCatalogMap {
  [countryCode: string]: CountryConfig;
}

let cachedCatalog: GtfsCatalogMap | null = null;
let lastCatalogString: string | undefined = undefined;
let lastCatalogFileMtimeMs: number | undefined = undefined;

function resolveMasterCatalogFilePath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "../airflow/config/GTFS_CATALOG.json"),
    path.resolve(process.cwd(), "airflow/config/GTFS_CATALOG.json"),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore filesystem errors in restricted runtimes
    }
  }
  return null;
}

function parseCatalogString(raw: string): GtfsCatalogMap {
  let jsonToParse = raw.trim();
  if (!jsonToParse) {
    return {};
  }

  // Strip outer quotes if Vercel retained them literally
  if (
    (jsonToParse.startsWith('"') && jsonToParse.endsWith('"')) ||
    (jsonToParse.startsWith("'") && jsonToParse.endsWith("'"))
  ) {
    jsonToParse = jsonToParse.slice(1, -1);
  }

  // 1. Base64 encoded JSON objects always start with "ey" (Base64 for '{"') or "ew" (for '{ ')
  if (jsonToParse.startsWith("ey") || jsonToParse.startsWith("ew")) {
    try {
      jsonToParse = Buffer.from(jsonToParse, "base64").toString("utf-8");
    } catch {
      // Fallback if base64 decoding fails
    }
  } else if (jsonToParse.startsWith('{\\"')) {
    // 2. Fallback for raw JSON strings with escaped quotes
    jsonToParse = jsonToParse.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }

  try {
    const parsed = JSON.parse(jsonToParse);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as GtfsCatalogMap;
    }
  } catch (err) {
    console.warn("Failed to parse GTFS_CATALOG JSON string:", err);
  }
  return {};
}

function mergeCatalogMaps(
  baseCatalog: GtfsCatalogMap,
  overrideCatalog: GtfsCatalogMap,
): GtfsCatalogMap {
  const merged: GtfsCatalogMap = { ...baseCatalog };
  for (const [countryCode, countryCfg] of Object.entries(overrideCatalog)) {
    const existingCountry = merged[countryCode];
    if (!existingCountry) {
      merged[countryCode] = countryCfg;
      continue;
    }
    const mergedRegions: Record<string, RegionVersionsMap> = {
      ...(existingCountry.regions || {}),
    };
    for (const [regionKey, regionVersions] of Object.entries(
      countryCfg.regions || {},
    )) {
      mergedRegions[regionKey] = {
        ...(mergedRegions[regionKey] || {}),
        ...regionVersions,
      };
    }
    merged[countryCode] = {
      ...existingCountry,
      ...countryCfg,
      regions: mergedRegions,
    };
  }
  return merged;
}

/**
 * Parses `airflow/config/GTFS_CATALOG.json` (on disk) merged with `process.env.GTFS_CATALOG`
 * safely with in-memory caching invalidated by either env changes or file mtime changes.
 */
export function getCatalogMap(): GtfsCatalogMap {
  const currentEnvString = process.env.GTFS_CATALOG;
  const masterFilePath = resolveMasterCatalogFilePath();
  let currentFileMtimeMs: number | undefined = undefined;
  if (masterFilePath) {
    try {
      currentFileMtimeMs = fs.statSync(masterFilePath).mtimeMs;
    } catch {
      currentFileMtimeMs = undefined;
    }
  }

  if (
    cachedCatalog !== null &&
    lastCatalogString === currentEnvString &&
    lastCatalogFileMtimeMs === currentFileMtimeMs
  ) {
    return cachedCatalog;
  }

  const envCatalog = currentEnvString
    ? parseCatalogString(currentEnvString)
    : {};

  let fileCatalog: GtfsCatalogMap = {};
  if (masterFilePath) {
    try {
      const rawFile = fs.readFileSync(masterFilePath, "utf-8");
      fileCatalog = parseCatalogString(rawFile);
    } catch (err) {
      console.warn("Failed to read master GTFS_CATALOG.json from disk:", err);
    }
  }

  // Master GTFS_CATALOG.json on disk takes precedence over stale .env snapshots in dev/local runs,
  // while unit tests overriding process.env.GTFS_CATALOG take precedence in test mode.
  cachedCatalog =
    process.env.NODE_ENV === "test"
      ? mergeCatalogMaps(fileCatalog, envCatalog)
      : mergeCatalogMaps(envCatalog, fileCatalog);
  lastCatalogString = currentEnvString;
  lastCatalogFileMtimeMs = currentFileMtimeMs;

  return cachedCatalog;
}

export function getRegionConfig(
  countryCode: string,
  region: string,
  version: string | null,
): RegionVersionConfig | null {
  const catalog = getCatalogMap();
  const regionConfig = catalog[countryCode]?.regions?.[region];
  if (!regionConfig) {
    return null;
  }

  if (version !== null) {
    return regionConfig[version.toString()];
  }

  // Fallback to the latest available version
  const latestVersion = Object.keys(regionConfig)
    .sort((a, b) => compareSemVer(b, a))[0];

  return latestVersion !== undefined
    ? regionConfig[latestVersion.toString()]
    : null;
}

export function compareSemVer(v1: string, v2: string): number {
  const p1 = v1.split('.').map(Number);
  const p2 = v2.split('.').map(Number);
  for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
    const n1 = p1[i] || 0;
    const n2 = p2[i] || 0;
    if (n1 > n2) return 1;
    if (n1 < n2) return -1;
  }
  return 0;
}

/**
 * Get the latest version number for a region.
 */
export function getLatestVersion(
  countryCode: string,
  region: string,
): string | null {
  const catalog = getCatalogMap();
  const regionConfig = catalog[countryCode]?.regions?.[region];
  if (!regionConfig) return null;

  const versions = Object.keys(regionConfig)
    .sort((a, b) => compareSemVer(b, a));

  return versions.length > 0 ? versions[0] : null;
}

/**
 * Compute the patch chain from a user's current version to the latest.
 *
 * Returns null if no patch chain is available (user must full re-download).
 * Returns an empty array if the user is already on the latest version.
 */
export function getPatchChain(
  countryCode: string,
  region: string,
  currentVersion: string,
): PatchInfo[] | null {
  const catalog = getCatalogMap();
  const regionConfig = catalog[countryCode]?.regions?.[region];
  if (!regionConfig) return null;

  const latestVersion = getLatestVersion(countryCode, region);
  if (latestVersion === null) return null;

  // Already on latest
  if (compareSemVer(currentVersion, latestVersion) >= 0) return [];

  // Check if major or minor versions differ
  const [currMajor = "0", currMinor = "0"] = currentVersion.split(".");
  const [latMajor = "0", latMinor = "0"] = latestVersion.split(".");
  if (currMajor !== latMajor || currMinor !== latMinor) {
    return null; // Force full download for major/minor jumps
  }

  // Collect all available patches across all version entries
  const allPatches: PatchInfo[] = [];
  for (const versionData of Object.values(regionConfig)) {
    if (typeof versionData === "object" && versionData !== null && "patches" in versionData) {
      const patches = (versionData as RegionVersionConfig).patches;
      if (patches) {
        allPatches.push(...patches);
      }
    }
  }

  // Build the chain: currentVersion → ... → latestVersion
  const chain: PatchInfo[] = [];
  let version = currentVersion;

  while (compareSemVer(version, latestVersion) < 0) {
    const nextPatch = allPatches.find((p) => p.fromVersion === version);
    if (!nextPatch) {
      // Gap in the chain — user must full re-download
      return null;
    }
    chain.push(nextPatch);
    version = nextPatch.toVersion;
  }

  if (chain.length > 4) {
    return null;
  }

  return chain;
}
