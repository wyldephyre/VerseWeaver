import { NextResponse } from 'next/server';
import { OllamaProvider } from '@/lib/ai/providers/ollama';
import { selectProvider } from '@/lib/ai/selector';

export const dynamic = 'force-dynamic';

/**
 * Test Ollama provider connectivity and configuration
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

  const results: Record<string, unknown> = {};
  const startTime = Date.now();

  // Test 1: Environment Configuration
  try {
    results.environment = {
      success: true,
      OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'mistral:7b',
      USE_LOCAL_LLM: process.env.USE_LOCAL_LLM === 'true',
      configured: true,
    };
  } catch (error) {
    results.environment = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Test 2: Direct Ollama API Connection
  try {
    const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    const apiTestStart = Date.now();
    
    const response = await fetch(`${baseUrl}/api/tags`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000), // 5 second timeout
    });

    const apiTestTime = Date.now() - apiTestStart;

    if (response.ok) {
      const data = await response.json();
      results.directApiConnection = {
        success: true,
        status: response.status,
        responseTime: `${apiTestTime}ms`,
        models: data.models || [],
        modelCount: (data.models || []).length,
      };
    } else {
      results.directApiConnection = {
        success: false,
        status: response.status,
        error: `HTTP ${response.status}`,
      };
    }
  } catch (error) {
    results.directApiConnection = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      note: 'Ollama service may not be running',
    };
  }

  // Test 3: Provider Initialization
  try {
    const provider = new OllamaProvider();
    results.providerInitialization = {
      success: true,
      providerName: provider.name,
      baseUrl: (provider as any).baseUrl,
      model: (provider as any).model,
      timeout: (provider as any).timeout,
    };
  } catch (error) {
    results.providerInitialization = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Test 4: Provider Selection for Creative Tasks
  try {
    const useLocalLLM = process.env.USE_LOCAL_LLM === 'true';
    const provider = selectProvider('creative');
    
    results.providerSelection = {
      success: true,
      useLocalLLM,
      selectedProvider: provider.name,
      expectedProvider: useLocalLLM ? 'ollama' : 'claude',
      matches: provider.name === (useLocalLLM ? 'ollama' : 'claude'),
    };
  } catch (error) {
    results.providerSelection = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Test 5: Simple Generation Test (if Ollama is available)
  if (results.directApiConnection && (results.directApiConnection as { success: boolean }).success) {
    try {
      const provider = new OllamaProvider();
      const testStart = Date.now();
      
      const response = await provider.generateResponse(
        'You are a helpful assistant.',
        [{ role: 'user', content: 'Say "Hello, Ollama is working!" in exactly 5 words.' }],
        { maxTokens: 20, temperature: 0.1 }
      );

      const testTime = Date.now() - testStart;

      results.generationTest = {
        success: true,
        responseTime: `${testTime}ms`,
        response: response.substring(0, 100), // First 100 chars
        responseLength: response.length,
      };
    } catch (error) {
      results.generationTest = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        note: 'Generation test failed - check Ollama model availability',
      };
    }
  } else {
    results.generationTest = {
      success: false,
      skipped: true,
      reason: 'Ollama API not accessible',
    };
  }

  const totalTime = Date.now() - startTime;

  // Summary
  const envOk = results.environment && (results.environment as { success: boolean }).success;
  const apiOk = results.directApiConnection && (results.directApiConnection as { success: boolean }).success;
  const providerOk = results.providerInitialization && (results.providerInitialization as { success: boolean }).success;
  const selectionOk = results.providerSelection && (results.providerSelection as { success: boolean }).success;
  const generationOk = results.generationTest && (results.generationTest as { success: boolean }).success;

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    testDuration: `${totalTime}ms`,
    results,
    summary: {
      environmentConfigured: envOk,
      ollamaApiAccessible: apiOk,
      providerInitialized: providerOk,
      providerSelectionWorking: selectionOk,
      generationWorking: generationOk,
      allTestsPassed: envOk && apiOk && providerOk && selectionOk,
    },
    recommendations: {
      ...(!envOk && { environment: 'Check .env file configuration' }),
      ...(!apiOk && { ollama: 'Verify Ollama service is running: ollama list' }),
      ...(!providerOk && { provider: 'Check OllamaProvider implementation' }),
      ...(!selectionOk && { selection: 'Verify USE_LOCAL_LLM environment variable' }),
      ...(!generationOk && apiOk && { generation: 'Check model availability: ollama pull mistral:7b' }),
    },
  });
}

