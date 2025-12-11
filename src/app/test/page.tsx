'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, XCircle, RefreshCw, Database, AlertTriangle, Download } from 'lucide-react';

interface TestResult {
  success: boolean;
  api?: string;
  results?: Record<string, unknown>;
  error?: string;
  summary?: {
    scApiWorking: boolean;
    wikiApiWorking: boolean;
    toolsApiWorking: boolean;
    cacheExists: boolean;
  };
}

interface PatchInfo {
  needsRefresh: boolean;
  currentVersion: string | null;
  latestVersion: string | null;
  lastUpdated: string | null;
  endpointStatus: {
    ships: boolean;
    locations: boolean;
    manufacturers: boolean;
    lore: boolean;
    scApiShips: boolean;
    scApiSystems: boolean;
    scApiFactions: boolean;
  } | null;
}

export default function TestPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<TestResult | null>(null);
  const [buildingCache, setBuildingCache] = useState(false);
  const [refreshingPatch, setRefreshingPatch] = useState(false);
  const [patchInfo, setPatchInfo] = useState<PatchInfo | null>(null);
  const [isProduction, setIsProduction] = useState(false);

  // Check if we're in production (client-side)
  useEffect(() => {
    // Check if test APIs are accessible (they'll return 404 in production)
    fetch('/api/test/all')
      .then(res => {
        if (res.status === 404) {
          setIsProduction(true);
          router.push('/');
        }
      })
      .catch(() => {
        setIsProduction(true);
        router.push('/');
      });
  }, [router]);

  // Don't render in production
  if (isProduction) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center">
          <p className="text-muted-foreground">Test page not available in production.</p>
        </div>
      </div>
    );
  }

  const runAllTests = async () => {
    console.log('Starting all API tests...');
    setLoading(true);
    setResults(null);
    
    try {
      console.log('Fetching /api/test/all...');
      const response = await fetch('/api/test/all');
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Test results received:', data);
      setResults(data);
    } catch (error) {
      console.error('Test error:', error);
      setResults({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const buildCache = async () => {
    console.log('Starting cache build...');
    setBuildingCache(true);
    
    try {
      console.log('POST /api/test/cache...');
      const response = await fetch('/api/test/cache', { method: 'POST' });
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Cache build result:', data);
      
      if (data.success) {
        alert(`Cache built successfully!\n\nShips: ${data.metadata.counts.ships}\nLocations: ${data.metadata.counts.locations}\nManufacturers: ${data.metadata.counts.manufacturers}\nLore: ${data.metadata.counts.lore}`);
        // Refresh results
        runAllTests();
      } else {
        alert(`Cache build failed: ${data.error}`);
      }
    } catch (error) {
      console.error('Cache build error:', error);
      alert(`Cache build error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setBuildingCache(false);
    }
  };

  const testIndividual = async (endpoint: string) => {
    console.log(`Testing individual API: ${endpoint}`);
    setLoading(true);
    setResults(null);
    
    try {
      console.log(`Fetching /api/test/${endpoint}...`);
      const response = await fetch(`/api/test/${endpoint}`);
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Test results received:', data);
      setResults(data);
    } catch (error) {
      console.error('Test error:', error);
      setResults({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const testOllama = async (endpoint: string) => {
    console.log(`Testing Ollama: ${endpoint}`);
    setLoading(true);
    setResults(null);
    
    try {
      const response = await fetch(`/api/test/${endpoint}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setResults(data);
    } catch (error) {
      console.error('Ollama test error:', error);
      setResults({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const testStoryCreation = async () => {
    const characterIdInput = document.getElementById('characterId') as HTMLInputElement;
    const characterId = characterIdInput?.value || undefined;
    
    console.log('Testing story creation with Ollama');
    setLoading(true);
    setResults(null);
    
    try {
      const response = await fetch('/api/test/ollama/story-creation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          masterPrompt: 'A test story about exploring a derelict space station',
          characterId,
          testMem0: !!characterId,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setResults(data);
    } catch (error) {
      console.error('Story creation test error:', error);
      setResults({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const testPerformance = async () => {
    const iterationsInput = document.getElementById('iterations') as HTMLInputElement;
    const iterations = parseInt(iterationsInput?.value || '3', 10);
    
    console.log('Testing Ollama performance');
    setLoading(true);
    setResults(null);
    
    try {
      const response = await fetch('/api/test/ollama/performance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          iterations,
          useOllama: true, // Server will check USE_LOCAL_LLM env var
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setResults(data);
    } catch (error) {
      console.error('Performance test error:', error);
      setResults({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshAfterPatch = async () => {
    console.log('Starting refresh after patch...');
    setRefreshingPatch(true);
    
    try {
      console.log('POST /api/test/refresh-after-patch...');
      const response = await fetch('/api/test/refresh-after-patch', { method: 'POST' });
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Refresh result:', data);
      
      if (data.success) {
        if (data.action === 'no_refresh_needed') {
          alert(`Cache is already up to date!\n\nCurrent Version: ${data.currentVersion}\nLatest Version: ${data.latestVersion}`);
        } else {
          alert(
            `Cache refreshed after patch!\n\n` +
            `Previous Version: ${data.previousVersion || 'None'}\n` +
            `New Version: ${data.newVersion}\n` +
            `Patch Date: ${data.patchDate || 'Unknown'}\n\n` +
            `Ships: ${data.cacheMetadata.ships}\n` +
            `Locations: ${data.cacheMetadata.locations}\n` +
            `Manufacturers: ${data.cacheMetadata.manufacturers}\n` +
            `Lore: ${data.cacheMetadata.lore}\n\n` +
            `Working Endpoints: ${data.workingEndpoints.join(', ')}`
          );
        }
        // Refresh patch info and test results
        loadPatchInfo();
        runAllTests();
      } else {
        alert(`Refresh failed: ${data.error}`);
      }
    } catch (error) {
      console.error('Refresh error:', error);
      alert(`Refresh error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setRefreshingPatch(false);
    }
  };

  const loadPatchInfo = async () => {
    try {
      const response = await fetch('/api/test/refresh-after-patch');
      if (response.ok) {
        const data = await response.json();
        setPatchInfo(data);
      }
    } catch (error) {
      console.error('Error loading patch info:', error);
    }
  };

  useEffect(() => {
    loadPatchInfo();
  }, []);

  return (
    <div className="min-h-screen bg-verse-void text-verse-light p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold mb-2 text-verse-glow">Star Citizen API Testing</h1>
        <p className="text-muted-foreground mb-8">
          Test all Star Citizen data sources and API integrations
        </p>

        {/* Patch Info Display */}
        {patchInfo && (
          <div className="mb-6 p-4 rounded-lg bg-card border border-verse-glow/30">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-verse-glow">Patch Information</h2>
              {patchInfo.needsRefresh && (
                <div className="flex items-center gap-2 text-yellow-400">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm">Update Available</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-muted-foreground">Cache Version</div>
                <div className="font-semibold">
                  {patchInfo.currentVersion || 'Unknown'}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Latest Version</div>
                <div className="font-semibold">
                  {patchInfo.latestVersion || 'Unknown'}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Last Updated</div>
                <div className="font-semibold text-xs">
                  {patchInfo.lastUpdated
                    ? new Date(patchInfo.lastUpdated).toLocaleDateString()
                    : 'Never'}
                </div>
              </div>
            </div>
            {patchInfo.endpointStatus && (
              <div className="mt-4 pt-4 border-t border-verse-glow/20">
                <div className="text-sm text-muted-foreground mb-2">Endpoint Status:</div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <span>Wiki Ships: {patchInfo.endpointStatus.ships ? '✓' : '✗'}</span>
                  <span>Wiki Locations: {patchInfo.endpointStatus.locations ? '✓' : '✗'}</span>
                  <span>Wiki Manufacturers: {patchInfo.endpointStatus.manufacturers ? '✓' : '✗'}</span>
                  <span>Wiki Lore: {patchInfo.endpointStatus.lore ? '✓' : '✗'}</span>
                  <span>SC API Ships: {patchInfo.endpointStatus.scApiShips ? '✓' : '✗'}</span>
                  <span>SC API Systems: {patchInfo.endpointStatus.scApiSystems ? '✓' : '✗'}</span>
                  <span>SC API Factions: {patchInfo.endpointStatus.scApiFactions ? '✓' : '✗'}</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <button
            onClick={runAllTests}
            disabled={loading}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Testing...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                Test All APIs
              </>
            )}
          </button>

          <button
            onClick={() => testIndividual('sc-api')}
            disabled={loading}
            className="px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
          >
            Test SC API
          </button>

          <button
            onClick={() => testIndividual('wiki-api')}
            disabled={loading}
            className="px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
          >
            Test Wiki API
          </button>

          <button
            onClick={() => testIndividual('tools-api')}
            disabled={loading}
            className="px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
          >
            Test Tools API
          </button>
        </div>

        {/* Ollama Testing Section */}
        <div className="mb-8 p-6 rounded-lg bg-card border border-verse-glow/30">
          <h2 className="text-2xl font-bold mb-4 text-verse-glow">Ollama Integration Testing</h2>
          <p className="text-sm text-muted-foreground mb-4">
            Test local LLM (Ollama) integration, provider selection, fallback behavior, and Mem0 context enhancement.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              onClick={() => testOllama('ollama')}
              disabled={loading}
              className="px-4 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
            >
              Test Connectivity
            </button>

            <button
              onClick={() => testOllama('ollama/fallback')}
              disabled={loading}
              className="px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
            >
              Test Fallback
            </button>

            <button
              onClick={() => testOllama('ollama/comprehensive')}
              disabled={loading}
              className="px-4 py-3 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
            >
              Comprehensive Test
            </button>
          </div>

          <div className="mt-4 p-4 rounded-lg bg-secondary/50">
            <h3 className="font-semibold mb-2">Advanced Tests</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-muted-foreground mb-2">Story Creation Test</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    id="characterId"
                    placeholder="Character ID (optional)"
                    className="flex-1 px-3 py-2 rounded-lg bg-background border border-verse-glow/30 text-sm"
                  />
                  <button
                    onClick={() => testStoryCreation()}
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-sm disabled:opacity-50"
                  >
                    Test
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm text-muted-foreground mb-2">Performance Test</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    id="iterations"
                    placeholder="Iterations (default: 3)"
                    defaultValue={3}
                    min={1}
                    max={10}
                    className="w-24 px-3 py-2 rounded-lg bg-background border border-verse-glow/30 text-sm"
                  />
                  <button
                    onClick={() => testPerformance()}
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-sm disabled:opacity-50"
                  >
                    Test
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <button
              onClick={buildCache}
              disabled={buildingCache}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-accent text-accent-foreground font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-accent/80 transition-colors"
            >
              {buildingCache ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building Cache...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Build Full Cache
                </>
              )}
            </button>
            <p className="text-sm text-muted-foreground mt-2">
              This will scrape all wiki data and build a local cache (may take several minutes)
            </p>
          </div>
          <div>
            <button
              onClick={refreshAfterPatch}
              disabled={refreshingPatch}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
            >
              {refreshingPatch ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Refreshing After Patch...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Refresh After Patch
                </>
              )}
            </button>
            <p className="text-sm text-muted-foreground mt-2">
              Fetches latest patch version, validates endpoints, and rebuilds cache
            </p>
          </div>
        </div>

        {results && (
          <div className="bg-card rounded-lg border border-verse-glow/30 p-6 space-y-6">
            <div className="flex items-center gap-2">
              {results.success ? (
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              ) : (
                <XCircle className="w-6 h-6 text-red-500" />
              )}
              <h2 className="text-2xl font-bold">
                {results.api || 'Test Results'}
              </h2>
            </div>

            {results.summary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-secondary">
                  <div className="text-sm text-muted-foreground">SC API</div>
                  <div className="text-lg font-semibold">
                    {results.summary.scApiWorking ? (
                      <span className="text-green-500">Working</span>
                    ) : (
                      <span className="text-red-500">Failed</span>
                    )}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-secondary">
                  <div className="text-sm text-muted-foreground">Wiki API</div>
                  <div className="text-lg font-semibold">
                    {results.summary.wikiApiWorking ? (
                      <span className="text-green-500">Working</span>
                    ) : (
                      <span className="text-red-500">Failed</span>
                    )}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-secondary">
                  <div className="text-sm text-muted-foreground">Tools API</div>
                  <div className="text-lg font-semibold">
                    {results.summary.toolsApiWorking ? (
                      <span className="text-green-500">Working</span>
                    ) : (
                      <span className="text-red-500">Failed</span>
                    )}
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-secondary">
                  <div className="text-sm text-muted-foreground">Cache</div>
                  <div className="text-lg font-semibold">
                    {results.summary.cacheExists ? (
                      <span className="text-green-500">Exists</span>
                    ) : (
                      <span className="text-yellow-500">Not Built</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {results.error && (
              <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30">
                <div className="text-red-400 font-semibold">Error:</div>
                <div className="text-red-300">{results.error}</div>
              </div>
            )}

            {results.results && (
              <div className="space-y-4">
                {Object.entries(results.results).map(([key, value]) => (
                  <div key={key} className="p-4 rounded-lg bg-secondary">
                    <h3 className="font-semibold mb-2 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</h3>
                    <pre className="text-xs overflow-auto max-h-96 bg-verse-void p-4 rounded">
                      {JSON.stringify(value, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

