import { NextRequest, NextResponse } from 'next/server';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';

export const dynamic = 'force-dynamic';

/**
 * Test Ollama performance metrics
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
      iterations = 3,
      testPrompt = 'Create a short story about a space explorer discovering an ancient artifact.',
      useOllama = true,
    } = body;

    const results: Record<string, unknown> = {};
    const startTime = Date.now();

    // Test 1: Single Request Performance
    const singleRequestTimes: number[] = [];
    const singleRequestResults: unknown[] = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const requestStart = Date.now();
        const messages: AIMessage[] = [
          {
            role: 'user',
            content: buildStoryCreationPrompt(testPrompt, {}, {}),
          },
        ];

        const response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.9,
            taskType: useOllama ? 'creative' : 'narrative', // creative = Ollama, narrative = Claude
          }
        );

        const requestTime = Date.now() - requestStart;
        singleRequestTimes.push(requestTime);
        singleRequestResults.push({
          iteration: i + 1,
          responseTime: requestTime,
          responseLength: response.length,
          success: true,
        });
      } catch (error) {
        singleRequestResults.push({
          iteration: i + 1,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const avgTime = singleRequestTimes.length > 0
      ? singleRequestTimes.reduce((a, b) => a + b, 0) / singleRequestTimes.length
      : 0;
    const minTime = singleRequestTimes.length > 0 ? Math.min(...singleRequestTimes) : 0;
    const maxTime = singleRequestTimes.length > 0 ? Math.max(...singleRequestTimes) : 0;

    results.singleRequestPerformance = {
      iterations,
      provider: useOllama ? 'ollama (local)' : 'claude (external)',
      averageTime: `${Math.round(avgTime)}ms`,
      minTime: `${minTime}ms`,
      maxTime: `${maxTime}ms`,
      results: singleRequestResults,
    };

    // Test 2: Concurrent Requests Performance
    try {
      const concurrentStart = Date.now();
      const concurrentCount = 3;
      
      const concurrentPromises = Array.from({ length: concurrentCount }, async (_, i) => {
        const requestStart = Date.now();
        try {
          const messages: AIMessage[] = [
            {
              role: 'user',
              content: buildStoryCreationPrompt(`${testPrompt} (Request ${i + 1})`, {}, {}),
            },
          ];

          const response = await generateResponse(
            STORY_CREATION_SYSTEM,
            messages,
            { 
              temperature: 0.9,
              taskType: useOllama ? 'creative' : 'narrative',
            }
          );

          return {
            request: i + 1,
            success: true,
            responseTime: Date.now() - requestStart,
            responseLength: response.length,
          };
        } catch (error) {
          return {
            request: i + 1,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          };
        }
      });

      const concurrentResults = await Promise.all(concurrentPromises);
      const concurrentTime = Date.now() - concurrentStart;

      const successfulRequests = concurrentResults.filter(r => r.success).length;
      const avgConcurrentTime = concurrentResults
        .filter(r => r.success && 'responseTime' in r)
        .reduce((sum, r) => sum + (r.responseTime as number || 0), 0) / successfulRequests;

      results.concurrentRequestsPerformance = {
        concurrentCount,
        provider: useOllama ? 'ollama (local)' : 'claude (external)',
        totalTime: `${concurrentTime}ms`,
        averageTimePerRequest: `${Math.round(avgConcurrentTime)}ms`,
        successfulRequests,
        failedRequests: concurrentCount - successfulRequests,
        results: concurrentResults,
      };
    } catch (error) {
      results.concurrentRequestsPerformance = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    const totalTime = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      totalTestDuration: `${totalTime}ms`,
      testConfiguration: {
        iterations,
        testPrompt,
        useOllama,
        provider: useOllama ? 'ollama (local LLM)' : 'claude (external API)',
      },
      results,
      summary: {
        singleRequestAvg: `${Math.round(avgTime)}ms`,
        singleRequestMin: `${minTime}ms`,
        singleRequestMax: `${maxTime}ms`,
        concurrentTestCompleted: results.concurrentRequestsPerformance && !(results.concurrentRequestsPerformance as { success?: boolean }).success === false,
      },
      recommendations: {
        ...(avgTime > 10000 && {
          performance: 'Response times are slow - consider using a smaller model or optimizing prompts',
        }),
        ...(useOllama && avgTime < 5000 && {
          performance: 'Ollama performance is good - local LLM is working efficiently',
        }),
      },
    });
  } catch (error) {
    console.error('Performance test error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

