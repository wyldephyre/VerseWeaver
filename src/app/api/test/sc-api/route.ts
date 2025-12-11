import { NextResponse } from 'next/server';
import { getShips, getSystems, getFactions, getCitizen } from '@/lib/sc/api';

export const dynamic = 'force-dynamic';

/**
 * Test Official SC API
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
    console.log('Testing Official SC API...');
    
    // Test ships
    try {
      const ships = await getShips();
      results.ships = {
        success: true,
        count: ships.length,
        sample: ships.slice(0, 3).map(s => ({
          name: s.name,
          manufacturer: s.manufacturer,
          focus: s.focus,
        })),
      };
    } catch (error) {
      results.ships = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test systems
    try {
      const systems = await getSystems();
      results.systems = {
        success: true,
        count: systems.length,
        sample: systems.slice(0, 3).map(s => ({
          name: s.name,
          type: s.type,
          affiliation: s.affiliation,
        })),
      };
    } catch (error) {
      results.systems = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test factions
    try {
      const factions = await getFactions();
      results.factions = {
        success: true,
        count: factions.length,
        sample: factions.slice(0, 3).map(f => ({
          name: f.name,
          code: f.code,
          color: f.color,
        })),
      };
    } catch (error) {
      results.factions = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test citizen lookup (optional - might fail without valid handle)
    try {
      const citizen = await getCitizen('test-handle');
      results.citizen = {
        success: true,
        note: 'API works (test handle may not exist)',
        data: citizen,
      };
    } catch (error) {
      results.citizen = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        note: 'This is expected if test handle does not exist',
      };
    }

    return NextResponse.json({
      success: true,
      api: 'Official Star Citizen API (starcitizen-api.com)',
      results,
    });
  } catch (error) {
    console.error('SC API test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

