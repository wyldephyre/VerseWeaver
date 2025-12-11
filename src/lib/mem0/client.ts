import MemoryClient from 'mem0ai';

let mem0Client: MemoryClient | null = null;

function getMem0Client(): MemoryClient | null {
  if (mem0Client) {
    return mem0Client;
  }

  const apiKey = process.env.MEM0_API_KEY;
  if (!apiKey) {
    console.warn('MEM0_API_KEY not set - Mem0 features will be disabled');
    return null;
  }

  try {
    mem0Client = new MemoryClient({
      apiKey,
    });
    return mem0Client;
  } catch (error) {
    console.error('Failed to initialize Mem0 client:', error);
    return null;
  }
}

export interface MemoryMetadata {
  storyId?: string;
  characterId?: string;
  type?: 'origin' | 'narrative' | 'summary' | 'event' | 'correction';
  tags?: string[];
  category?: string; // For corrections: 'lore', 'location', 'ship', etc.
  context?: string; // Optional context for corrections
}

export async function storeMemory(
  content: string,
  metadata: MemoryMetadata = {}
): Promise<string | null> {
  const client = getMem0Client();
  if (!client) {
    return null;
  }

  try {
    const userId = metadata.storyId || metadata.characterId || 'default';
    const memory = await client.memories.create({
      messages: [{ role: 'user', content }],
      user_id: userId,
      metadata: {
        storyId: metadata.storyId,
        characterId: metadata.characterId,
        type: metadata.type,
        tags: metadata.tags || [],
      },
    });

    return (memory as any)?.id || null;
  } catch (error) {
    console.error('Failed to store memory:', error);
    return null;
  }
}

export async function searchMemories(
  query: string,
  filters?: {
    storyId?: string;
    characterId?: string;
    type?: string;
    limit?: number;
  }
): Promise<any[]> {
  const client = getMem0Client();
  if (!client) {
    return [];
  }

  try {
    const userId = filters?.storyId || filters?.characterId || 'default';
    const results = await client.memories.search({
      query,
      user_id: userId,
      limit: filters?.limit || 5,
      filters: filters ? {
        storyId: filters.storyId,
        characterId: filters.characterId,
        type: filters.type,
      } : undefined,
    });

    return (results as any) || [];
  } catch (error) {
    console.error('Failed to search memories:', error);
    return [];
  }
}

export async function getRelatedMemories(
  storyId: string,
  limit: number = 5
): Promise<any[]> {
  return searchMemories('', {
    storyId,
    limit,
  });
}

export async function getCharacterMemories(
  characterId: string,
  limit: number = 5
): Promise<any[]> {
  return searchMemories('', {
    characterId,
    limit,
  });
}

// ============================================
// CORRECTION FUNCTIONS
// ============================================

export interface CorrectionData {
  incorrect: string;
  correct: string;
  category: 'lore' | 'location' | 'ship' | 'faction' | 'npc' | 'event' | 'other';
  context?: string;
}

export interface StoredCorrection extends CorrectionData {
  memoryId: string;
  createdAt?: string;
}

export async function storeCorrection(
  storyId: string,
  characterId: string,
  correction: CorrectionData
): Promise<string | null> {
  const content = `CORRECTION: ${correction.incorrect} → ${correction.correct}${correction.context ? `\nContext: ${correction.context}` : ''}`;
  
  return storeMemory(content, {
    storyId,
    characterId,
    type: 'correction',
    tags: ['correction', 'lore', correction.category],
    category: correction.category,
    context: correction.context,
  });
}

export async function getCorrections(
  storyId: string,
  characterId?: string
): Promise<StoredCorrection[]> {
  const client = getMem0Client();
  if (!client) {
    return [];
  }

  try {
    const userId = storyId || characterId || 'default';
    const results = await client.memories.search({
      query: 'correction',
      user_id: userId,
      limit: 100, // Get all corrections
      filters: {
        storyId,
        characterId,
        type: 'correction',
      },
    });

    // Parse corrections from Mem0 results
    const corrections: StoredCorrection[] = (results as any[] || []).map((memory: any) => {
      const content = memory.memory || memory.content || '';
      // Parse "CORRECTION: incorrect → correct\nContext: ..."
      const match = content.match(/CORRECTION:\s*(.+?)\s*→\s*(.+?)(?:\nContext:\s*(.+))?$/s);
      
      if (match) {
        return {
          memoryId: memory.id || memory.memory_id || '',
          incorrect: match[1].trim(),
          correct: match[2].trim(),
          category: (memory.metadata?.category || 'other') as CorrectionData['category'],
          context: match[3]?.trim() || memory.metadata?.context || undefined,
          createdAt: memory.created_at || memory.createdAt,
        };
      }
      
      // Fallback parsing
      return {
        memoryId: memory.id || memory.memory_id || '',
        incorrect: 'Unknown',
        correct: content,
        category: (memory.metadata?.category || 'other') as CorrectionData['category'],
        context: memory.metadata?.context,
        createdAt: memory.created_at || memory.createdAt,
      };
    });

    return corrections;
  } catch (error) {
    console.error('Failed to get corrections:', error);
    return [];
  }
}

export async function updateCorrection(
  memoryId: string,
  storyId: string,
  characterId: string,
  correction: CorrectionData
): Promise<boolean> {
  const client = getMem0Client();
  if (!client) {
    return false;
  }

  try {
    // Mem0 doesn't have a reliable update method, so we delete and recreate
    await deleteCorrection(memoryId);
    const newMemoryId = await storeCorrection(storyId, characterId, correction);
    return newMemoryId !== null;
  } catch (error) {
    console.error('Failed to update correction:', error);
    return false;
  }
}

export async function deleteCorrection(memoryId: string): Promise<boolean> {
  const client = getMem0Client();
  if (!client) {
    return false;
  }

  try {
    await client.memories.delete({ id: memoryId });
    return true;
  } catch (error) {
    console.error('Failed to delete correction:', error);
    return false;
  }
}

