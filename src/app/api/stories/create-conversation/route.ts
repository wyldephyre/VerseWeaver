import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';

const conversationSchema = z.object({
  conversationHistory: z.string(),
  userMessage: z.string().optional(),
  masterPrompt: z.string().optional(),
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

    const { conversationHistory, userMessage, masterPrompt, action } = parsed.data;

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
        messages = [
          {
            role: 'user',
            content: buildStoryCreationPrompt(masterPrompt),
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { temperature: 0.9 }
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
          { temperature: 0.3, maxTokens: 10 }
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
            content: `Continue the story creation conversation. Ask the next natural question based on what you've learned so far. Keep it conversational, voice-friendly, and use tabletop RPG terminology.\n\n${conversationHistory}\n\nPLAYER: ${userMessage}\n\n`,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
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
    console.error('Story creation conversation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process conversation' },
      { status: 500 }
    );
  }
}

