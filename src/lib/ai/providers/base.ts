export interface AIProvider {
  name: string;
  generateResponse(
    systemPrompt: string,
    messages: AIMessage[],
    options?: {
      maxTokens?: number;
      temperature?: number;
    }
  ): Promise<string>;
  
  streamResponse(
    systemPrompt: string,
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    options?: {
      maxTokens?: number;
      temperature?: number;
    }
  ): Promise<string>;
}

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type TaskType = 'narrative' | 'analytical' | 'conversational' | 'creative' | 'factual';

