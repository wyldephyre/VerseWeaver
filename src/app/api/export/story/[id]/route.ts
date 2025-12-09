import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSession } from '@/lib/auth';
import db from '@/lib/db';
import { generateResponse } from '@/lib/ai/client';
import {
  buildSocialExportPrompt,
  buildLongformExportPrompt,
  buildRecapExportPrompt,
} from '@/lib/ai/prompts';
import type { Story, Character, GameSession } from '@/types';

const exportSchema = z.object({
  format: z.enum(['social', 'longform', 'recap', 'sheet']),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    const storyId = params.id;

    // Get format from query params
    const url = new URL(request.url);
    const format = url.searchParams.get('format') || 'social';

    // Validate format
    const parsed = exportSchema.safeParse({ format: format as any });
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid format. Must be: social, longform, recap, or sheet',
        },
        { status: 400 }
      );
    }

    // Fetch story with all related data
    const story = await db.story.findUnique({
      where: { id: storyId },
      include: {
        character: true,
        sessions: {
          orderBy: { startedAt: 'desc' },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });

    // Verify story exists and belongs to authenticated user's character
    if (!story || !story.character || story.character.userId !== user.id) {
      return NextResponse.json(
        { success: false, error: 'Story not found' },
        { status: 404 }
      );
    }

    // Generate export based on format
    let content = '';
    let filename = '';
    let mimeType = 'text/plain';

    switch (parsed.data.format) {
      case 'social': {
        const sessions = story.sessions.map((s) => ({
          summary: s.summary || '',
        }));
        const prompt = buildSocialExportPrompt(story as Story, sessions);
        content = await generateResponse(
          'You are a social media content creator. Convert stories into engaging Twitter/X threads.',
          [{ role: 'user', content: prompt }],
          { temperature: 0.7 }
        );
        filename = `${story.title.replace(/[^a-z0-9]/gi, '_')}_social.txt`;
        break;
      }

      case 'longform': {
        const sessions = story.sessions.map((s) => ({
          summary: s.summary || '',
        }));
        const prompt = buildLongformExportPrompt(story as Story, sessions);
        content = await generateResponse(
          'You are a fiction writer. Convert game sessions into prose narrative.',
          [{ role: 'user', content: prompt }],
          { temperature: 0.8 }
        );
        filename = `${story.title.replace(/[^a-z0-9]/gi, '_')}_longform.txt`;
        break;
      }

      case 'recap': {
        const lastSession = story.sessions[0];
        if (!lastSession) {
          return NextResponse.json(
            { success: false, error: 'No sessions found for recap' },
            { status: 400 }
          );
        }
        const prompt = buildRecapExportPrompt(story as Story, {
          summary: lastSession.summary || '',
          keyEvents: lastSession.keyEvents || [],
        });
        content = await generateResponse(
          'You are a story recapper. Create "Previously on..." style summaries.',
          [{ role: 'user', content: prompt }],
          { temperature: 0.5 }
        );
        filename = `${story.title.replace(/[^a-z0-9]/gi, '_')}_recap.txt`;
        break;
      }

      case 'sheet': {
        // Character sheet format - no AI needed
        const character = story.character;
        content = `CHARACTER SHEET
================

Name: ${character.name}
${character.rsiHandle ? `RSI Handle: ${character.rsiHandle}` : ''}
Origin: ${character.origin}
Profession: ${character.profession}
Play Style: ${character.playStyle}
${character.currentShip ? `Current Ship: ${character.currentShip}` : ''}
${character.currentLocation ? `Current Location: ${character.currentLocation}` : ''}

Background:
${character.background}

Tone Preference: ${character.tonePreference}
Intensity Level: ${character.intensityLevel}
${character.contentBoundaries.length > 0 ? `Content Boundaries: ${character.contentBoundaries.join(', ')}` : ''}

STORY: ${story.title}
${story.masterPrompt ? `Master Vision: ${story.masterPrompt}` : ''}

Summary:
${story.summary}

Sessions: ${story.sessions.length}
Last Played: ${story.sessions[0]?.startedAt ? new Date(story.sessions[0].startedAt).toLocaleDateString() : 'Never'}
`;
        filename = `${character.name.replace(/[^a-z0-9]/gi, '_')}_sheet.txt`;
        break;
      }
    }

    // Return as downloadable file
    return new NextResponse(content, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    // Handle authentication errors
    if (error instanceof Error && error.message.includes('Unauthorized')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
        },
        { status: 401 }
      );
    }

    console.error('Export error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to generate export' },
      { status: 500 }
    );
  }
}

