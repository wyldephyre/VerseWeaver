import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    // Check for query parameter to filter by character
    const url = new URL(request.url);
    const characterId = url.searchParams.get('characterId');

    // Build where clause
    const whereClause: any = {};

    if (characterId) {
      whereClause.characterId = characterId;
      // Verify character exists
      const character = await db.character.findUnique({
        where: { id: characterId },
      });
      if (!character) {
        return NextResponse.json(
          {
            success: false,
            error: 'Character not found',
          },
          { status: 404 }
        );
      }
    }

    // Fetch all stories
    const stories = await db.story.findMany({
      where: whereClause,
      orderBy: {
        updatedAt: 'desc',
      },
      select: {
        id: true,
        characterId: true,
        title: true,
        summary: true,
        currentArc: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        character: {
          select: {
            id: true,
            name: true,
            profession: true,
            currentShip: true,
            currentLocation: true,
          },
        },
        sessions: {
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
          },
          orderBy: {
            startedAt: 'desc',
          },
          take: 1, // Get most recent session for last played date
        },
        plotThreads: {
          where: {
            status: 'ACTIVE',
          },
          select: {
            id: true,
          },
        },
        contracts: {
          where: {
            status: {
              in: ['OFFERED', 'ACTIVE'],
            },
          },
          select: {
            id: true,
          },
        },
        _count: {
          select: {
            sessions: true,
          },
        },
      },
    });

    // Transform stories to include counts and last played date
    const storiesWithDetails = stories.map((story) => {
      return {
        id: story.id,
        characterId: story.characterId,
        title: story.title,
        summary: story.summary,
        currentArc: story.currentArc,
        isActive: story.isActive,
        createdAt: story.createdAt,
        updatedAt: story.updatedAt,
        character: story.character,
        sessionCount: story._count.sessions,
        lastPlayedAt: story.sessions[0]?.startedAt || story.updatedAt,
        activePlotThreadsCount: story.plotThreads.length,
        activeContractsCount: story.contracts.length,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: storiesWithDetails,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Story list error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch stories',
      },
      { status: 500 }
    );
  }
}

const createStorySchema = z.object({
  characterId: z.string().min(1, 'Character ID is required'),
  title: z.string().optional(),
  masterPrompt: z.string().optional(),
  summary: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const parsed = createStorySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { characterId, title, masterPrompt, summary } = parsed.data;

    // Verify character exists
    const character = await db.character.findUnique({
      where: { id: characterId },
    });

    if (!character) {
      return NextResponse.json(
        {
          success: false,
          error: 'Character not found',
        },
        { status: 404 }
      );
    }

    // Create story
    const story = await db.story.create({
      data: {
        characterId,
        title: title || 'Untitled Story',
        summary: summary || '',
        masterPrompt: masterPrompt || null,
      },
      select: {
        id: true,
        characterId: true,
        title: true,
        summary: true,
        currentArc: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        character: {
          select: {
            id: true,
            name: true,
            profession: true,
            currentShip: true,
            currentLocation: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: story,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Story creation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create story',
      },
      { status: 500 }
    );
  }
}

