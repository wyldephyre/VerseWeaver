import { NextResponse } from 'next/server';
import { getShips, getSystems, getFactions } from '@/lib/sc/api';
import {
  getAllVehicles,
  getAllStarSystems,
  getAllManufacturers,
  searchGalactapedia,
} from '@/lib/sc/wiki-api';
import * as fs from 'fs/promises';
import * as path from 'path';

export const dynamic = 'force-dynamic';

/**
 * Test all API sources at once
 * Calls the functions directly instead of via HTTP to avoid circular issues
 * Only available in development mode
 */
export async function GET() {
  // Gate test routes to development only
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }
  try {
    const results: Record<string, unknown> = {};
    
    // Test Official SC API
    try {
      const ships = await getShips();
      const systems = await getSystems();
      const factions = await getFactions();
      
      results.officialScApi = {
        success: true,
        ships: { count: ships.length, sample: ships.slice(0, 2) },
        systems: { count: systems.length, sample: systems.slice(0, 2) },
        factions: { count: factions.length, sample: factions.slice(0, 2) },
      };
    } catch (error) {
      results.officialScApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test Wiki API
    try {
      const vehicles = await getAllVehicles();
      const starSystems = await getAllStarSystems();
      const manufacturers = await getAllManufacturers();
      const lore = await searchGalactapedia('UEE');
      
      results.wikiApi = {
        success: true,
        vehicles: { count: vehicles.length, sample: vehicles.slice(0, 2) },
        starSystems: { count: starSystems.length, sample: starSystems.slice(0, 2) },
        manufacturers: { count: manufacturers.length, sample: manufacturers.slice(0, 2) },
        lore: { count: lore.length, sample: lore.slice(0, 2) },
      };
    } catch (error) {
      results.wikiApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test Tools API (starcitizen.tools)
    try {
      const TOOLS_BASE = 'https://starcitizen.tools';
      const actionParams = new URLSearchParams({
        action: 'query',
        format: 'json',
        list: 'search',
        srsearch: 'Hornet',
        srlimit: '3',
      });

      const actionResponse = await fetch(
        `${TOOLS_BASE}/api.php?${actionParams.toString()}`,
        {
          headers: { Accept: 'application/json' },
          next: { revalidate: 3600 },
        }
      );

      if (actionResponse.ok) {
        const data = await actionResponse.json();
        results.toolsApi = {
          success: true,
          searchResults: data.query?.search?.length || 0,
          sample: data.query?.search?.slice(0, 3),
        };
      } else {
        results.toolsApi = {
          success: false,
          status: actionResponse.status,
          error: 'Action API not accessible',
        };
      }
    } catch (error) {
      results.toolsApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Check cache
    try {
      const cacheDir = path.join(process.cwd(), 'data', 'cache');
      const metadataPath = path.join(cacheDir, '_metadata.json');
      const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf-8'));
      results.cache = {
        success: true,
        cacheExists: true,
        metadata,
      };
    } catch {
      results.cache = {
        success: true,
        cacheExists: false,
        message: 'Cache not built yet',
      };
    }

    const scApiSuccess = results.officialScApi && (results.officialScApi as { success: boolean }).success;
    const wikiApiSuccess = results.wikiApi && (results.wikiApi as { success: boolean }).success;
    const toolsApiSuccess = results.toolsApi && (results.toolsApi as { success: boolean }).success;
    const cacheExists = results.cache && (results.cache as { cacheExists?: boolean }).cacheExists === true;

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      api: 'All Star Citizen APIs',
      results,
      summary: {
        scApiWorking: scApiSuccess,
        wikiApiWorking: wikiApiSuccess,
        toolsApiWorking: toolsApiSuccess,
        cacheExists,
      },
    });
  } catch (error) {
    console.error('All APIs test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

