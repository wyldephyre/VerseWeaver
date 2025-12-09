import { generateResponse, streamResponse, type AIMessage } from './client';
import { buildGMSystemPrompt, buildMissionGenerationPrompt, buildSessionSummaryPrompt } from './prompts';
import type { Character, Story, PlotThread, Contract, NPC, Message, GMResponse } from '@/types';
import db from '@/lib/db';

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
    const messages: AIMessage[] = [
      // Include recent conversation history for context
      ...this.context.recentMessages.slice(-10).map(m => ({
        role: m.role === 'PLAYER' ? 'user' : 'assistant' as const,
        content: m.content,
      })),
      // Add the new player message
      { role: 'user', content: playerMessage },
    ];

    return generateResponse(this.systemPrompt, messages, {
      temperature: 0.8, // Creative but coherent
    });
  }

  async respondStream(
    playerMessage: string,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const messages: AIMessage[] = [
      ...this.context.recentMessages.slice(-10).map(m => ({
        role: m.role === 'PLAYER' ? 'user' : 'assistant' as const,
        content: m.content,
      })),
      { role: 'user', content: playerMessage },
    ];

    return streamResponse(this.systemPrompt, messages, onChunk, {
      temperature: 0.8,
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
    ]);
  }

  async summarizeSession(sessionMessages: Message[]): Promise<{
    summary: string;
    keyEvents: string[];
  }> {
    const prompt = buildSessionSummaryPrompt(sessionMessages);
    
    const response = await generateResponse(
      'You are a story summarizer. Extract key events and write concise summaries.',
      [{ role: 'user', content: prompt }],
      { temperature: 0.3 } // More deterministic for summaries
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
  });
}
