import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';
import { storeMemory, getCharacterMemories, searchMemories } from '@/lib/mem0/client';

const conversationSchema = z.object({
  conversationHistory: z.string(),
  userMessage: z.string().optional(),
  masterPrompt: z.string().optional(),
  characterId: z.string().optional(), // For Mem0 context retrieval
  storyId: z.string().optional(), // For existing story context
  action: z.enum(['start', 'continue', 'check_summary', 'generate_summary']),
  characterData: z.object({
    name: z.string(),
    origin: z.string(),
    profession: z.string(),
    playStyle: z.string(),
    tonePreference: z.string(),
    intensityLevel: z.string(),
    background: z.string(),
    currentShip: z.string().optional(),
    currentLocation: z.string().optional(),
  }).optional(),
  flavorAnswers: z.object({
    setting: z.union([z.string(), z.array(z.string()).max(2)]).optional(),
    theme: z.union([z.string(), z.array(z.string()).max(2)]).optional(),
    tone: z.union([z.string(), z.array(z.string()).max(2)]).optional(),
    conflict: z.union([z.string(), z.array(z.string()).max(2)]).optional(),
  }).optional(),
  stageAnswers: z.object({
    incitingIncident: z.string().optional(),
    antagonist: z.string().optional(),
    stakes: z.string().optional(),
    goal: z.string().optional(),
    hook: z.string().optional(),
  }).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = conversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { conversationHistory, userMessage, masterPrompt, characterId, storyId, action, characterData, flavorAnswers = {}, stageAnswers = {} } = parsed.data;

    let response: string;
    let messages: AIMessage[] = [];

    switch (action) {
      case 'start':
        if (!masterPrompt) {
          return NextResponse.json(
            { success: false, error: 'masterPrompt required for start action' },
            { status: 400 }
          );
        }

        // Retrieve Mem0 context if characterId or storyId is available
        let memoryContext = '';
        try {
          if (characterId) {
            // Get character memories for context
            const characterMemories = await getCharacterMemories(characterId, 5);
            if (characterMemories.length > 0) {
              memoryContext = '\n\n## RELEVANT CHARACTER CONTEXT\n';
              memoryContext += characterMemories
                .map((m: any) => `- ${m.memory || m.content || JSON.stringify(m)}`)
                .join('\n');
              memoryContext += '\n';
            }
          }

          if (storyId) {
            // Get story-specific memories
            const storyMemories = await searchMemories('', {
              storyId,
              limit: 5,
            });
            if (storyMemories.length > 0) {
              if (!memoryContext) memoryContext = '\n\n## RELEVANT STORY CONTEXT\n';
              else memoryContext += '## RELEVANT STORY CONTEXT\n';
              memoryContext += storyMemories
                .map((m: any) => `- ${m.memory || m.content || JSON.stringify(m)}`)
                .join('\n');
              memoryContext += '\n';
            }
          }
        } catch (error) {
          // Mem0 unavailable - continue without context
          console.warn('Failed to retrieve Mem0 context:', error);
        }

        // Add character context to prevent redundant questions
        let characterContext = '';
        if (characterData) {
          characterContext = '\n\n## CHARACTER INFORMATION (ALREADY ESTABLISHED - DO NOT ASK ABOUT THESE):\n';
          characterContext += `- Name: ${characterData.name}\n`;
          characterContext += `- Origin: ${characterData.origin}\n`;
          characterContext += `- Profession: ${characterData.profession}\n`;
          characterContext += `- Play Style: ${characterData.playStyle}\n`;
          characterContext += `- Tone Preference: ${characterData.tonePreference}\n`;
          characterContext += `- Intensity Level: ${characterData.intensityLevel}\n`;
          if (characterData.background) characterContext += `- Background: ${characterData.background}\n`;
          if (characterData.currentShip) characterContext += `- Current Ship: ${characterData.currentShip}\n`;
          if (characterData.currentLocation) characterContext += `- Current Location: ${characterData.currentLocation}\n`;
          characterContext += '\nDO NOT ask questions about the above character information - it is already established. Reference it naturally when relevant, but focus on story-specific questions about the origin story, backstory relevant to THIS narrative, and story direction.\n';
        }
        
        // Build prompt with Mem0 context
        const basePrompt = buildStoryCreationPrompt(masterPrompt, flavorAnswers || {}, stageAnswers || {});
        const promptWithContext = basePrompt + memoryContext + characterContext;

        messages = [
          {
            role: 'user',
            content: promptWithContext,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.7, // Lowered from 0.9 to reduce fabrication
            taskType: 'creative', // Story creation is creative (will use local LLM if enabled)
          }
        );
        
        // Validate response for any fabricated player text
        response = response.replace(/PLAYER:\s*/gi, '').trim();
        
        // Store story creation interaction in Mem0
        await storeMemory(
          `Story Creation Start: ${masterPrompt}\nAI Response: ${response}`,
          {
            characterId,
            storyId,
            type: 'origin',
            tags: ['story-creation', 'origin'],
          }
        );
        break;

      case 'check_summary':
        messages = [
          {
            role: 'user',
            content: `Based on this conversation, determine if we have enough information to create a story summary. Respond with ONLY "YES" or "NO".\n\n${conversationHistory}`,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.3, 
            maxTokens: 10,
            taskType: 'analytical', // YES/NO check is analytical
          }
        );
        break;

      case 'generate_summary':
        const summaryPrompt = `Based on the conversation below, extract all story information and provide a summary in this exact format:
---STORY SUMMARY---
Title: [story title]
Master Prompt: [their original vision]
Origin Story: [what set things in motion]
Backstory: [relevant character/context history]
Initial Setting: [where/how it begins]
Themes: [key themes or conflicts]
---END SUMMARY---

If any field is not mentioned, use reasonable defaults or leave blank.

CONVERSATION:
${conversationHistory}`;

        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          [{ role: 'user', content: summaryPrompt }],
          { 
            temperature: 0.5,
            taskType: 'analytical', // Summary generation is analytical
          }
        );
        
        // Store story summary in Mem0
        await storeMemory(
          `Story Summary Generated:\n${response}`,
          {
            characterId,
            storyId,
            type: 'summary',
            tags: ['story-creation', 'summary'],
          }
        );
        break;

      case 'continue':
      default:
        if (!userMessage) {
          return NextResponse.json(
            { success: false, error: 'userMessage required for continue action' },
            { status: 400 }
          );
        }
        
        // Build context from flavor and stage answers to prevent asking redundant questions
        let establishedContext = '';
        if (Object.keys(flavorAnswers).length > 0 || Object.keys(stageAnswers).length > 0 || characterData) {
          establishedContext = '\n\n## ALREADY ESTABLISHED (DO NOT ASK ABOUT THESE - REFERENCE THEM NATURALLY):\n';
          
          // Add character data first
          if (characterData) {
            establishedContext += '\n### CHARACTER INFORMATION (DO NOT ASK ABOUT):\n';
            establishedContext += `- Name: ${characterData.name}\n`;
            establishedContext += `- Origin: ${characterData.origin}\n`;
            establishedContext += `- Profession: ${characterData.profession}\n`;
            establishedContext += `- Play Style: ${characterData.playStyle}\n`;
            establishedContext += `- Tone Preference: ${characterData.tonePreference}\n`;
            establishedContext += `- Intensity Level: ${characterData.intensityLevel}\n`;
            if (characterData.background) establishedContext += `- Background: ${characterData.background}\n`;
            if (characterData.currentShip) establishedContext += `- Current Ship: ${characterData.currentShip}\n`;
            if (characterData.currentLocation) establishedContext += `- Current Location: ${characterData.currentLocation}\n`;
          }
          
          // Helper to format flavor value (handles both string and array)
          const formatFlavorValue = (value: string | string[] | undefined): string | undefined => {
            if (!value) return undefined;
            if (Array.isArray(value)) {
              return value.length > 0 ? value.join(', ') : undefined;
            }
            return value;
          };
          
          const setting = formatFlavorValue(flavorAnswers.setting);
          const theme = formatFlavorValue(flavorAnswers.theme);
          const tone = formatFlavorValue(flavorAnswers.tone);
          const conflict = formatFlavorValue(flavorAnswers.conflict);
          
          if (setting || theme || tone || conflict || Object.keys(stageAnswers).length > 0) {
            establishedContext += '\n### STORY FLAVOR & FOUNDATION (DO NOT ASK ABOUT):\n';
            if (setting) establishedContext += `- Setting: ${setting}\n`;
            if (theme) establishedContext += `- Theme: ${theme}\n`;
            if (tone) establishedContext += `- Tone: ${tone}\n`;
            if (conflict) establishedContext += `- Conflict Type: ${conflict}\n`;
            if (stageAnswers.incitingIncident) establishedContext += `- Inciting Incident: ${stageAnswers.incitingIncident}\n`;
            if (stageAnswers.antagonist) establishedContext += `- Antagonist: ${stageAnswers.antagonist}\n`;
            if (stageAnswers.stakes) establishedContext += `- Stakes: ${stageAnswers.stakes}\n`;
            if (stageAnswers.goal) establishedContext += `- Goal: ${stageAnswers.goal}\n`;
            if (stageAnswers.hook) establishedContext += `- Hook: ${stageAnswers.hook}\n`;
          }
          
          establishedContext += '\nDO NOT ask questions about the above - they are already established. Reference them naturally in your responses when relevant. Focus on story-specific questions about what events set THIS story in motion, backstory relevant to THIS narrative, and story direction.\n';
        }
        
        messages = [
          {
            role: 'user',
            content: `The player just sent you this message:

"${userMessage}"

${establishedContext}

CONVERSATION HISTORY (for context only):
${conversationHistory}

YOUR TASK:
Respond to the player's message above. Ask the next natural question based on what you've learned so far. Keep it conversational, voice-friendly, and use tabletop RPG terminology.

CRITICAL INSTRUCTIONS:
- You are responding to the player's message shown above
- ONLY write YOUR response - do NOT write what the player says next
- Do NOT continue the conversation format
- Do NOT include "PLAYER:" in your response
- Do NOT fabricate or make up player responses
- Your response should be ONLY your question or statement
- Build on what the player just said: "${userMessage}"
- Do not repeat questions about things already established above.`,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.4, // Lower temperature to reduce fabrication
            taskType: 'narrative', // Use Claude instead of Grok for better instruction following
          }
        );
        
        // Enhanced validation: Strip any fabricated player text
        response = response.replace(/PLAYER:\s*/gi, '').trim();
        // Remove any lines that look like player responses
        response = response.split('\n')
          .filter(line => {
            const trimmed = line.trim();
            // Remove lines that start with common player response patterns
            return !trimmed.match(/^(As we|When you|You might|You could|You should|You would|I'd|I'll|I'm|I've)/i);
          })
          .join('\n')
          .trim();
        break;
    }

    return NextResponse.json({
      success: true,
      data: { response },
    });
  } catch (error) {
    console.error('Story creation conversation error:', error);
    
    // Get the actual error message for debugging
    const errorMessage = error instanceof Error 
      ? error.message 
      : String(error);
    
    // Log full error details for debugging
    if (error instanceof Error) {
      console.error('Error stack:', error.stack);
    }
    
    return NextResponse.json(
      { 
        success: false, 
        error: errorMessage || 'Failed to process conversation',
        // Include error details in development
        ...(process.env.NODE_ENV === 'development' && {
          details: error instanceof Error ? error.stack : undefined
        })
      },
      { status: 500 }
    );
  }
}

