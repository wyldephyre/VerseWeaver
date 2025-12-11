/**
 * STAR CITIZEN LORE CACHE
 * Pre-fetches ALL SC data locally for instant AI access
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as WikiApi from './wiki-api';

const CACHE_DIR = path.join(process.cwd(), 'data', 'cache');

import type { EndpointStatus } from './endpoint-validator';

interface CacheMetadata {
  lastUpdated: string;
  version: string;
  patchVersion?: string; // e.g., "3.23.0"
  patchDate?: string; // Date of patch
  lastValidated?: string; // Last endpoint validation date
  endpointStatus?: EndpointStatus; // Which endpoints work
  counts: {
    ships: number;
    locations: number;
    factions: number;
    manufacturers: number;
    lore: number;
  };
}

// ============================================
// CACHE WRITERS
// ============================================

async function ensureCacheDir(): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
}

async function writeCache(filename: string, data: unknown): Promise<void> {
  await ensureCacheDir();
  const filepath = path.join(CACHE_DIR, filename);
  await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  console.log(`✓ Cached: ${filename}`);
}

async function cacheShips(): Promise<number> {
  console.log('Fetching ships...');
  const ships = await WikiApi.getAllVehicles();

  const organized = {
    all: ships,
    byManufacturer: {} as Record<string, typeof ships>,
    nameIndex: {} as Record<string, (typeof ships)[0]>,
  };

  ships.forEach((ship) => {
    const mfr = ship.manufacturer?.code || 'UNKNOWN';
    if (!organized.byManufacturer[mfr]) organized.byManufacturer[mfr] = [];
    organized.byManufacturer[mfr].push(ship);

    organized.nameIndex[ship.name.toLowerCase()] = ship;
    if (ship.slug) organized.nameIndex[ship.slug.toLowerCase()] = ship;
  });

  await writeCache('ships.json', organized);
  return ships.length;
}

async function cacheLocations(): Promise<number> {
  console.log('Fetching locations...');

  const [systems, objects] = await Promise.all([
    WikiApi.getAllStarSystems(),
    WikiApi.getAllCelestialObjects(),
  ]);

  const organized = {
    systems,
    objects,
    nameIndex: {} as Record<string, typeof systems[0] | typeof objects[0]>,
  };

  systems.forEach((sys) => {
    organized.nameIndex[sys.name.toLowerCase()] = sys;
  });

  objects.forEach((obj) => {
    organized.nameIndex[obj.name.toLowerCase()] = obj;
  });

  await writeCache('locations.json', organized);
  return systems.length + objects.length;
}

async function cacheManufacturers(): Promise<number> {
  console.log('Fetching manufacturers...');
  const manufacturers = await WikiApi.getAllManufacturers();

  const organized = {
    all: manufacturers,
    byCode: {} as Record<string, (typeof manufacturers)[0]>,
  };

  manufacturers.forEach((mfr) => {
    organized.byCode[mfr.code] = mfr;
  });

  await writeCache('manufacturers.json', organized);
  return manufacturers.length;
}

async function cacheLore(): Promise<number> {
  console.log('Fetching Galactapedia lore...');
  
  type GalactapediaArticle = Awaited<ReturnType<typeof WikiApi.searchGalactapedia>>[0];
  const articles: GalactapediaArticle[] = [];
  const seenTitles = new Set<string>();

  // Method 1: Try search-based approach (more reliable than categories)
  const searchQueries = [
    'UEE', 'Vanduul', 'Banu', 'Xi\'An', 'Terra', 'Earth', 
    'Stanton', 'Crusader', 'Hurston', 'MicroTech', 'ArcCorp',
    'Roberts Space Industries', 'Aegis', 'Anvil', 'Drake',
    'Origin', 'MISC', 'Crusader Industries', 'Racing',
    'Pirates', 'Outlaws', 'Navy', 'Marines', 'Advocacy',
    'Messer', 'Terraforming', 'Jump Point', 'Quantum Drive',
    'Banu Protectorate', 'Xi\'An Empire', 'Vanduul Clan',
    'United Planets of Earth', 'Colonization', 'First Contact'
  ];

  console.log('Using search-based approach to fetch lore articles...');
  for (const query of searchQueries) {
    try {
      const results = await WikiApi.searchGalactapedia(query);
      let added = 0;
      for (const article of results) {
        if (article.title && !seenTitles.has(article.title.toLowerCase())) {
          articles.push(article);
          seenTitles.add(article.title.toLowerCase());
          added++;
        }
      }
      if (added > 0) {
        console.log(`  ✓ Found ${added} articles for "${query}"`);
      }
      await new Promise((r) => setTimeout(r, 200)); // Rate limit protection
    } catch (error) {
      console.warn(`  ✗ Failed to search for "${query}":`, error instanceof Error ? error.message : 'Unknown error');
    }
  }

  // Method 2: Try categories if search didn't work or returned few results
  if (articles.length < 10) {
    console.log('Search returned few results, trying categories...');
    try {
      const categories = await WikiApi.getGalactapediaCategories();
      const priorityCategories = [
        'people',
        'organizations',
        'locations',
        'events',
        'ships',
        'technology',
        'species',
        'history',
      ];

      for (const cat of priorityCategories) {
        try {
          const catArticles = await WikiApi.getGalactapediaByCategory(cat);
          let added = 0;
          for (const article of catArticles) {
            if (article.title && !seenTitles.has(article.title.toLowerCase())) {
              articles.push(article);
              seenTitles.add(article.title.toLowerCase());
              added++;
            }
          }
          if (added > 0) {
            console.log(`  ✓ Found ${added} articles in category "${cat}"`);
          }
          await new Promise((r) => setTimeout(r, 200)); // Rate limit protection
        } catch (error) {
          console.warn(`  ✗ Failed to fetch category ${cat}:`, error instanceof Error ? error.message : 'Unknown error');
        }
      }
    } catch (error) {
      console.warn('Failed to fetch categories:', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  // Method 3: MediaWiki API fallback (follows MediaWiki API Etiquette)
  if (articles.length < 50) {
    console.log('Trying MediaWiki API fallback to get more articles...');
    try {
      const { searchMediaWiki } = await import('./wiki-api');
      
      // Follow MediaWiki etiquette: make requests in series with delays
      const wikiQueries = [
        'Star Citizen',
        'UEE',
        'Stanton system',
        'Crusader',
        'Hurston',
        'MicroTech',
        'ArcCorp',
        'Roberts Space Industries',
        'Aegis Dynamics',
        'Anvil Aerospace'
      ];
      
      const wikiArticles: any[] = [];
      
      for (const query of wikiQueries) {
        try {
          const results = await searchMediaWiki(query, 20); // Limit per query
          wikiArticles.push(...results);
          
          // Rate limiting: wait between requests (MediaWiki etiquette)
          // 500ms delay between requests to be respectful
          await new Promise((r) => setTimeout(r, 500));
        } catch (error) {
          console.warn(`  ✗ MediaWiki search failed for "${query}":`, error instanceof Error ? error.message : 'Unknown error');
        }
      }
      
      // Deduplicate by title and add to articles
      let added = 0;
      for (const wiki of wikiArticles) {
        if (wiki.title && !seenTitles.has(wiki.title.toLowerCase())) {
          articles.push({
            id: wiki.pageid?.toString() || wiki.title,
            title: wiki.title,
            excerpt: wiki.snippet || '',
            content: wiki.snippet || '',
            url: wiki.url || '',
          } as GalactapediaArticle);
          seenTitles.add(wiki.title.toLowerCase());
          added++;
        }
      }
      
      if (added > 0) {
        console.log(`  ✓ Found ${added} additional articles from MediaWiki`);
      }
    } catch (error) {
      console.warn('MediaWiki fallback failed:', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  const organized = {
    categories: [] as Awaited<ReturnType<typeof WikiApi.getGalactapediaCategories>>,
    articles,
    titleIndex: {} as Record<string, GalactapediaArticle>,
  };

  articles.forEach((article) => {
    if (article.title) {
      organized.titleIndex[article.title.toLowerCase()] = article;
    }
  });

  await writeCache('lore.json', organized);
  console.log(`✓ Cached ${articles.length} lore articles`);
  return articles.length;
}

// ============================================
// MAIN CACHE BUILDER
// ============================================

export async function buildFullCache(): Promise<CacheMetadata> {
  console.log('\n🚀 Building Star Citizen lore cache...\n');

  // Validate endpoints first
  const { validateEndpoints } = await import('./endpoint-validator');
  const { fetchLatestPatchVersion } = await import('./patch-tracker');
  
  console.log('Validating endpoints...');
  const validationResult = await validateEndpoints();
  const endpointStatus = validationResult.status;
  console.log('Endpoint status:', endpointStatus);

  // Fetch current patch version
  console.log('Fetching patch version...');
  const patchInfo = await fetchLatestPatchVersion();
  const patchVersion = patchInfo?.version;
  const patchDate = patchInfo?.date;

  // Build cache using working endpoints
  let shipsCount = 0;
  let locationsCount = 0;
  let manufacturersCount = 0;
  let loreCount = 0;

  // Cache ships
  if (endpointStatus.ships) {
    try {
      shipsCount = await cacheShips();
    } catch (error) {
      console.warn('Failed to cache ships from Wiki API, trying fallback:', error);
      // Try fallback
      const { getShipsWithFallback } = await import('./api-fallback');
      const ships = await getShipsWithFallback();
      if (ships.length > 0) {
        const organized = {
          all: ships,
          byManufacturer: {} as Record<string, typeof ships>,
          nameIndex: {} as Record<string, (typeof ships)[0]>,
        };
        ships.forEach((ship) => {
          const mfr = ship.manufacturer || 'UNKNOWN';
          if (!organized.byManufacturer[mfr]) organized.byManufacturer[mfr] = [];
          organized.byManufacturer[mfr].push(ship);
          organized.nameIndex[ship.name.toLowerCase()] = ship;
        });
        await writeCache('ships.json', organized);
        shipsCount = ships.length;
      }
    }
  } else if (endpointStatus.scApiShips) {
    // Use SC API as fallback
    const { getShipsWithFallback } = await import('./api-fallback');
    const ships = await getShipsWithFallback();
    if (ships.length > 0) {
      const organized = {
        all: ships,
        byManufacturer: {} as Record<string, typeof ships>,
        nameIndex: {} as Record<string, (typeof ships)[0]>,
      };
      ships.forEach((ship) => {
        const mfr = ship.manufacturer || 'UNKNOWN';
        if (!organized.byManufacturer[mfr]) organized.byManufacturer[mfr] = [];
        organized.byManufacturer[mfr].push(ship);
        organized.nameIndex[ship.name.toLowerCase()] = ship;
      });
      await writeCache('ships.json', organized);
      shipsCount = ships.length;
    }
  }

  // Cache locations
  if (endpointStatus.locations) {
    try {
      locationsCount = await cacheLocations();
    } catch (error) {
      console.warn('Failed to cache locations from Wiki API, trying fallback:', error);
      const { getLocationsWithFallback } = await import('./api-fallback');
      const locations = await getLocationsWithFallback();
      if (locations.length > 0) {
        const organized = {
          systems: locations.filter(l => l.type === 'system'),
          objects: locations.filter(l => l.type !== 'system'),
          nameIndex: {} as Record<string, typeof locations[0]>,
        };
        locations.forEach((loc) => {
          organized.nameIndex[loc.name.toLowerCase()] = loc;
        });
        await writeCache('locations.json', organized);
        locationsCount = locations.length;
      }
    }
  } else if (endpointStatus.scApiSystems) {
    // Use SC API as fallback
    const { getLocationsWithFallback } = await import('./api-fallback');
    const locations = await getLocationsWithFallback();
    if (locations.length > 0) {
      const organized = {
        systems: locations.filter(l => l.type === 'system'),
        objects: locations.filter(l => l.type !== 'system'),
        nameIndex: {} as Record<string, typeof locations[0]>,
      };
      locations.forEach((loc) => {
        organized.nameIndex[loc.name.toLowerCase()] = loc;
      });
      await writeCache('locations.json', organized);
      locationsCount = locations.length;
    }
  }

  // Cache manufacturers
  if (endpointStatus.manufacturers) {
    try {
      manufacturersCount = await cacheManufacturers();
    } catch (error) {
      console.warn('Failed to cache manufacturers:', error);
    }
  }

  // Cache lore
  if (endpointStatus.lore) {
    try {
      loreCount = await cacheLore();
    } catch (error) {
      console.warn('Failed to cache lore:', error);
    }
  }

  const counts = {
    ships: shipsCount,
    locations: locationsCount,
    manufacturers: manufacturersCount,
    lore: loreCount,
    factions: 0, // Hardcoded in app
  };

  const metadata: CacheMetadata = {
    lastUpdated: new Date().toISOString(),
    version: '2.1.0', // Bumped version for patch-aware system
    patchVersion,
    patchDate,
    lastValidated: validationResult.lastValidated,
    endpointStatus,
    counts,
  };

  await writeCache('_metadata.json', metadata);

  console.log('\n✓ Cache build complete!');
  console.log(`   Patch Version: ${patchVersion || 'Unknown'}`);
  console.log(`   Ships: ${counts.ships}`);
  console.log(`   Locations: ${counts.locations}`);
  console.log(`   Manufacturers: ${counts.manufacturers}`);
  console.log(`   Lore articles: ${counts.lore}`);
  console.log(`\n   Total: ${Object.values(counts).reduce((a, b) => a + b, 0)}`);
  console.log(`\n   Endpoint Status:`);
  console.log(`   - Wiki Ships: ${endpointStatus.ships ? '✓' : '✗'}`);
  console.log(`   - Wiki Locations: ${endpointStatus.locations ? '✓' : '✗'}`);
  console.log(`   - Wiki Manufacturers: ${endpointStatus.manufacturers ? '✓' : '✗'}`);
  console.log(`   - Wiki Lore: ${endpointStatus.lore ? '✓' : '✗'}`);
  console.log(`   - SC API Ships: ${endpointStatus.scApiShips ? '✓' : '✗'}`);
  console.log(`   - SC API Systems: ${endpointStatus.scApiSystems ? '✓' : '✗'}`);
  console.log(`   - SC API Factions: ${endpointStatus.scApiFactions ? '✓' : '✗'}`);

  return metadata;
}

// ============================================
// CACHE READERS
// ============================================

async function readCache<T>(filename: string): Promise<T | null> {
  try {
    const filepath = path.join(CACHE_DIR, filename);
    const content = await fs.readFile(filepath, 'utf-8');
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export async function getCachedShips() {
  return readCache<{
    all: Awaited<ReturnType<typeof WikiApi.getAllVehicles>>;
    byManufacturer: Record<string, Awaited<ReturnType<typeof WikiApi.getAllVehicles>>>;
    nameIndex: Record<string, Awaited<ReturnType<typeof WikiApi.getAllVehicles>>[0]>;
  }>('ships.json');
}

export async function getCachedLocations() {
  return readCache<{
    systems: Awaited<ReturnType<typeof WikiApi.getAllStarSystems>>;
    objects: Awaited<ReturnType<typeof WikiApi.getAllCelestialObjects>>;
    nameIndex: Record<
      string,
      | Awaited<ReturnType<typeof WikiApi.getAllStarSystems>>[0]
      | Awaited<ReturnType<typeof WikiApi.getAllCelestialObjects>>[0]
    >;
  }>('locations.json');
}

export async function getCachedManufacturers() {
  return readCache<{
    all: Awaited<ReturnType<typeof WikiApi.getAllManufacturers>>;
    byCode: Record<string, Awaited<ReturnType<typeof WikiApi.getAllManufacturers>>[0]>;
  }>('manufacturers.json');
}

export async function getCachedLore() {
  return readCache<{
    categories: Awaited<ReturnType<typeof WikiApi.getGalactapediaCategories>>;
    articles: Awaited<ReturnType<typeof WikiApi.getGalactapediaByCategory>>;
    titleIndex: Record<string, Awaited<ReturnType<typeof WikiApi.getGalactapediaByCategory>>[0]>;
  }>('lore.json');
}

export async function lookupShip(name: string) {
  const cache = await getCachedShips();
  return cache?.nameIndex[name.toLowerCase()] || null;
}

export async function lookupLocation(name: string) {
  const cache = await getCachedLocations();
  return cache?.nameIndex[name.toLowerCase()] || null;
}

export async function lookupManufacturer(code: string) {
  const cache = await getCachedManufacturers();
  return cache?.byCode[code.toUpperCase()] || null;
}

export async function lookupLore(title: string) {
  const cache = await getCachedLore();
  return cache?.titleIndex[title.toLowerCase()] || null;
}

// Run if called directly
if (require.main === module) {
  buildFullCache().catch(console.error);
}


