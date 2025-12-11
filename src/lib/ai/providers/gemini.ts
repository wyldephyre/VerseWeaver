import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIProvider, AIMessage } from './base';

export class GeminiProvider implements AIProvider {
  name = 'gemini';
  private client: GoogleGenerativeAI;
  private model = 'gemini-1.5-pro';

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Allow structure to exist even without API key - will throw when used
      this.client = null as any;
      return;
    }
    this.client = new GoogleGenerativeAI(apiKey);
  }

  async generateResponse(
    systemPrompt: string,
    messages: AIMessage[],
    options?: {
      maxTokens?: number;
      temperature?: number;
    }
  ): Promise<string> {
    if (!this.client) {
      throw new Error('GEMINI_API_KEY environment variable is required. Please add it to your .env file.');
    }

    const model = this.client.getGenerativeModel({ 
      model: this.model,
      generationConfig: {
        maxOutputTokens: options?.maxTokens ?? 4096,
        temperature: options?.temperature ?? 0.8,
      },
    });

    // Combine system prompt with messages
    const prompt = `${systemPrompt}\n\n${messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')}\n\nAssistant:`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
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
    if (!this.client) {
      throw new Error('GEMINI_API_KEY environment variable is required. Please add it to your .env file.');
    }

    const model = this.client.getGenerativeModel({ 
      model: this.model,
      generationConfig: {
        maxOutputTokens: options?.maxTokens ?? 4096,
        temperature: options?.temperature ?? 0.8,
      },
    });

    const prompt = `${systemPrompt}\n\n${messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')}\n\nAssistant:`;

    const result = await model.generateContentStream(prompt);
    let fullResponse = '';

    for await (const chunk of result.stream) {
      const text = chunk.text();
      fullResponse += text;
      onChunk(text);
    }

    return fullResponse;
  }
}

