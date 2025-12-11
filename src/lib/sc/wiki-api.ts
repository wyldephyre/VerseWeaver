/**
 * STAR CITIZEN WIKI API CLIENT
 * Docs: https://docs.star-citizen.wiki/
 */

import type {
  WikiVehicle,
  WikiManufacturer,
  GalactapediaArticle,
  GalactapediaCategory,
  StarSystem,
  CelestialObject,
  WikiItem,
  CommLink,
  UnifiedSearchResult,
  ApiResponse,
} from '@/types/star-citizen-wiki';

const SC_WIKI_BASE = 'https://api.star-citizen.wiki';
const API_TOKEN = process.env.SC_WIKI_API_TOKEN;

interface WikiApiOptions {
  locale?: 'en_EN' | 'de_DE';
  include?: string[];
  limit?: number;
  page?: number;
  query?: string; // For search endpoints
}

async function wikiApiFetch<T>(
  endpoint: string,
  options: WikiApiOptions = {}
): Promise<T | null> {
  try {
    const params = new URLSearchParams();

    if (options.locale) params.set('locale', options.locale);
    if (options.include?.length) params.set('include', options.include.join(','));
    if (options.limit) params.set('limit', options.limit.toString());
    if (options.page) params.set('page', options.page.toString());
    if (options.query) params.set('q', options.query); // Use 'q' as the query parameter name

    const queryString = params.toString();
    const url = `${SC_WIKI_BASE}${endpoint}${queryString ? '?' + queryString : ''}`;

    const headers: HeadersInit = {
      'Accept': 'application/json',
    };

    if (API_TOKEN) {
      headers['Authorization'] = `Bearer ${API_TOKEN}`;
    }

    const response = await fetch(url, {
      headers,
      next: { revalidate: 3600 }, // Cache 1 hour
    });

    if (!response.ok) {
      console.error(`Wiki API error: ${response.status} - ${endpoint}`);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('Wiki API fetch error:', error);
    return null;
  }
}

// ============================================
// VEHICLES
// ============================================

export async function getAllVehicles(): Promise<WikiVehicle[]> {
  const data = await wikiApiFetch<ApiResponse<WikiVehicle[]>>('/api/v2/vehicles', {
    locale: 'en_EN',
    limit: 500,
  });
  return data?.data || [];
}

export async function getVehicle(
  nameOrSlug: string,
  includeComponents = false
): Promise<WikiVehicle | null> {
  const options: WikiApiOptions = { locale: 'en_EN' };
  if (includeComponents) {
    options.include = ['components'];
  }

  const data = await wikiApiFetch<ApiResponse<WikiVehicle>>(
    `/api/v2/vehicles/${encodeURIComponent(nameOrSlug)}`,
    options
  );
  return data?.data || null;
}

// ============================================
// MANUFACTURERS
// ============================================

export async function getAllManufacturers(): Promise<WikiManufacturer[]> {
  const data = await wikiApiFetch<ApiResponse<WikiManufacturer[]>>(
    '/api/v2/manufacturers',
    { locale: 'en_EN' }
  );
  return data?.data || [];
}

// ============================================
// GALACTAPEDIA (LORE)
// ============================================

export async function getGalactapediaCategories(): Promise<GalactapediaCategory[]> {
  const data = await wikiApiFetch<ApiResponse<GalactapediaCategory[]>>(
    '/api/v2/galactapedia/categories',
    { locale: 'en_EN' }
  );
  return data?.data || [];
}

export async function getGalactapediaByCategory(
  categorySlug: string
): Promise<GalactapediaArticle[]> {
  const data = await wikiApiFetch<ApiResponse<GalactapediaArticle[]>>(
    `/api/v2/galactapedia/categories/${encodeURIComponent(categorySlug)}`,
    { locale: 'en_EN', limit: 100 }
  );
  return data?.data || [];
}

export async function searchGalactapedia(query: string): Promise<GalactapediaArticle[]> {
  // Try with 'q' parameter first (most common REST API pattern)
  let data = await wikiApiFetch<ApiResponse<GalactapediaArticle[]>>(
    `/api/v2/galactapedia/search`,
    { locale: 'en_EN', query }
  );

  // If that returned null or empty, try with 'query' parameter name
  if (!data?.data || data.data.length === 0) {
    // Manually construct the URL with 'query' parameter
    try {
      const params = new URLSearchParams();
      params.set('locale', 'en_EN');
      params.set('query', query);
      
      const url = `${SC_WIKI_BASE}/api/v2/galactapedia/search?${params.toString()}`;
      const headers: HeadersInit = {
        'Accept': 'application/json',
      };
      
      if (API_TOKEN) {
        headers['Authorization'] = `Bearer ${API_TOKEN}`;
      }
      
      const response = await fetch(url, {
        headers,
        next: { revalidate: 3600 },
      });
      
      if (response.ok) {
        const responseData = await response.json() as ApiResponse<GalactapediaArticle[]>;
        if (responseData?.data) {
          data = responseData;
        }
      }
    } catch (error) {
      // Fall through to client-side filtering
      console.warn('Search with query parameter failed, falling back to client-side filtering:', error);
    }
  }

  // If still no data, try without query parameter (get all and filter client-side as fallback)
  if (!data?.data) {
    data = await wikiApiFetch<ApiResponse<GalactapediaArticle[]>>(
      `/api/v2/galactapedia/search`,
      { locale: 'en_EN' }
    );
  }

  if (!data?.data) return [];

  // Filter results client-side to ensure we only return relevant articles
  const lowerQuery = query.toLowerCase();
  return data.data.filter(
    (a) =>
      a.title?.toLowerCase().includes(lowerQuery) ||
      a.content?.toLowerCase().includes(lowerQuery) ||
      a.excerpt?.toLowerCase().includes(lowerQuery)
  );
}

// ============================================
// STARMAP
// ============================================

export async function getAllStarSystems(): Promise<StarSystem[]> {
  const data = await wikiApiFetch<ApiResponse<StarSystem[]>>('/api/v2/starmap/starsystems', {
    locale: 'en_EN',
  });
  return data?.data || [];
}

export async function getAllCelestialObjects(): Promise<CelestialObject[]> {
  const data = await wikiApiFetch<ApiResponse<CelestialObject[]>>(
    '/api/v2/starmap/celestial-objects',
    { locale: 'en_EN', limit: 1000 }
  );
  return data?.data || [];
}

// ============================================
// ITEMS
// ============================================

export async function getItems(type?: string): Promise<WikiItem[]> {
  const options: WikiApiOptions = { locale: 'en_EN' };
  if (type) {
    options.include = [type];
  }

  const data = await wikiApiFetch<ApiResponse<WikiItem[]>>('/api/v2/items', options);
  return data?.data || [];
}

// ============================================
// COMM-LINKS
// ============================================

export async function getCommLinks(category?: string): Promise<CommLink[]> {
  const options: WikiApiOptions = { locale: 'en_EN' };
  if (category) {
    options.include = [category];
  }

  const data = await wikiApiFetch<ApiResponse<CommLink[]>>('/api/v2/comm-links', options);
  return data?.data || [];
}

// ============================================
// UNIFIED SEARCH
// ============================================

export async function unifiedSearch(query: string): Promise<UnifiedSearchResult[]> {
  const results: UnifiedSearchResult[] = [];

  const [vehicles, celestial, lore, manufacturers] = await Promise.all([
    getAllVehicles(),
    getAllCelestialObjects(),
    searchGalactapedia(query),
    getAllManufacturers(),
  ]);

  const lowerQuery = query.toLowerCase();

  // Vehicles
  vehicles
    .filter((v) => v.name?.toLowerCase().includes(lowerQuery))
    .slice(0, 5)
    .forEach((v) => {
      results.push({
        type: 'vehicle',
        id: v.uuid,
        name: v.name,
        description: `${v.manufacturer?.name} ${v.focus || 'ship'}`,
        data: v,
      });
    });

  // Locations
  celestial
    .filter((c) => c.name?.toLowerCase().includes(lowerQuery))
    .slice(0, 5)
    .forEach((c) => {
      results.push({
        type: 'location',
        id: c.id,
        name: c.name,
        description: `${c.type} - ${c.affiliation || 'Unknown'}`,
        data: c,
      });
    });

  // Lore
  lore.slice(0, 5).forEach((l) => {
    results.push({
      type: 'lore',
      id: l.id,
      name: l.title,
      description: l.excerpt,
      data: l,
    });
  });

  // Manufacturers
  manufacturers
    .filter((m) => m.name?.toLowerCase().includes(lowerQuery))
    .slice(0, 3)
    .forEach((m) => {
      results.push({
        type: 'manufacturer',
        id: m.uuid,
        name: m.name,
        description: m.description,
        data: m,
      });
    });

  return results;
}

// ============================================
// MEDIAWIKI API (starcitizen.tools)
// ============================================

/**
 * Search MediaWiki API for Star Citizen articles
 * Follows MediaWiki API Etiquette: https://www.mediawiki.org/wiki/API:Etiquette
 */
export async function searchMediaWiki(query: string, limit: number = 50): Promise<Array<{
  pageid: number;
  title: string;
  snippet: string;
  url: string;
}>> {
  try {
    // Follow MediaWiki API Etiquette:
    // 1. Use descriptive User-Agent with contact info
    // 2. Use GET requests (cacheable)
    // 3. Use JSON format
    // 4. Use maxlag for non-interactive tasks
    // 5. Make requests in series (already handled by await)
    
    const params = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: limit.toString(),
      format: 'json',
      maxlag: '2', // Non-interactive task, be nice to servers
    });

    const url = `https://starcitizen.tools/api.php?${params.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET', // Use GET for read requests (cacheable)
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip', // Reduce bandwidth usage
        'User-Agent': 'Verseweaver/1.0 (https://github.com/WPMG99/VerseWeaver) StarCitizenLoreCache/1.0',
        // Api-User-Agent header for browser-based JS (if User-Agent can't be modified)
        'Api-User-Agent': 'Verseweaver/1.0 (https://github.com/WPMG99/VerseWeaver)',
      },
      next: { revalidate: 3600 }, // Cache for 1 hour
    });
    
    if (!response.ok) {
      // Handle rate limiting (429 status)
      if (response.status === 429) {
        console.warn('MediaWiki API rate limited, waiting before retry...');
        await new Promise((r) => setTimeout(r, 5000)); // Wait 5 seconds
        // Could implement exponential backoff here if needed
        return []; // Return empty for now, retry logic can be added
      }
      console.error(`MediaWiki API error: ${response.status} - ${url}`);
      return [];
    }
    
    const data = await response.json();
    if (!data?.query?.search) return [];
    
    return data.query.search.map((result: any) => ({
      pageid: result.pageid,
      title: result.title,
      snippet: result.snippet,
      url: `https://starcitizen.tools/wiki/${encodeURIComponent(result.title)}`,
    }));
  } catch (error) {
    console.error('MediaWiki search error:', error);
    return [];
  }
}

