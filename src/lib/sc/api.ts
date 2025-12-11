import type { StarCitizenShip, StarCitizenLocation, StarCitizenFaction } from '@/types';

const SC_API_BASE = 'https://api.starcitizen-api.com';
const API_KEY = process.env.SC_API_KEY;

if (!API_KEY) {
  console.warn('SC_API_KEY not set - Star Citizen API features will be limited');
}

// ============================================
// API Client
// ============================================

interface SCApiResponse<T> {
  success: number;
  message: string;
  source: string;
  data: T;
}

async function scApiFetch<T>(endpoint: string, mode: 'cache' | 'live' = 'cache'): Promise<T | null> {
  if (!API_KEY) return null;

  try {
    const response = await fetch(`${SC_API_BASE}/${API_KEY}/v1/${mode}/${endpoint}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: mode === 'cache' ? 3600 : 0 }, // Cache for 1 hour
    });

    if (!response.ok) {
      console.error(`SC API error: ${response.status} ${response.statusText}`);
      return null;
    }

    const json: SCApiResponse<T> = await response.json();
    
    if (json.success !== 1) {
      console.error(`SC API error: ${json.message}`);
      return null;
    }

    return json.data;
  } catch (error) {
    console.error('SC API fetch error:', error);
    return null;
  }
}

// ============================================
// Ships
// ============================================

interface SCShipRaw {
  id: string;
  name: string;
  manufacturer: { name: string };
  focus: string;
  size: string;
  crew: { min: string; max: string };
  url: string;
  media: { images: { store_hub_large?: string } }[];
}

export async function getShips(): Promise<StarCitizenShip[]> {
  const data = await scApiFetch<SCShipRaw[]>('ships');
  if (!data || !Array.isArray(data)) return [];

  return data
    .filter(ship => ship && ship.id) // Filter out null/undefined ships
    .map(ship => ({
      id: ship.id,
      name: ship.name || 'Unknown Ship',
      manufacturer: ship.manufacturer?.name || 'Unknown',
      focus: ship.focus || 'Multi-role',
      size: ship.size || 'Unknown',
      crew: {
        min: parseInt(ship.crew?.min) || 1,
        max: parseInt(ship.crew?.max) || 1,
      },
      url: ship.url || '',
      image: ship.media?.[0]?.images?.store_hub_large || '',
    }));
}

export async function searchShips(query: string): Promise<StarCitizenShip[]> {
  const ships = await getShips();
  const lowerQuery = query.toLowerCase();
  
  return ships.filter(ship => 
    ship.name.toLowerCase().includes(lowerQuery) ||
    ship.manufacturer.toLowerCase().includes(lowerQuery)
  );
}

// ============================================
// Starmap / Locations
// ============================================

interface SCSystemRaw {
  id: string;
  code: string;
  name: string;
  type: string;
  affiliation: { name: string }[];
  description?: string;
}

export async function getSystems(): Promise<StarCitizenLocation[]> {
  const data = await scApiFetch<SCSystemRaw[]>('starmap/systems');
  if (!data || !Array.isArray(data)) return [];

  return data
    .filter(system => system && system.code) // Filter out null/undefined systems
    .map(system => ({
      code: system.code,
      name: system.name || 'Unknown System',
      type: system.type || 'system',
      system: system.name || 'Unknown System',
      affiliation: system.affiliation?.[0]?.name || 'Unclaimed',
      description: system.description,
    }));
}

interface SCObjectRaw {
  id: string;
  code: string;
  name: string;
  type: string;
  parent?: { name: string };
  affiliation?: { name: string }[];
  description?: string;
}

export async function getLocation(code: string): Promise<StarCitizenLocation | null> {
  const data = await scApiFetch<SCObjectRaw>(`starmap/object?code=${encodeURIComponent(code)}`);
  if (!data) return null;

  return {
    code: data.code,
    name: data.name,
    type: data.type || 'location',
    system: data.parent?.name || 'Unknown',
    affiliation: data.affiliation?.[0]?.name || 'Unclaimed',
    description: data.description,
  };
}

// ============================================
// Factions
// ============================================

interface SCFactionRaw {
  id: string;
  code: string;
  name: string;
  color: string;
}

export async function getFactions(): Promise<StarCitizenFaction[]> {
  const data = await scApiFetch<SCFactionRaw[]>('starmap/affiliations');
  if (!data || !Array.isArray(data)) return getDefaultFactions();

  return data
    .filter(faction => faction && faction.id) // Filter out null/undefined factions
    .map(faction => ({
      id: faction.id,
      code: faction.code || 'UNKNOWN',
      name: faction.name || 'Unknown Faction',
      color: faction.color || '#888888',
    }));
}

// Default factions for offline/fallback
function getDefaultFactions(): StarCitizenFaction[] {
  return [
    { id: '1', code: 'UEE', name: 'United Empire of Earth', color: '#48bbd4' },
    { id: '2', code: 'BANU', name: 'Banu Protectorate', color: '#ffce17' },
    { id: '3', code: 'VNCL', name: 'Vanduul', color: '#bd002d' },
    { id: '4', code: 'XIAN', name: "Xi'An Empire", color: '#52c231' },
    { id: '5', code: 'OUTLAW', name: 'Outlaw', color: '#ff6b35' },
    { id: '6', code: 'UNCLAIMED', name: 'Unclaimed', color: '#888888' },
  ];
}

// ============================================
// User/Citizen Lookup
// ============================================

interface SCCitizenRaw {
  profile: {
    handle: string;
    display: string;
    enlisted: string;
    image: string;
  };
  organization?: {
    name: string;
    sid: string;
    rank: string;
  };
}

export interface CitizenInfo {
  handle: string;
  displayName: string;
  enlistedDate: string;
  avatarUrl: string;
  organization?: {
    name: string;
    sid: string;
    rank: string;
  };
}

export async function getCitizen(handle: string): Promise<CitizenInfo | null> {
  const data = await scApiFetch<SCCitizenRaw>(`user/${encodeURIComponent(handle)}`, 'live');
  if (!data?.profile) return null;

  return {
    handle: data.profile.handle,
    displayName: data.profile.display,
    enlistedDate: data.profile.enlisted,
    avatarUrl: data.profile.image,
    organization: data.organization ? {
      name: data.organization.name,
      sid: data.organization.sid,
      rank: data.organization.rank,
    } : undefined,
  };
}

// ============================================
// Location Info for GM Context
// ============================================

export async function getLocationContext(locationName: string): Promise<string> {
  // Try cached wiki data first
  try {
    const { lookupLocation } = await import('./lore-cache');
    const cachedLocation = await lookupLocation(locationName);
    
    if (cachedLocation) {
      const isSystem = 'code' in cachedLocation && cachedLocation.code.length <= 10; // Systems have short codes
      if (isSystem) {
        const system = cachedLocation as { name: string; type: string; affiliation?: string[]; description?: string };
        return `Location: ${system.name}
Type: ${system.type}
Affiliation: ${system.affiliation?.join(', ') || 'Unknown'}
${system.description ? `Description: ${system.description}` : ''}`;
      } else {
        const obj = cachedLocation as { name: string; type: string; parent_name?: string; affiliation?: string; description?: string };
        return `Location: ${obj.name}
Type: ${obj.type}
System: ${obj.parent_name || 'Unknown'}
Affiliation: ${obj.affiliation || 'Unknown'}
${obj.description ? `Description: ${obj.description}` : ''}`;
      }
    }
  } catch (error) {
    // Cache not available, fall through to API
    console.warn('Cache lookup failed, using API:', error);
  }

  // Try to find location in starmap API
  const systems = await getSystems();
  const matchedSystem = systems.find(s => 
    s.name.toLowerCase().includes(locationName.toLowerCase())
  );

  if (matchedSystem) {
    return `Location: ${matchedSystem.name}
Type: ${matchedSystem.type}
Affiliation: ${matchedSystem.affiliation}
${matchedSystem.description ? `Description: ${matchedSystem.description}` : ''}`;
  }

  // Fallback to known locations
  const knownLocations = getKnownLocations();
  const known = knownLocations.find(l => 
    locationName.toLowerCase().includes(l.name.toLowerCase())
  );

  if (known) {
    return `Location: ${known.name}
Type: ${known.type}
System: ${known.system}
Description: ${known.description}`;
  }

  return `Location: ${locationName} (details unknown)`;
}

// Built-in location data for common SC locations
function getKnownLocations() {
  return [
    { name: 'Lorville', type: 'city', system: 'Stanton', description: 'Industrial megacity on Hurston. Headquarters of Hurston Dynamics. Heavily polluted, corporate-controlled.' },
    { name: 'Area 18', type: 'city', system: 'Stanton', description: 'ArcCorp\'s massive urban sprawl. Shopping, nightlife, and business district.' },
    { name: 'New Babbage', type: 'city', system: 'Stanton', description: 'Clean, modern city on microTech. Tech industry hub. Cold climate.' },
    { name: 'Orison', type: 'city', system: 'Stanton', description: 'Floating platforms in Crusader\'s atmosphere. Beautiful but remote.' },
    { name: 'Grim HEX', type: 'station', system: 'Stanton', description: 'Abandoned mining facility turned pirate haven. Lawless zone. No questions asked.' },
    { name: 'Port Olisar', type: 'station', system: 'Stanton', description: 'Major trading hub orbiting Crusader. Heavy security presence.' },
    { name: 'Pyro', type: 'system', system: 'Pyro', description: 'Lawless system. Pirate territory. No UEE presence. Enter at your own risk.' },
    { name: 'Ruin Station', type: 'station', system: 'Pyro', description: 'Main hub in Pyro. Rough clientele. Good place to disappear.' },
  ];
}
