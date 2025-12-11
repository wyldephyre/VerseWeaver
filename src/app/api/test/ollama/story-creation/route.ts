import { NextRequest, NextResponse } from 'next/server';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import { getCharacterMemories, searchMemories, storeMemory } from '@/lib/mem0/client';
import type { AIMessage } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

/**
 * Test story creation with Ollama and Mem0 integration
 * Only available in development mode
 */
export async function POST(request: NextRequest) {
  // Gate test routes to development only
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const {
      masterPrompt = 'A test story about exploring a derelict space station',
      characterId,
      storyId,
      testMem0 = true,
    } = body;

    const results: Record<string, unknown> = {};
    const startTime = Date.now();

    // Test 1: Mem0 Context Retrieval (if characterId provided)
    if (testMem0 && characterId) {
      try {
        const mem0Start = Date.now();
        const characterMemories = await getCharacterMemories(characterId, 5);
        const mem0Time = Date.now() - mem0Start;

        results.mem0ContextRetrieval = {
          success: true,
          responseTime: `${mem0Time}ms`,
          memoryCount: characterMemories.length,
          memories: characterMemories.slice(0, 3).map((m: any) => ({
            content: (m.memory || m.content || JSON.stringify(m)).substring(0, 100),
            metadata: m.metadata || {},
          })),
        };

        // Test story memories if storyId provided
        if (storyId) {
          const storyMemories = await searchMemories('', {
            storyId,
            limit: 5,
          });
          results.mem0StoryContext = {
            success: true,
            memoryCount: storyMemories.length,
            memories: storyMemories.slice(0, 3).map((m: any) => ({
              content: (m.memory || m.content || JSON.stringify(m)).substring(0, 100),
            })),
          };
        }
      } catch (error) {
        results.mem0ContextRetrieval = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          note: 'Mem0 may not be configured or character has no memories',
        };
      }
    } else {
      results.mem0ContextRetrieval = {
        skipped: true,
        reason: characterId ? 'testMem0=false' : 'No characterId provided',
      };
    }

    // Test 2: Build prompt with context
    let memoryContext = '';
    if (testMem0 && characterId && results.mem0ContextRetrieval && (results.mem0ContextRetrieval as { success?: boolean }).success) {
      const characterMemories = await getCharacterMemories(characterId, 5);
      if (characterMemories.length > 0) {
        memoryContext = '\n\n## RELEVANT CHARACTER CONTEXT\n';
        memoryContext += characterMemories
          .map((m: any) => `- ${m.memory || m.content || JSON.stringify(m)}`)
          .join('\n');
        memoryContext += '\n';
      }
    }

    const basePrompt = buildStoryCreationPrompt(masterPrompt, {}, {});
    const promptWithContext = basePrompt + memoryContext;

    results.promptBuilding = {
      success: true,
      basePromptLength: basePrompt.length,
      contextLength: memoryContext.length,
      totalPromptLength: promptWithContext.length,
      hasContext: memoryContext.length > 0,
    };

    // Test 3: Story generation with Ollama (creative task)
    try {
      const generationStart = Date.now();
      
      const messages: AIMessage[] = [
        {
          role: 'user',
          content: promptWithContext,
        },
      ];

      const response = await generateResponse(
        STORY_CREATION_SYSTEM,
        messages,
        { 
          temperature: 0.9,
          taskType: 'creative', // This should use Ollama if enabled
        }
      );

      const generationTime = Date.now() - generationStart;

      results.storyGeneration = {
        success: true,
        responseTime: `${generationTime}ms`,
        responseLength: response.length,
        responsePreview: response.substring(0, 200),
        fullResponse: response,
      };
    } catch (error) {
      results.storyGeneration = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        note: 'Story generation failed - check Ollama connectivity or Claude fallback',
      };
    }

    // Test 4: Mem0 Memory Storage (if generation succeeded)
    if (results.storyGeneration && (results.storyGeneration as { success: boolean }).success) {
      try {
        const storageStart = Date.now();
        const memoryId = await storeMemory(
          `Test Story Creation: ${masterPrompt}\nAI Response: ${(results.storyGeneration as { fullResponse?: string }).fullResponse?.substring(0, 500)}`,
          {
            characterId,
            storyId,
            type: 'origin',
            tags: ['test', 'story-creation'],
          }
        );
        const storageTime = Date.now() - storageStart;

        results.mem0Storage = {
          success: true,
          responseTime: `${storageTime}ms`,
          memoryId: memoryId || 'stored (no ID returned)',
        };
      } catch (error) {
        results.mem0Storage = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          note: 'Mem0 storage failed - may not be configured',
        };
      }
    } else {
      results.mem0Storage = {
        skipped: true,
        reason: 'Story generation did not succeed',
      };
    }

    const totalTime = Date.now() - startTime;

    const mem0Ok = !testMem0 || !characterId || (results.mem0ContextRetrieval && (results.mem0ContextRetrieval as { success?: boolean }).success !== false);
    const promptOk = results.promptBuilding && (results.promptBuilding as { success: boolean }).success;
    const generationOk = results.storyGeneration && (results.storyGeneration as { success: boolean }).success;
    const storageOk = !testMem0 || !generationOk || (results.mem0Storage && (results.mem0Storage as { success: boolean }).success);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      testDuration: `${totalTime}ms`,
      testConfiguration: {
        masterPrompt,
        characterId: characterId || 'none',
        storyId: storyId || 'none',
        testMem0,
      },
      results,
      summary: {
        mem0ContextRetrieved: mem0Ok,
        promptBuilt: promptOk,
        storyGenerated: generationOk,
        memoryStored: storageOk,
        allTestsPassed: mem0Ok && promptOk && generationOk,
      },
      performance: {
        totalTime: `${totalTime}ms`,
        generationTime: results.storyGeneration ? (results.storyGeneration as { responseTime?: string }).responseTime : 'N/A',
        mem0Time: results.mem0ContextRetrieval ? (results.mem0ContextRetrieval as { responseTime?: string }).responseTime : 'N/A',
      },
    });
  } catch (error) {
    console.error('Story creation test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

