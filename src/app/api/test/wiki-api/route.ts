import { NextResponse } from 'next/server';
import {
  getAllVehicles,
  getAllStarSystems,
  getAllCelestialObjects,
  getAllManufacturers,
  searchGalactapedia,
  unifiedSearch,
} from '@/lib/sc/wiki-api';

export const dynamic = 'force-dynamic';

/**
 * Test Wiki API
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

    // Test Wiki API
    console.log('Testing Star Citizen Wiki API...');

    // Test vehicles
    try {
      const vehicles = await getAllVehicles();
      results.vehicles = {
        success: true,
        count: vehicles.length,
        sample: vehicles.slice(0, 3).map(v => ({
          name: v.name,
          manufacturer: v.manufacturer?.name,
          focus: v.focus,
        })),
      };
    } catch (error) {
      results.vehicles = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test star systems
    try {
      const systems = await getAllStarSystems();
      results.starSystems = {
        success: true,
        count: systems.length,
        sample: systems.slice(0, 3).map(s => ({
          name: s.name,
          code: s.code,
          type: s.type,
        })),
      };
    } catch (error) {
      results.starSystems = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test celestial objects
    try {
      const objects = await getAllCelestialObjects();
      results.celestialObjects = {
        success: true,
        count: objects.length,
        sample: objects.slice(0, 3).map(o => ({
          name: o.name,
          type: o.type,
          parent_name: o.parent_name,
        })),
      };
    } catch (error) {
      results.celestialObjects = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test manufacturers
    try {
      const manufacturers = await getAllManufacturers();
      results.manufacturers = {
        success: true,
        count: manufacturers.length,
        sample: manufacturers.slice(0, 3).map(m => ({
          name: m.name,
          code: m.code,
        })),
      };
    } catch (error) {
      results.manufacturers = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test Galactapedia search
    try {
      const lore = await searchGalactapedia('UEE');
      results.galactapedia = {
        success: true,
        count: lore.length,
        sample: lore.slice(0, 3).map(l => ({
          title: l.title,
          excerpt: l.excerpt?.substring(0, 100),
        })),
      };
    } catch (error) {
      results.galactapedia = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test unified search
    try {
      const searchResults = await unifiedSearch('Hornet');
      results.unifiedSearch = {
        success: true,
        count: searchResults.length,
        sample: searchResults.slice(0, 5).map(r => ({
          type: r.type,
          name: r.name,
          description: r.description?.substring(0, 100),
        })),
      };
    } catch (error) {
      results.unifiedSearch = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    return NextResponse.json({
      success: true,
      api: 'Star Citizen Wiki API (api.star-citizen.wiki)',
      results,
    });
  } catch (error) {
    console.error('Wiki API test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

