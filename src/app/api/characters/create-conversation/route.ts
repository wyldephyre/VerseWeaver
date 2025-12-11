import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateResponse } from '@/lib/ai/client';
import { CHARACTER_CREATION_SYSTEM } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';

const conversationSchema = z.object({
  conversationHistory: z.string(),
  userMessage: z.string().optional(),
  action: z.enum(['start', 'continue', 'check_summary', 'generate_summary']),
  quickAnswers: z.string().optional(),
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

    const { conversationHistory, userMessage, action, quickAnswers } = parsed.data;

    let response: string;
    let messages: AIMessage[] = [];

    switch (action) {
      case 'start':
        let startMessage = 'Start the character creation conversation. Begin with a warm welcome and ask the first question about their character.';
        if (quickAnswers) {
          startMessage += `\n\nThe player has already provided this information:\n${quickAnswers}\n\nUse this context to avoid asking redundant questions. Focus on gathering additional details like their name, background story, current ship/location, and any content boundaries.`;
        }
        messages = [
          {
            role: 'user',
            content: startMessage,
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.7, // Lower temperature to reduce fabrication
            taskType: 'conversational',
          }
        );
        
        // Strip any fabricated "PLAYER:" text from response
        response = response.replace(/PLAYER:\s*/gi, '').trim();
        break;

      case 'check_summary':
        messages = [
          {
            role: 'user',
            content: `Based on this conversation, determine if we have enough information to create a character summary. 

You need: name, origin, profession, and basic background. If you have these essentials, say "YES". Only say "NO" if truly critical info is missing (like no name at all).

After 3+ questions, you should lean toward "YES" if you have the essentials.

Respond with ONLY "YES" or "NO".

CONVERSATION:
${conversationHistory}`,
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.3, 
            maxTokens: 10,
            taskType: 'analytical', // YES/NO check is analytical
          }
        );
        
        // Normalize response to YES/NO
        const normalized = response.trim().toUpperCase();
        if (normalized.includes('YES')) {
          response = 'YES';
        } else if (normalized.includes('NO')) {
          response = 'NO';
        }
        break;

      case 'generate_summary':
        const summaryPrompt = `Based on the conversation below, extract all character information and provide a summary in this exact format:
---CHARACTER SUMMARY---
Name: [name]
Origin: [brief origin]
Background: [2-3 sentences]
Profession: [their role]
Play Style: [combat/stealth/social/trade/exploration/mixed]
Current Ship: [if mentioned]
Current Location: [if mentioned]
Tone: [gritty/heroic/noir/political/adventure]
Intensity: [gentle/moderate/intense]
Boundaries: [any content to avoid]
---END SUMMARY---

If any field is not mentioned, use reasonable defaults or leave blank.

CONVERSATION:
${conversationHistory}`;

        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          [{ role: 'user', content: summaryPrompt }],
          { 
            temperature: 0.5,
            taskType: 'analytical', // Summary generation is analytical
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
        messages = [
          {
            role: 'user',
            content: `Continue the character creation conversation. Ask the next natural question based on what you've learned so far. Keep it conversational and voice-friendly.

CRITICAL: Only use the actual conversation history below. Do NOT make up or fabricate player responses. Only respond based on what the player actually said in the conversation history. You are the AI - NEVER write "PLAYER:" in your response.

CONVERSATION HISTORY:
${conversationHistory}

PLAYER: ${userMessage}

Continue naturally, building on what the player just said.`,
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { 
            temperature: 0.7, // Lower temperature to reduce fabrication
            taskType: 'conversational', // Character creation conversation
          }
        );
        
        // Strip any fabricated "PLAYER:" text from response
        response = response.replace(/PLAYER:\s*/gi, '').trim();
        break;
    }

    return NextResponse.json({
      success: true,
      data: { response },
    });
  } catch (error) {
    console.error('Character creation conversation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process conversation' },
      { status: 500 }
    );
  }
}


