import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateResponse } from '@/lib/ai/client';
import { CHARACTER_CREATION_SYSTEM } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';

const conversationSchema = z.object({
  conversationHistory: z.string(),
  userMessage: z.string().optional(),
  action: z.enum(['start', 'continue', 'check_summary', 'generate_summary']),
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

    const { conversationHistory, userMessage, action } = parsed.data;

    let response: string;
    let messages: AIMessage[] = [];

    switch (action) {
      case 'start':
        messages = [
          {
            role: 'user',
            content: 'Start the character creation conversation. Begin with a warm welcome and ask the first question about their character.',
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { temperature: 0.9 }
        );
        break;

      case 'check_summary':
        messages = [
          {
            role: 'user',
            content: `Based on this conversation, determine if we have enough information to create a character summary. Respond with ONLY "YES" or "NO".\n\n${conversationHistory}`,
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { temperature: 0.3, maxTokens: 10 }
        );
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
          { temperature: 0.5 }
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
            content: `Continue the character creation conversation. Ask the next natural question based on what you've learned so far. Keep it conversational and voice-friendly.\n\n${conversationHistory}\n\nPLAYER: ${userMessage}\n\n`,
          },
        ];
        response = await generateResponse(
          CHARACTER_CREATION_SYSTEM,
          messages,
          { temperature: 0.9 }
        );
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

