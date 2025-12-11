import { generateResponse, streamResponse, type AIMessage } from './client';
import { buildGMSystemPrompt, buildMissionGenerationPrompt, buildSessionSummaryPrompt } from './prompts';
import type { Character, Story, PlotThread, Contract, NPC, Message, GMResponse } from '@/types';
import db from '@/lib/db';
import { searchMemories, storeMemory, getRelatedMemories, getCorrections } from '@/lib/mem0/client';

interface GMContext {
  character: Character;
  story: Story;
  activeThreads: PlotThread[];
  activeContracts: Contract[];
  npcs: NPC[];
  recentMessages: Message[];
  locationInfo?: string;
}

export class GameMaster {
  private context: GMContext;
  private systemPrompt: string;

  constructor(context: GMContext) {
    this.context = context;
    this.systemPrompt = buildGMSystemPrompt({
      character: context.character,
      story: context.story,
      activeThreads: context.activeThreads,
      activeContracts: context.activeContracts,
      npcs: context.npcs,
      locationInfo: context.locationInfo,
    });
  }

  async respond(playerMessage: string): Promise<string> {
    // Search for related memories to enhance context
    const relatedMemories = await getRelatedMemories(this.context.story.id, 5);
    const memoryContext = relatedMemories.length > 0
      ? `\n\nRelevant past events:\n${relatedMemories.map((m: any) => `- ${m.memory || m.content || ''}`).join('\n')}`
      : '';

    // Get corrections - these have HIGH PRIORITY
    const corrections = await getCorrections(this.context.story.id, this.context.character.id);
    const correctionsContext = corrections.length > 0
      ? `\n\n## CRITICAL LORE CORRECTIONS (HIGHEST PRIORITY)\n` +
        `The following corrections MUST be used instead of any conflicting information:\n` +
        corrections.map(c => 
          `- [${c.category.toUpperCase()}] "${c.incorrect}" is INCORRECT. Use "${c.correct}" instead.${c.context ? ` Context: ${c.context}` : ''}`
        ).join('\n') +
        `\n\nALWAYS use the corrected information above. Never use the incorrect versions.`
      : '';

    const messages: AIMessage[] = [
      // Include recent conversation history for context
      ...this.context.recentMessages.slice(-10).map(m => ({
        role: (m.role === 'PLAYER' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      })),
      // Add the new player message with memory context and corrections
      { role: 'user' as const, content: playerMessage + correctionsContext + memoryContext },
    ];

    const response = await generateResponse(this.systemPrompt, messages, {
      temperature: 0.8, // Creative but coherent
      taskType: 'narrative', // GM responses are narrative/storytelling
    });

    // Store the interaction as a memory
    await storeMemory(
      `Player: ${playerMessage}\nGM: ${response}`,
      {
        storyId: this.context.story.id,
        characterId: this.context.character.id,
        type: 'narrative',
        tags: ['gm-response', 'interaction'],
      }
    );

    return response;
  }

  async respondStream(
    playerMessage: string,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    // Get corrections - these have HIGH PRIORITY
    const corrections = await getCorrections(this.context.story.id, this.context.character.id);
    const correctionsContext = corrections.length > 0
      ? `\n\n## CRITICAL LORE CORRECTIONS (HIGHEST PRIORITY)\n` +
        `The following corrections MUST be used instead of any conflicting information:\n` +
        corrections.map(c => 
          `- [${c.category.toUpperCase()}] "${c.incorrect}" is INCORRECT. Use "${c.correct}" instead.${c.context ? ` Context: ${c.context}` : ''}`
        ).join('\n') +
        `\n\nALWAYS use the corrected information above. Never use the incorrect versions.`
      : '';

    const messages: AIMessage[] = [
      ...this.context.recentMessages.slice(-10).map(m => ({
        role: (m.role === 'PLAYER' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      })),
      { role: 'user' as const, content: playerMessage + correctionsContext },
    ];

    return streamResponse(this.systemPrompt, messages, onChunk, {
      temperature: 0.8,
      taskType: 'narrative', // GM responses are narrative/storytelling
    });
  }

  async generateMission(): Promise<string> {
    const prompt = buildMissionGenerationPrompt({
      character: this.context.character,
      story: this.context.story,
      existingThreads: this.context.activeThreads,
      recentEvents: this.context.recentMessages
        .filter(m => m.role === 'GM')
        .slice(-3)
        .map(m => m.content.substring(0, 200)),
    });

    return generateResponse(this.systemPrompt, [
      { role: 'user', content: prompt },
    ], {
      taskType: 'creative', // Mission generation is creative
    });
  }

  async summarizeSession(sessionMessages: Message[]): Promise<{
    summary: string;
    keyEvents: string[];
  }> {
    const prompt = buildSessionSummaryPrompt(sessionMessages);
    
    const response = await generateResponse(
      'You are a story summarizer. Extract key events and write concise summaries.',
      [{ role: 'user', content: prompt }],
      { 
        temperature: 0.3, // More deterministic for summaries
        taskType: 'analytical', // Summaries are analytical tasks
      }
    );

    // Parse key events from the response
    const keyEvents = extractKeyEvents(response);
    
    return {
      summary: response,
      keyEvents,
    };
  }

  updateContext(updates: Partial<GMContext>): void {
    this.context = { ...this.context, ...updates };
    this.systemPrompt = buildGMSystemPrompt({
      character: this.context.character,
      story: this.context.story,
      activeThreads: this.context.activeThreads,
      activeContracts: this.context.activeContracts,
      npcs: this.context.npcs,
      locationInfo: this.context.locationInfo,
    });
  }
}

// Helper to extract key events from summary
function extractKeyEvents(summary: string): string[] {
  const events: string[] = [];
  
  // Look for bullet points or numbered items
  const bulletMatches = summary.match(/[-•*]\s*(.+)/g);
  if (bulletMatches) {
    events.push(...bulletMatches.map(m => m.replace(/^[-•*]\s*/, '').trim()));
  }

  // If no bullets found, extract sentences that seem like events
  if (events.length === 0) {
    const sentences = summary.split(/[.!?]+/).filter(s => s.trim().length > 20);
    events.push(...sentences.slice(0, 5).map(s => s.trim()));
  }

  return events.slice(0, 10); // Cap at 10 events
}

// Factory function to create GM with full context from database
export async function createGameMaster(storyId: string): Promise<GameMaster> {
  const story = await db.story.findUnique({
    where: { id: storyId },
    include: {
      character: true,
      plotThreads: {
        where: { status: 'ACTIVE' },
        include: { relatedNPCs: { include: { npc: true } } },
      },
      contracts: {
        where: { status: { in: ['OFFERED', 'ACTIVE'] } },
        include: { giver: true },
      },
      sessions: {
        orderBy: { startedAt: 'desc' },
        take: 1,
        include: {
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 20,
          },
        },
      },
    },
  });

  if (!story) {
    throw new Error(`Story not found: ${storyId}`);
  }

  const npcs = await db.nPC.findMany({
    where: { characterId: story.characterId },
  });

  const recentMessages = story.sessions[0]?.messages.reverse() || [];

  // Get location context with cached lore
  let locationInfo: string | undefined;
  if (story.character.currentLocation) {
    try {
      const { getLocationContext } = await import('@/lib/sc/api');
      locationInfo = await getLocationContext(story.character.currentLocation);
    } catch (error) {
      console.warn('Failed to get location context:', error);
    }
  }

  // Add cached lore context if available
  let loreContext = '';
  try {
    const { getCachedShips, getCachedLocations, getCachedLore } = await import('@/lib/sc/lore-cache');
    const [ships, locations, lore] = await Promise.all([
      getCachedShips(),
      getCachedLocations(),
      getCachedLore(),
    ]);

    if (ships || locations || lore) {
      loreContext = '\n## AVAILABLE LORE DATABASE\n';
      if (ships) {
        loreContext += `Ships in database: ${ships.all.length} vehicles\n`;
      }
      if (locations) {
        loreContext += `Locations in database: ${locations.systems.length} systems, ${locations.objects.length} celestial objects\n`;
      }
      if (lore) {
        loreContext += `Lore articles: ${lore.articles.length} Galactapedia entries\n`;
      }
      loreContext += '\nYou have access to complete encyclopedic knowledge of Star Citizen ships, locations, manufacturers, and lore. Use this information to make your responses accurate and immersive.';
    }
  } catch (error) {
    // Cache not available, continue without it
    console.warn('Failed to load cached lore:', error);
  }

  // Get corrections and add to locationInfo context
  let correctionsContext = '';
  try {
    const corrections = await getCorrections(story.id, story.characterId);
    if (corrections.length > 0) {
      correctionsContext = '\n\n## CRITICAL LORE CORRECTIONS (HIGHEST PRIORITY)\n' +
        `The following corrections MUST be used instead of any conflicting information:\n` +
        corrections.map(c => 
          `- [${c.category.toUpperCase()}] "${c.incorrect}" is INCORRECT. Use "${c.correct}" instead.${c.context ? ` Context: ${c.context}` : ''}`
        ).join('\n') +
        `\n\nALWAYS use the corrected information above. Never use the incorrect versions. These corrections override all other sources.`;
    }
  } catch (error) {
    console.warn('Failed to load corrections:', error);
  }

  return new GameMaster({
    character: story.character as Character,
    story: story as Story,
    activeThreads: story.plotThreads.map(pt => ({
      ...pt,
      relatedNPCs: pt.relatedNPCs.map(r => r.npc),
    })) as PlotThread[],
    activeContracts: story.contracts as Contract[],
    npcs: npcs as NPC[],
    recentMessages: recentMessages as Message[],
    locationInfo: locationInfo 
      ? locationInfo + loreContext + correctionsContext 
      : (loreContext + correctionsContext) || undefined,
  });
}
