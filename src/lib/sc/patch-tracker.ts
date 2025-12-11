/**
 * STAR CITIZEN PATCH VERSION TRACKER
 * Fetches and compares patch versions from RSI website
 */

const RSI_BASE = 'https://robertsspaceindustries.com';
const PATCH_NOTES_URL = 'https://robertsspaceindustries.com/comm-link/spectrum-dispatch';

interface PatchInfo {
  version: string; // e.g., "3.23.0"
  date: string; // ISO date string
  name?: string; // Patch name if available
}

/**
 * Fetch the latest patch version from RSI website
 * Tries multiple methods to find patch version
 */
export async function fetchLatestPatchVersion(): Promise<PatchInfo | null> {
  try {
    // Method 1: Try patch notes page
    const patchNotes = await fetchPatchVersionFromNotes();
    if (patchNotes) return patchNotes;

    // Method 2: Try main page for version info
    const mainPage = await fetchPatchVersionFromMain();
    if (mainPage) return mainPage;

    // Method 3: Try API if available
    const apiVersion = await fetchPatchVersionFromAPI();
    if (apiVersion) return apiVersion;

    return null;
  } catch (error) {
    console.error('Error fetching patch version:', error);
    return null;
  }
}

/**
 * Try to get patch version from patch notes page
 */
async function fetchPatchVersionFromNotes(): Promise<PatchInfo | null> {
  try {
    const response = await fetch(PATCH_NOTES_URL, {
      headers: { Accept: 'text/html' },
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (!response.ok) return null;

    const html = await response.text();

    // Look for version pattern like "Alpha 3.23.0" or "3.23.0"
    const versionPatterns = [
      /Alpha\s+(\d+\.\d+\.\d+)/i,
      /Patch\s+(\d+\.\d+\.\d+)/i,
      /Version\s+(\d+\.\d+\.\d+)/i,
      /(\d+\.\d+\.\d+)\s+Live/i,
    ];

    for (const pattern of versionPatterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        return {
          version: match[1],
          date: new Date().toISOString(), // Use current date as fallback
        };
      }
    }

    return null;
  } catch (error) {
    console.warn('Failed to fetch patch version from notes:', error);
    return null;
  }
}

/**
 * Try to get patch version from main RSI page
 */
async function fetchPatchVersionFromMain(): Promise<PatchInfo | null> {
  try {
    const response = await fetch(RSI_BASE, {
      headers: { Accept: 'text/html' },
      next: { revalidate: 3600 },
    });

    if (!response.ok) return null;

    const html = await response.text();

    // Look for version in page content
    const versionPatterns = [
      /Alpha\s+(\d+\.\d+\.\d+)/i,
      /Current\s+Version[:\s]+(\d+\.\d+\.\d+)/i,
    ];

    for (const pattern of versionPatterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        return {
          version: match[1],
          date: new Date().toISOString(),
        };
      }
    }

    return null;
  } catch (error) {
    console.warn('Failed to fetch patch version from main page:', error);
    return null;
  }
}

/**
 * Try to get patch version from API (if available)
 */
async function fetchPatchVersionFromAPI(): Promise<PatchInfo | null> {
  // Star Citizen API might have version endpoint
  // This is a placeholder for future API integration
  return null;
}

/**
 * Compare two patch versions
 * Returns: -1 if v1 < v2, 0 if equal, 1 if v1 > v2
 */
export function comparePatchVersions(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const part1 = parts1[i] || 0;
    const part2 = parts2[i] || 0;

    if (part1 < part2) return -1;
    if (part1 > part2) return 1;
  }

  return 0;
}

/**
 * Check if cached patch version is outdated
 */
export function isPatchOutdated(
  cachedVersion: string | undefined,
  currentVersion: string,
  maxDaysOld: number = 90
): boolean {
  if (!cachedVersion) return true;

  const comparison = comparePatchVersions(cachedVersion, currentVersion);
  return comparison < 0; // Cached version is older
}

/**
 * Check if data is stale based on days
 */
export function isDataStale(lastUpdated: string, maxDaysOld: number = 30): boolean {
  const lastDate = new Date(lastUpdated);
  const now = new Date();
  const daysDiff = (now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
  return daysDiff > maxDaysOld;
}

/**
 * Parse patch version from string
 * Handles formats like "Alpha 3.23.0", "3.23.0", "v3.23.0"
 */
export function parsePatchVersion(versionString: string): string | null {
  const match = versionString.match(/(\d+\.\d+\.\d+)/);
  return match ? match[1] : null;
}
