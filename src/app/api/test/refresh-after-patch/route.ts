import { NextResponse } from 'next/server';
import { buildFullCache } from '@/lib/sc/lore-cache';
import { fetchLatestPatchVersion, comparePatchVersions } from '@/lib/sc/patch-tracker';
import { validateEndpoints } from '@/lib/sc/endpoint-validator';
import * as fs from 'fs/promises';
import * as path from 'path';

export const dynamic = 'force-dynamic';

const CACHE_DIR = path.join(process.cwd(), 'data', 'cache');
const METADATA_FILE = path.join(CACHE_DIR, '_metadata.json');

// Gate test routes to development only
function checkEnvironment() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }
  return null;
}

/**
 * Refresh cache after patch
 * Fetches latest patch version, validates endpoints, and rebuilds cache
 * Only available in development mode
 */
export async function POST() {
  const envCheck = checkEnvironment();
  if (envCheck) return envCheck;
  try {
    console.log('Starting refresh after patch...');

    // Step 1: Fetch latest patch version from RSI
    console.log('Fetching latest patch version...');
    const latestPatch = await fetchLatestPatchVersion();
    
    if (!latestPatch) {
      return NextResponse.json(
        {
          success: false,
          error: 'Could not fetch patch version from RSI website',
        },
        { status: 500 }
      );
    }

    // Step 2: Check current cache version
    let currentPatchVersion: string | undefined;
    try {
      const metadataContent = await fs.readFile(METADATA_FILE, 'utf-8');
      const metadata = JSON.parse(metadataContent);
      currentPatchVersion = metadata.patchVersion;
    } catch {
      // No existing cache
    }

    // Step 3: Compare versions
    const versionComparison = currentPatchVersion
      ? comparePatchVersions(currentPatchVersion, latestPatch.version)
      : -1; // No cache = outdated

    if (versionComparison === 0) {
      return NextResponse.json({
        success: true,
        message: 'Cache is already up to date',
        currentVersion: currentPatchVersion,
        latestVersion: latestPatch.version,
        action: 'no_refresh_needed',
      });
    }

    // Step 4: Validate all endpoints
    console.log('Validating endpoints...');
    const validationResult = await validateEndpoints();
    console.log('Validation result:', validationResult);

    // Step 5: Rebuild cache with working endpoints
    console.log('Rebuilding cache...');
    const metadata = await buildFullCache();

    // Step 6: Verify patch version was updated
    const updatedMetadata = await fs.readFile(METADATA_FILE, 'utf-8').then(c => JSON.parse(c));
    const patchUpdated = updatedMetadata.patchVersion === latestPatch.version;

    return NextResponse.json({
      success: true,
      message: 'Cache refreshed successfully',
      previousVersion: currentPatchVersion || 'None',
      newVersion: latestPatch.version,
      patchDate: latestPatch.date,
      endpointStatus: validationResult.status,
      workingEndpoints: Object.entries(validationResult.status)
        .filter(([_, works]) => works)
        .map(([name]) => name),
      cacheMetadata: {
        ships: metadata.counts.ships,
        locations: metadata.counts.locations,
        manufacturers: metadata.counts.manufacturers,
        lore: metadata.counts.lore,
      },
      patchUpdated,
    });
  } catch (error) {
    console.error('Refresh after patch error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * GET: Check if refresh is needed
 * Only available in development mode
 */
export async function GET() {
  const envCheck = checkEnvironment();
  if (envCheck) return envCheck;
  
  try {
    // Fetch latest patch version
    const latestPatch = await fetchLatestPatchVersion();
    
    // Read current cache metadata
    let currentMetadata: any = null;
    try {
      const content = await fs.readFile(METADATA_FILE, 'utf-8');
      currentMetadata = JSON.parse(content);
    } catch {
      // No cache exists
    }

    const needsRefresh = !currentMetadata || 
      !currentMetadata.patchVersion ||
      (latestPatch && comparePatchVersions(currentMetadata.patchVersion, latestPatch.version) < 0);

    return NextResponse.json({
      success: true,
      needsRefresh,
      currentVersion: currentMetadata?.patchVersion || null,
      latestVersion: latestPatch?.version || null,
      lastUpdated: currentMetadata?.lastUpdated || null,
      endpointStatus: currentMetadata?.endpointStatus ? {
        ships: currentMetadata.endpointStatus.ships || false,
        locations: currentMetadata.endpointStatus.locations || false,
        manufacturers: currentMetadata.endpointStatus.manufacturers || false,
        lore: currentMetadata.endpointStatus.lore || false,
        scApiShips: currentMetadata.endpointStatus.scApiShips || false,
        scApiSystems: currentMetadata.endpointStatus.scApiSystems || false,
        scApiFactions: currentMetadata.endpointStatus.scApiFactions || false,
      } : null,
    });
  } catch (error) {
    console.error('Check refresh status error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
