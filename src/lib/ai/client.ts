import { selectProvider } from './selector';
import type { TaskType } from './providers/base';
import type { AIMessage } from './providers/base';

export type { AIMessage } from './providers/base';
export type { TaskType } from './providers/base';

export const MAX_TOKENS = 4096;

/**
 * Validates and cleans AI response to remove any fabricated player text
 */
function validateResponse(response: string): string {
  let cleaned = response;
  
  // Remove any "PLAYER:" prefixes that the AI might have fabricated
  cleaned = cleaned.replace(/^PLAYER:\s*/gim, '').trim();
  
  // Remove any lines that start with "PLAYER:" (AI fabricating conversation)
  cleaned = cleaned.split('\n')
    .filter(line => {
      const trimmed = line.trim();
      // Remove PLAYER: prefixes
      if (trimmed.match(/^PLAYER:\s*/i)) return false;
      // Remove lines that look like player responses (common patterns)
      if (trimmed.match(/^(As we|When you|You might|You could|You should|You would|I'd|I'll|I'm|I've|I think|I feel|I want)/i)) {
        // But allow if it's clearly part of the AI's question (contains question mark)
        if (trimmed.includes('?')) return true;
        return false;
      }
      return true;
    })
    .join('\n')
    .trim();
  
  // Remove any embedded player dialogue in quotes that looks fabricated
  // Pattern: "I'd like to..." or "As we..." at the start of sentences
  cleaned = cleaned.replace(/^["'](As we|When you|You might|I'd|I'll|I'm|I've)[^"']*["']/gim, '').trim();
  
  // Log warning if we detected fabrication
  if (response !== cleaned) {
    console.warn('[AI Client] Detected and removed fabricated player response from AI output');
    console.warn('[AI Client] Original:', response.substring(0, 200));
    console.warn('[AI Client] Cleaned:', cleaned.substring(0, 200));
  }
  
  return cleaned;
}

export async function generateResponse(
  systemPrompt: string,
  messages: AIMessage[],
  options?: {
    maxTokens?: number;
    temperature?: number;
    taskType?: TaskType;
  }
): Promise<string> {
  const taskType = options?.taskType || 'creative';
  const provider = selectProvider(taskType);
  
  try {
    const response = await provider.generateResponse(systemPrompt, messages, {
      maxTokens: options?.maxTokens,
      temperature: options?.temperature,
    });
    return validateResponse(response);
  } catch (error) {
    console.error(`Provider ${provider.name} failed, attempting fallback:`, error);
    // Fallback to Claude if primary provider fails
    const fallbackProvider = selectProvider('creative');
    if (fallbackProvider.name !== provider.name) {
      const response = await fallbackProvider.generateResponse(systemPrompt, messages, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });
      return validateResponse(response);
    }
    throw error;
  }
}

export async function streamResponse(
  systemPrompt: string,
  messages: AIMessage[],
  onChunk: (chunk: string) => void,
  options?: {
    maxTokens?: number;
    temperature?: number;
    taskType?: TaskType;
  }
): Promise<string> {
  const taskType = options?.taskType || 'creative';
  const provider = selectProvider(taskType);
  
  try {
    const fullResponse = await provider.streamResponse(systemPrompt, messages, onChunk, {
      maxTokens: options?.maxTokens,
      temperature: options?.temperature,
    });
    return validateResponse(fullResponse);
  } catch (error) {
    console.error(`Provider ${provider.name} failed, attempting fallback:`, error);
    // Fallback to Claude if primary provider fails
    const fallbackProvider = selectProvider('creative');
    if (fallbackProvider.name !== provider.name) {
      const fullResponse = await fallbackProvider.streamResponse(systemPrompt, messages, onChunk, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });
      return validateResponse(fullResponse);
    }
    throw error;
  }
}
