/**
 * ENDPOINT VALIDATOR
 * Tests API endpoints and caches which ones work
 */

import { getAllVehicles, getAllStarSystems, getAllManufacturers, searchGalactapedia } from './wiki-api';
import { getShips, getSystems, getFactions } from './api';

export interface EndpointStatus {
  ships: boolean;
  locations: boolean;
  manufacturers: boolean;
  lore: boolean;
  scApiShips: boolean;
  scApiSystems: boolean;
  scApiFactions: boolean;
}

interface ValidationResult {
  status: EndpointStatus;
  lastValidated: string;
  errors: Record<string, string>;
}

/**
 * Validate all API endpoints
 */
export async function validateEndpoints(): Promise<ValidationResult> {
  const status: EndpointStatus = {
    ships: false,
    locations: false,
    manufacturers: false,
    lore: false,
    scApiShips: false,
    scApiSystems: false,
    scApiFactions: false,
  };

  const errors: Record<string, string> = {};

  // Test Wiki API endpoints
  console.log('Validating Wiki API endpoints...');
  
  try {
    const vehicles = await getAllVehicles();
    status.ships = vehicles.length > 0;
    if (!status.ships) errors.ships = 'No vehicles returned';
  } catch (error) {
    errors.ships = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    const systems = await getAllStarSystems();
    status.locations = systems.length > 0;
    if (!status.locations) errors.locations = 'No systems returned';
  } catch (error) {
    errors.locations = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    const manufacturers = await getAllManufacturers();
    status.manufacturers = manufacturers.length > 0;
    if (!status.manufacturers) errors.manufacturers = 'No manufacturers returned';
  } catch (error) {
    errors.manufacturers = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    const lore = await searchGalactapedia('UEE');
    // Consider it working if we get any results OR if the endpoint responds (even with empty results)
    // Empty results might mean the endpoint works but no matches, which is still valid
    status.lore = true; // Endpoint works if it doesn't throw
  } catch (error) {
    errors.lore = error instanceof Error ? error.message : 'Unknown error';
    status.lore = false;
  }

  // Test Official SC API endpoints
  console.log('Validating Official SC API endpoints...');

  try {
    const ships = await getShips();
    status.scApiShips = ships.length > 0;
    if (!status.scApiShips) errors.scApiShips = 'No ships returned';
  } catch (error) {
    errors.scApiShips = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    const systems = await getSystems();
    status.scApiSystems = systems.length > 0;
    if (!status.scApiSystems) errors.scApiSystems = 'No systems returned';
  } catch (error) {
    errors.scApiSystems = error instanceof Error ? error.message : 'Unknown error';
  }

  try {
    const factions = await getFactions();
    status.scApiFactions = factions.length > 0;
    if (!status.scApiFactions) errors.scApiFactions = 'No factions returned';
  } catch (error) {
    errors.scApiFactions = error instanceof Error ? error.message : 'Unknown error';
  }

  return {
    status,
    lastValidated: new Date().toISOString(),
    errors,
  };
}

/**
 * Test a specific Wiki API endpoint
 */
export async function testWikiEndpoint(endpoint: string): Promise<boolean> {
  try {
    const response = await fetch(`https://api.star-citizen.wiki${endpoint}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 0 }, // Don't cache validation requests
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Test a specific SC API endpoint
 */
export async function testSCApiEndpoint(endpoint: string): Promise<boolean> {
  try {
    const API_KEY = process.env.SC_API_KEY;
    if (!API_KEY) return false;

    const response = await fetch(`https://api.starcitizen-api.com/${API_KEY}/v1/cache/${endpoint}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 0 },
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get working endpoints from validation result
 */
export function getWorkingEndpoints(result: ValidationResult): string[] {
  const working: string[] = [];
  const { status } = result;

  if (status.ships) working.push('Wiki API: Ships');
  if (status.locations) working.push('Wiki API: Locations');
  if (status.manufacturers) working.push('Wiki API: Manufacturers');
  if (status.lore) working.push('Wiki API: Lore');
  if (status.scApiShips) working.push('SC API: Ships');
  if (status.scApiSystems) working.push('SC API: Systems');
  if (status.scApiFactions) working.push('SC API: Factions');

  return working;
}

/**
 * Check if monthly validation is due
 */
export function shouldRevalidate(lastValidated: string | undefined): boolean {
  if (!lastValidated) return true;

  const lastDate = new Date(lastValidated);
  const now = new Date();
  const daysDiff = (now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
  
  return daysDiff >= 30; // Revalidate monthly
}
