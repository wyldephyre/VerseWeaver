import Anthropic from '@anthropic-ai/sdk';

export const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    })
  : null;

export const AI_MODEL = 'claude-sonnet-4-20250514';
export const MAX_TOKENS = 4096;

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function generateResponse(
  systemPrompt: string,
  messages: AIMessage[],
  options?: {
    maxTokens?: number;
    temperature?: number;
  }
): Promise<string> {
  if (!anthropic) {
    throw new Error('ANTHROPIC_API_KEY environment variable is required');
  }
  
  const response = await anthropic.messages.create({
    model: AI_MODEL,
    max_tokens: options?.maxTokens ?? MAX_TOKENS,
    temperature: options?.temperature ?? 0.8,
    system: systemPrompt,
    messages: messages.map(m => ({
      role: m.role,
      content: m.content,
    })),
  });

  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock?.type === 'text' ? textBlock.text : '';
}

export async function streamResponse(
  systemPrompt: string,
  messages: AIMessage[],
  onChunk: (chunk: string) => void,
  options?: {
    maxTokens?: number;
    temperature?: number;
  }
): Promise<string> {
  if (!anthropic) {
    throw new Error('ANTHROPIC_API_KEY environment variable is required');
  }
  
  let fullResponse = '';

  const stream = anthropic.messages.stream({
    model: AI_MODEL,
    max_tokens: options?.maxTokens ?? MAX_TOKENS,
    temperature: options?.temperature ?? 0.8,
    system: systemPrompt,
    messages: messages.map(m => ({
      role: m.role,
      content: m.content,
    })),
  });

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      const text = event.delta.text;
      fullResponse += text;
      onChunk(text);
    }
  }

  return fullResponse;
}
