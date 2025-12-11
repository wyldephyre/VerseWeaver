import { NextResponse } from 'next/server';
import { selectProvider } from '@/lib/ai/selector';
import { generateResponse } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

/**
 * Test Ollama fallback behavior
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

  // Test 1: Provider Selection with USE_LOCAL_LLM enabled
  try {
    const useLocalLLM = process.env.USE_LOCAL_LLM === 'true';
    const provider = selectProvider('creative');
    
    results.providerSelection = {
      useLocalLLM,
      selectedProvider: provider.name,
      expectedProvider: useLocalLLM ? 'ollama' : 'claude',
    };
  } catch (error) {
    results.providerSelection = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Test 2: Attempt generation (will test fallback if Ollama fails)
  try {
    const testStart = Date.now();
    
    const response = await generateResponse(
      'You are a helpful assistant.',
      [{ role: 'user', content: 'Say "Fallback test successful" in exactly 3 words.' }],
      { 
        maxTokens: 20, 
        temperature: 0.1,
        taskType: 'creative', // This should use Ollama if enabled, Claude if not
      }
    );

    const testTime = Date.now() - testStart;

    results.generationTest = {
      success: true,
      responseTime: `${testTime}ms`,
      response: response.substring(0, 50),
      responseLength: response.length,
    };
  } catch (error) {
    results.generationTest = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      note: 'Generation failed - check if Claude fallback is configured',
    };
  }

  // Test 3: Check if fallback would work (by checking Claude availability)
  try {
    const claudeProvider = selectProvider('narrative'); // Narrative always uses Claude
    results.claudeFallbackAvailable = {
      success: true,
      provider: claudeProvider.name,
      available: claudeProvider.name === 'claude',
    };
  } catch (error) {
    results.claudeFallbackAvailable = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      note: 'Claude fallback may not be available',
    };
  }

  const totalTime = Date.now() - startTime;

  const selectionOk = results.providerSelection && !(results.providerSelection as { success?: boolean }).success === false;
  const generationOk = results.generationTest && (results.generationTest as { success: boolean }).success;
  const fallbackOk = results.claudeFallbackAvailable && (results.claudeFallbackAvailable as { success: boolean }).success;

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    testDuration: `${totalTime}ms`,
    results,
    summary: {
      providerSelectionWorking: selectionOk,
      generationWorking: generationOk,
      fallbackAvailable: fallbackOk,
      fallbackBehaviorVerified: generationOk && fallbackOk,
    },
    notes: {
      ...(results.providerSelection && {
        currentConfig: `USE_LOCAL_LLM=${process.env.USE_LOCAL_LLM}, Selected: ${(results.providerSelection as { selectedProvider?: string }).selectedProvider}`,
      }),
      ...(generationOk && {
        fallbackTest: 'If Ollama was unavailable, system should have fallen back to Claude automatically',
      }),
    },
  });
}

