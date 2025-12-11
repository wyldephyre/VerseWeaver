/**
 * API FALLBACK SYSTEM
 * Provides fallback chains when endpoints fail
 * Wiki API → SC API → Cached → Hardcoded defaults
 */

import { getAllVehicles, getAllManufacturers } from './wiki-api';
import { getShips, getSystems, getFactions } from './api';
import type { StarCitizenShip, StarCitizenLocation, StarCitizenFaction } from '@/types';
import { getCachedShips, getCachedLocations, getCachedManufacturers } from './lore-cache';

/**
 * Get ships with fallback chain
 * 1. Try Wiki API
 * 2. Try SC API
 * 3. Try cached data
 * 4. Return empty array
 */
export async function getShipsWithFallback(): Promise<StarCitizenShip[]> {
  // Try Wiki API first
  try {
    const vehicles = await getAllVehicles();
    if (vehicles.length > 0) {
      // Convert Wiki vehicles to SC ships format
      return vehicles.slice(0, 100).map(v => ({
        id: v.uuid || v.name || 'unknown',
        name: v.name || 'Unknown',
        manufacturer: v.manufacturer?.name || 'Unknown',
        focus: v.focus || 'Multi-role',
        size: typeof v.size === 'string' ? v.size : 'Unknown',
        crew: {
          min: typeof v.crew === 'object' && v.crew?.min ? v.crew.min : 1,
          max: typeof v.crew === 'object' && v.crew?.max ? v.crew.max : 1,
        },
        url: '',
        image: '',
      }));
    }
  } catch (error) {
    console.warn('Wiki API ships failed, trying fallback:', error);
  }

  // Try SC API
  try {
    const ships = await getShips();
    if (ships.length > 0) {
      return ships;
    }
  } catch (error) {
    console.warn('SC API ships failed, trying cached:', error);
  }

  // Try cached data
  try {
    const cached = await getCachedShips();
    if (cached && cached.all.length > 0) {
      return cached.all.slice(0, 100).map(v => ({
        id: v.uuid || v.name || 'unknown',
        name: v.name || 'Unknown',
        manufacturer: v.manufacturer?.name || 'Unknown',
        focus: v.focus || 'Multi-role',
        size: typeof v.size === 'string' ? v.size : 'Unknown',
        crew: {
          min: typeof v.crew === 'object' && v.crew?.min ? v.crew.min : 1,
          max: typeof v.crew === 'object' && v.crew?.max ? v.crew.max : 1,
        },
        url: '',
        image: '',
      }));
    }
  } catch (error) {
    console.warn('Cached ships failed:', error);
  }

  return [];
}

/**
 * Get locations with fallback chain
 * 1. Try Wiki API (star systems)
 * 2. Try SC API
 * 3. Try cached data
 * 4. Return empty array
 */
export async function getLocationsWithFallback(): Promise<StarCitizenLocation[]> {
  // Try Wiki API first
  try {
    const { getAllStarSystems } = await import('./wiki-api');
    const systems = await getAllStarSystems();
    if (systems.length > 0) {
      return systems.map((s: { code?: string; name: string; type?: string; affiliation?: string[]; description?: string }) => ({
        code: s.code || s.name,
        name: s.name || 'Unknown',
        type: s.type || 'system',
        system: s.name || 'Unknown',
        affiliation: Array.isArray(s.affiliation) && s.affiliation[0] ? s.affiliation[0] : 'Unclaimed',
        description: s.description,
      }));
    }
  } catch (error) {
    console.warn('Wiki API locations failed, trying fallback:', error);
  }

  // Try SC API
  try {
    const systems = await getSystems();
    if (systems.length > 0) {
      return systems;
    }
  } catch (error) {
    console.warn('SC API locations failed, trying cached:', error);
  }

  // Try cached data
  try {
    const cached = await getCachedLocations();
    if (cached && cached.systems.length > 0) {
      return cached.systems.map(s => ({
        code: s.code || s.name,
        name: s.name || 'Unknown',
        type: s.type || 'system',
        system: s.name || 'Unknown',
        affiliation: s.affiliation?.[0] || 'Unclaimed',
        description: s.description,
      }));
    }
  } catch (error) {
    console.warn('Cached locations failed:', error);
  }

  return [];
}

/**
 * Get manufacturers with fallback chain
 */
export async function getManufacturersWithFallback(): Promise<Array<{ code: string; name: string }>> {
  // Try Wiki API first
  try {
    const manufacturers = await getAllManufacturers();
    if (manufacturers.length > 0) {
      return manufacturers.map(m => ({
        code: m.code || m.name,
        name: m.name || 'Unknown',
      }));
    }
  } catch (error) {
    console.warn('Wiki API manufacturers failed, trying cached:', error);
  }

  // Try cached data
  try {
    const cached = await getCachedManufacturers();
    if (cached && cached.all.length > 0) {
      return cached.all.map(m => ({
        code: m.code || m.name,
        name: m.name || 'Unknown',
      }));
    }
  } catch (error) {
    console.warn('Cached manufacturers failed:', error);
  }

  return [];
}

/**
 * Get factions with fallback chain
 */
export async function getFactionsWithFallback(): Promise<StarCitizenFaction[]> {
  // Try SC API
  try {
    const factions = await getFactions();
    if (factions.length > 0) {
      return factions;
    }
  } catch (error) {
    console.warn('SC API factions failed:', error);
  }

  // Return default factions as fallback
  return [
    { id: '1', code: 'UEE', name: 'United Empire of Earth', color: '#48bbd4' },
    { id: '2', code: 'BANU', name: 'Banu Protectorate', color: '#ffce17' },
    { id: '3', code: 'VNCL', name: 'Vanduul', color: '#bd002d' },
    { id: '4', code: 'XIAN', name: "Xi'An Empire", color: '#52c231' },
    { id: '5', code: 'OUTLAW', name: 'Outlaw', color: '#ff6b35' },
    { id: '6', code: 'UNCLAIMED', name: 'Unclaimed', color: '#888888' },
  ];
}

/**
 * Get ships data for caching (returns actual data, not counts)
 */
export async function getShipsDataForCache(): Promise<StarCitizenShip[]> {
  return getShipsWithFallback();
}

/**
 * Get locations data for caching (returns actual data, not counts)
 */
export async function getLocationsDataForCache(): Promise<StarCitizenLocation[]> {
  return getLocationsWithFallback();
}

/**
 * Get manufacturers data for caching (returns actual data, not counts)
 */
export async function getManufacturersDataForCache(): Promise<Array<{ code: string; name: string }>> {
  return getManufacturersWithFallback();
}
