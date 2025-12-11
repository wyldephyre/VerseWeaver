import Anthropic from '@anthropic-ai/sdk';
import type { AIProvider, AIMessage } from './base';

export class ClaudeProvider implements AIProvider {
  name = 'claude';
  private client: Anthropic;
  private model = 'claude-sonnet-4-20250514';
  private maxTokens = 4096;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    this.client = new Anthropic({ apiKey });
  }

  async generateResponse(
    systemPrompt: string,
    messages: AIMessage[],
    options?: {
      maxTokens?: number;
      temperature?: number;
    }
  ): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: options?.maxTokens ?? this.maxTokens,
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

  async streamResponse(
    systemPrompt: string,
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    options?: {
      maxTokens?: number;
      temperature?: number;
    }
  ): Promise<string> {
    let fullResponse = '';

    const stream = this.client.messages.stream({
      model: this.model,
      max_tokens: options?.maxTokens ?? this.maxTokens,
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
}

