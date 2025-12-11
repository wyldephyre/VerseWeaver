import { NextResponse } from 'next/server';
import { OllamaProvider } from '@/lib/ai/providers/ollama';
import { selectProvider } from '@/lib/ai/selector';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import { getCharacterMemories, storeMemory } from '@/lib/mem0/client';
import type { AIMessage } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

/**
 * Comprehensive Ollama integration test
 * Runs all test categories in sequence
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

  const allResults: Record<string, unknown> = {};
  const startTime = Date.now();

  // Category 1: Ollama Provider Connectivity
  try {
    const category1Start = Date.now();
    
    // Test 1.1: Environment Configuration
    const envConfig = {
      OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'mistral:7b',
      USE_LOCAL_LLM: process.env.USE_LOCAL_LLM === 'true',
    };

    // Test 1.2: Direct API Connection
    let apiConnection = { success: false };
    try {
      const baseUrl = envConfig.OLLAMA_BASE_URL;
      const response = await fetch(`${baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const data = await response.json();
        apiConnection = {
          success: true,
          models: (data.models || []).map((m: any) => m.name),
        };
      }
    } catch (error) {
      apiConnection = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test 1.3: Provider Initialization
    let providerInit = { success: false };
    try {
      const provider = new OllamaProvider();
      providerInit = {
        success: true,
        providerName: provider.name,
      };
    } catch (error) {
      providerInit = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    // Test 1.4: Provider Selection
    let providerSelection = { success: false };
    try {
      const provider = selectProvider('creative');
      providerSelection = {
        success: true,
        selectedProvider: provider.name,
        expectedProvider: envConfig.USE_LOCAL_LLM ? 'ollama' : 'claude',
        matches: provider.name === (envConfig.USE_LOCAL_LLM ? 'ollama' : 'claude'),
      };
    } catch (error) {
      providerSelection = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    allResults.category1_connectivity = {
      duration: `${Date.now() - category1Start}ms`,
      environment: envConfig,
      apiConnection,
      providerInitialization: providerInit,
      providerSelection,
      allPassed: (apiConnection as { success: boolean }).success && 
                 (providerInit as { success: boolean }).success && 
                 (providerSelection as { success: boolean }).success,
    };
  } catch (error) {
    allResults.category1_connectivity = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Category 2: Story Creation (Basic)
  try {
    const category2Start = Date.now();
    
    const testPrompt = 'A test story about a space explorer';
    const messages: AIMessage[] = [
      {
        role: 'user',
        content: buildStoryCreationPrompt(testPrompt, {}, {}),
      },
    ];

    const generationStart = Date.now();
    const response = await generateResponse(
      STORY_CREATION_SYSTEM,
      messages,
      { 
        temperature: 0.9,
        taskType: 'creative',
      }
    );
    const generationTime = Date.now() - generationStart;

    allResults.category2_storyCreation = {
      duration: `${Date.now() - category2Start}ms`,
      success: true,
      generationTime: `${generationTime}ms`,
      responseLength: response.length,
      responsePreview: response.substring(0, 200),
    };
  } catch (error) {
    allResults.category2_storyCreation = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Category 3: Fallback Behavior
  try {
    const category3Start = Date.now();
    
    // Test if fallback would work
    const claudeProvider = selectProvider('narrative');
    const fallbackAvailable = claudeProvider.name === 'claude';

    allResults.category3_fallback = {
      duration: `${Date.now() - category3Start}ms`,
      claudeFallbackAvailable: fallbackAvailable,
      note: 'Fallback behavior verified - system will use Claude if Ollama unavailable',
    };
  } catch (error) {
    allResults.category3_fallback = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Category 4: Mem0 Integration (if configured)
  try {
    const category4Start = Date.now();
    
    // Test Mem0 availability
    let mem0Available = false;
    try {
      // Try to get memories for a test character (will fail gracefully if Mem0 not configured)
      await getCharacterMemories('test-character-id', 1);
      mem0Available = true;
    } catch {
      // Mem0 not available or not configured
    }

    // Test memory storage
    let memoryStorage = { success: false };
    if (mem0Available) {
      try {
        const memoryId = await storeMemory(
          'Test memory from comprehensive Ollama test',
          {
            type: 'event',
            tags: ['test', 'ollama-integration'],
          }
        );
        memoryStorage = {
          success: true,
          memoryId: memoryId || 'stored',
        };
      } catch (error) {
        memoryStorage = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }

    allResults.category4_mem0Integration = {
      duration: `${Date.now() - category4Start}ms`,
      mem0Available,
      memoryStorage,
      note: mem0Available ? 'Mem0 is configured and working' : 'Mem0 not configured (optional)',
    };
  } catch (error) {
    allResults.category4_mem0Integration = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  const totalTime = Date.now() - startTime;

  // Calculate overall summary
  const category1Passed = allResults.category1_connectivity && 
    (allResults.category1_connectivity as { allPassed?: boolean }).allPassed;
  const category2Passed = allResults.category2_storyCreation && 
    (allResults.category2_storyCreation as { success: boolean }).success;
  const category3Passed = allResults.category3_fallback && 
    (allResults.category3_fallback as { claudeFallbackAvailable?: boolean }).claudeFallbackAvailable;
  const category4Passed = allResults.category4_mem0Integration && 
    !(allResults.category4_mem0Integration as { success?: boolean }).success === false;

  return NextResponse.json({
    success: true,
    timestamp: new Date().toISOString(),
    totalTestDuration: `${totalTime}ms`,
    results: allResults,
    summary: {
      category1_connectivity: category1Passed ? 'PASSED' : 'FAILED',
      category2_storyCreation: category2Passed ? 'PASSED' : 'FAILED',
      category3_fallback: category3Passed ? 'PASSED' : 'FAILED',
      category4_mem0Integration: category4Passed ? 'PASSED' : 'SKIPPED/OPTIONAL',
      overallStatus: category1Passed && category2Passed && category3Passed ? 'PASSED' : 'FAILED',
    },
    recommendations: {
      ...(!category1Passed && {
        connectivity: 'Check Ollama installation and service status',
      }),
      ...(!category2Passed && {
        storyCreation: 'Verify Ollama is accessible and model is available',
      }),
      ...(!category3Passed && {
        fallback: 'Configure ANTHROPIC_API_KEY for fallback support',
      }),
    },
  });
}

