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
  const data = await wikiApiFetch<ApiResponse<GalactapediaArticle[]>>(
    `/api/v2/galactapedia/search`,
    { locale: 'en_EN' }
  );

  if (!data?.data) return [];

  const lowerQuery = query.toLowerCase();
  return data.data.filter(
    (a) =>
      a.title?.toLowerCase().includes(lowerQuery) ||
      a.content?.toLowerCase().includes(lowerQuery)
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

