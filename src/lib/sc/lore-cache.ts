/**
 * STAR CITIZEN LORE CACHE
 * Pre-fetches ALL SC data locally for instant AI access
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as WikiApi from './wiki-api';

const CACHE_DIR = path.join(process.cwd(), 'data', 'cache');

interface CacheMetadata {
  lastUpdated: string;
  version: string;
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

  const articles: Awaited<ReturnType<typeof WikiApi.getGalactapediaByCategory>>[0][] = [];

  for (const cat of priorityCategories) {
    try {
      const catArticles = await WikiApi.getGalactapediaByCategory(cat);
      articles.push(...catArticles);
      await new Promise((r) => setTimeout(r, 200)); // Rate limit protection
    } catch (error) {
      console.warn(`Failed to fetch category ${cat}:`, error);
    }
  }

  const organized = {
    categories,
    articles,
    titleIndex: {} as Record<string, (typeof articles)[0]>,
  };

  articles.forEach((article) => {
    if (article.title) {
      organized.titleIndex[article.title.toLowerCase()] = article;
    }
  });

  await writeCache('lore.json', organized);
  return articles.length;
}

// ============================================
// MAIN CACHE BUILDER
// ============================================

export async function buildFullCache(): Promise<CacheMetadata> {
  console.log('\n🚀 Building Star Citizen lore cache...\n');

  const counts = {
    ships: await cacheShips(),
    locations: await cacheLocations(),
    manufacturers: await cacheManufacturers(),
    lore: await cacheLore(),
    factions: 0, // Hardcoded in app
  };

  const metadata: CacheMetadata = {
    lastUpdated: new Date().toISOString(),
    version: '2.0.0',
    counts,
  };

  await writeCache('_metadata.json', metadata);

  console.log('\n✓ Cache build complete!');
  console.log(`   Ships: ${counts.ships}`);
  console.log(`   Locations: ${counts.locations}`);
  console.log(`   Manufacturers: ${counts.manufacturers}`);
  console.log(`   Lore articles: ${counts.lore}`);
  console.log(`\n   Total: ${Object.values(counts).reduce((a, b) => a + b, 0)}`);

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

