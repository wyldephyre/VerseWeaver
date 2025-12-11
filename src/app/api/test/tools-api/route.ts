import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const TOOLS_BASE = 'https://starcitizen.tools';

/**
 * Test starcitizen.tools MediaWiki API
 * This is a MediaWiki-based wiki, so we use the standard MediaWiki API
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

    console.log('Testing starcitizen.tools MediaWiki API...');

    // Test MediaWiki REST API
    try {
      const restResponse = await fetch(
        `${TOOLS_BASE}/api/rest_v1/page/html/Star_Citizen`,
        {
          headers: { Accept: 'text/html' },
          next: { revalidate: 3600 },
        }
      );

      if (restResponse.ok) {
        const html = await restResponse.text();
        results.restApi = {
          success: true,
          note: 'REST API accessible',
          pageLength: html.length,
          sample: html.substring(0, 200),
        };
      } else {
        results.restApi = {
          success: false,
          status: restResponse.status,
          error: 'REST API not accessible',
        };
      }
    } catch (error) {
      results.restApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test MediaWiki Action API
    try {
      const actionParams = new URLSearchParams({
        action: 'query',
        format: 'json',
        list: 'search',
        srsearch: 'Hornet',
        srlimit: '5',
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
        results.actionApi = {
          success: true,
          note: 'Action API accessible',
          searchResults: data.query?.search?.length || 0,
          sample: data.query?.search?.slice(0, 3).map((s: { title: string }) => ({
            title: s.title,
          })),
        };
      } else {
        results.actionApi = {
          success: false,
          status: actionResponse.status,
          error: 'Action API not accessible',
        };
      }
    } catch (error) {
      results.actionApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test Semantic MediaWiki (if available)
    try {
      const semanticParams = new URLSearchParams({
        action: 'ask',
        format: 'json',
        query: '[[Category:Vehicles]]|?Has name|limit=3',
      });

      const semanticResponse = await fetch(
        `${TOOLS_BASE}/api.php?${semanticParams.toString()}`,
        {
          headers: { Accept: 'application/json' },
          next: { revalidate: 3600 },
        }
      );

      if (semanticResponse.ok) {
        const data = await semanticResponse.json();
        results.semanticApi = {
          success: true,
          note: 'Semantic MediaWiki API accessible',
          data: data,
        };
      } else {
        results.semanticApi = {
          success: false,
          status: semanticResponse.status,
          note: 'Semantic API may require authentication or different query format',
        };
      }
    } catch (error) {
      results.semanticApi = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        note: 'Semantic API may not be available',
      };
    }

    return NextResponse.json({
      success: true,
      api: 'starcitizen.tools MediaWiki API',
      baseUrl: TOOLS_BASE,
      results,
    });
  } catch (error) {
    console.error('Tools API test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

