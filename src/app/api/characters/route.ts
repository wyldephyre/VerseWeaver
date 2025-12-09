import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    // Require authentication
    const { user } = await requireSession();

    // Check for query parameter to include story details
    const url = new URL(request.url);
    const includeStories = url.searchParams.get('includeStories') === 'true';

    // Fetch all characters for the authenticated user
    const characters = await db.character.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        name: true,
        profession: true,
        currentShip: true,
        currentLocation: true,
        createdAt: true,
        stories: includeStories
          ? {
              select: {
                id: true,
                title: true,
                summary: true,
                currentArc: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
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
              orderBy: {
                updatedAt: 'desc',
              },
            }
          : false,
        _count: {
          select: {
            stories: true,
          },
        },
      },
    });

    // Transform to include story count and story details
    const charactersWithDetails = characters.map((char) => {
      const base = {
        id: char.id,
        name: char.name,
        profession: char.profession,
        currentShip: char.currentShip,
        currentLocation: char.currentLocation,
        createdAt: char.createdAt,
        storyCount: char._count.stories,
      };

      if (includeStories && char.stories) {
        return {
          ...base,
          stories: char.stories.map((story) => {
            // Type assertion needed because Prisma's nested select types
            // don't always infer correctly in TypeScript
            const storyTyped = story as typeof story & {
              sessions: Array<{ id: string; startedAt: Date; endedAt: Date | null }>;
              plotThreads: Array<{ id: string }>;
              contracts: Array<{ id: string }>;
              _count: { sessions: number };
            };
            return {
              id: story.id,
              title: story.title,
              summary: story.summary,
              currentArc: story.currentArc,
              isActive: story.isActive,
              createdAt: story.createdAt,
              updatedAt: story.updatedAt,
              sessionCount: storyTyped._count?.sessions ?? 0,
              lastPlayedAt: storyTyped.sessions[0]?.startedAt || story.updatedAt,
              activePlotThreadsCount: storyTyped.plotThreads.length,
              activeContractsCount: storyTyped.contracts.length,
            };
          }),
        };
      }

      return base;
    });

    return NextResponse.json(
      {
        success: true,
        data: charactersWithDetails,
      },
      { status: 200 }
    );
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

    console.error('Character list error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch characters',
      },
      { status: 500 }
    );
  }
}

const playStyleEnum = z.enum(['COMBAT', 'STEALTH', 'SOCIAL', 'TRADE', 'EXPLORATION', 'MIXED']);
const tonePreferenceEnum = z.enum(['GRITTY', 'HEROIC', 'NOIR', 'POLITICAL', 'ADVENTURE']);
const intensityLevelEnum = z.enum(['GENTLE', 'MODERATE', 'INTENSE']);

const createCharacterSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  rsiHandle: z.string().optional(),
  origin: z.string().min(1, 'Origin is required'),
  background: z.string().min(1, 'Background is required'),
  profession: z.string().min(1, 'Profession is required'),
  playStyle: playStyleEnum.default('MIXED'),
  currentShip: z.string().optional(),
  currentLocation: z.string().optional(),
  tonePreference: tonePreferenceEnum.default('ADVENTURE'),
  intensityLevel: intensityLevelEnum.default('MODERATE'),
  contentBoundaries: z.array(z.string()).default([]),
  resources: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { user } = await requireSession();

    // Parse and validate request body
    const body = await request.json();
    const parsed = createCharacterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Create character linked to authenticated user
    const character = await db.character.create({
      data: {
        userId: user.id,
        name: data.name,
        rsiHandle: data.rsiHandle,
        origin: data.origin,
        background: data.background,
        profession: data.profession,
        playStyle: data.playStyle,
        currentShip: data.currentShip,
        currentLocation: data.currentLocation,
        tonePreference: data.tonePreference,
        intensityLevel: data.intensityLevel,
        contentBoundaries: data.contentBoundaries,
        resources: data.resources,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        rsiHandle: true,
        origin: true,
        background: true,
        profession: true,
        playStyle: true,
        currentShip: true,
        currentLocation: true,
        tonePreference: true,
        intensityLevel: true,
        contentBoundaries: true,
        resources: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: character,
      },
      { status: 201 }
    );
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

    console.error('Character creation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create character',
      },
      { status: 500 }
    );
  }
}

