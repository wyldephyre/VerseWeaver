import type { AIProvider, TaskType } from './providers/base';
import { ClaudeProvider } from './providers/claude';
import { GrokProvider } from './providers/grok';
import { GeminiProvider } from './providers/gemini';
import { OllamaProvider } from './providers/ollama';

// Provider instances (singletons)
let claudeProvider: ClaudeProvider | null = null;
let grokProvider: GrokProvider | null = null;
let geminiProvider: GeminiProvider | null = null;
let ollamaProvider: OllamaProvider | null = null;

function getClaudeProvider(): AIProvider {
  if (!claudeProvider) {
    try {
      claudeProvider = new ClaudeProvider();
    } catch (error) {
      console.warn('Claude provider not available:', error);
      return null as any;
    }
  }
  return claudeProvider;
}

function getGrokProvider(): AIProvider | null {
  if (!grokProvider) {
    try {
      grokProvider = new GrokProvider();
    } catch (error) {
      console.warn('Grok provider not available:', error);
      return null;
    }
  }
  return grokProvider;
}

function getGeminiProvider(): AIProvider | null {
  if (!geminiProvider) {
    try {
      geminiProvider = new GeminiProvider();
    } catch (error) {
      console.warn('Gemini provider not available:', error);
      return null;
    }
  }
  return geminiProvider;
}

function getOllamaProvider(): AIProvider | null {
  if (!ollamaProvider) {
    try {
      ollamaProvider = new OllamaProvider();
    } catch (error) {
      console.warn('Ollama provider not available:', error);
      return null;
    }
  }
  return ollamaProvider;
}

export function selectProvider(taskType: TaskType, context?: any): AIProvider {
  // Provider selection logic based on task type
  let primaryProvider: AIProvider | null = null;
  let fallbackProvider: AIProvider | null = null;

  switch (taskType) {
    case 'narrative':
      // Storytelling, GM responses - Claude excels at narrative
      primaryProvider = getClaudeProvider();
      fallbackProvider = getGrokProvider();
      break;

    case 'analytical':
      // Summaries, extraction, YES/NO checks - Gemini is strong at analysis
      primaryProvider = getGeminiProvider();
      fallbackProvider = getClaudeProvider();
      break;

    case 'conversational':
      // Casual banter, quick responses - Grok is conversational
      primaryProvider = getGrokProvider();
      fallbackProvider = getClaudeProvider();
      break;

    case 'creative':
      // Story creation, mission generation
      // Use local LLM if enabled and available, otherwise use Claude
      if (process.env.USE_LOCAL_LLM === 'true') {
        primaryProvider = getOllamaProvider();
        fallbackProvider = getClaudeProvider();
        if (primaryProvider) {
          console.log('[AI Provider] Using Ollama (local LLM) for creative task');
        }
      } else {
        primaryProvider = getClaudeProvider();
        fallbackProvider = getGrokProvider();
      }
      break;

    case 'factual':
      // Knowledge queries, Star Citizen facts - Gemini for accuracy
      primaryProvider = getGeminiProvider();
      fallbackProvider = getClaudeProvider();
      break;

    default:
      // Default to Claude
      primaryProvider = getClaudeProvider();
      fallbackProvider = getGrokProvider();
  }

  // Return primary if available, otherwise fallback, otherwise Claude as last resort
  if (primaryProvider) {
    return primaryProvider;
  }
  if (fallbackProvider) {
    console.warn(`Primary provider unavailable for ${taskType}, using fallback`);
    return fallbackProvider;
  }
  
  // Last resort - Claude should always be available if ANTHROPIC_API_KEY is set
  const claude = getClaudeProvider();
  if (claude) {
    console.warn(`No provider available for ${taskType}, using Claude as last resort`);
    return claude;
  }

  throw new Error('No AI providers available. Please configure at least one API key.');
}

