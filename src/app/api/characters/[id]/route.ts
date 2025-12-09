import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    // Get character by ID
    const character = await db.character.findUnique({
      where: {
        id: params.id,
      },
      include: {
        _count: {
          select: {
            stories: true,
            npcs: true,
          },
        },
      },
    });

    // Return 404 if character not found
    if (!character) {
      return NextResponse.json(
        {
          success: false,
          error: 'Character not found',
        },
        { status: 404 }
      );
    }

    // Return 403 if character belongs to a different user
    if (character.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Access denied',
        },
        { status: 403 }
      );
    }

    // Transform to include counts at top level
    const characterWithCounts = {
      id: character.id,
      userId: character.userId,
      name: character.name,
      rsiHandle: character.rsiHandle,
      origin: character.origin,
      background: character.background,
      profession: character.profession,
      playStyle: character.playStyle,
      currentShip: character.currentShip,
      currentLocation: character.currentLocation,
      tonePreference: character.tonePreference,
      intensityLevel: character.intensityLevel,
      contentBoundaries: character.contentBoundaries,
      resources: character.resources,
      createdAt: character.createdAt,
      updatedAt: character.updatedAt,
      storyCount: character._count.stories,
      npcCount: character._count.npcs,
    };

    return NextResponse.json(
      {
        success: true,
        data: characterWithCounts,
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

    console.error('Get character by ID error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch character',
      },
      { status: 500 }
    );
  }
}

const playStyleEnum = z.enum(['COMBAT', 'STEALTH', 'SOCIAL', 'TRADE', 'EXPLORATION', 'MIXED']);
const tonePreferenceEnum = z.enum(['GRITTY', 'HEROIC', 'NOIR', 'POLITICAL', 'ADVENTURE']);
const intensityLevelEnum = z.enum(['GENTLE', 'MODERATE', 'INTENSE']);

const updateCharacterSchema = z.object({
  name: z.string().min(1, 'Name cannot be empty').optional(),
  rsiHandle: z.string().optional(),
  origin: z.string().min(1, 'Origin cannot be empty').optional(),
  background: z.string().min(1, 'Background cannot be empty').optional(),
  profession: z.string().min(1, 'Profession cannot be empty').optional(),
  playStyle: playStyleEnum.optional(),
  currentShip: z.string().optional(),
  currentLocation: z.string().optional(),
  tonePreference: tonePreferenceEnum.optional(),
  intensityLevel: intensityLevelEnum.optional(),
  contentBoundaries: z.array(z.string()).optional(),
  resources: z.string().optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    // Check if character exists and belongs to user
    const existingCharacter = await db.character.findUnique({
      where: {
        id: params.id,
      },
    });

    // Return 404 if character not found
    if (!existingCharacter) {
      return NextResponse.json(
        {
          success: false,
          error: 'Character not found',
        },
        { status: 404 }
      );
    }

    // Return 403 if character belongs to a different user
    if (existingCharacter.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Access denied',
        },
        { status: 403 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const parsed = updateCharacterSchema.safeParse(body);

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

    // Build update object with only provided fields
    const updateData: Record<string, any> = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.rsiHandle !== undefined) updateData.rsiHandle = data.rsiHandle;
    if (data.origin !== undefined) updateData.origin = data.origin;
    if (data.background !== undefined) updateData.background = data.background;
    if (data.profession !== undefined) updateData.profession = data.profession;
    if (data.playStyle !== undefined) updateData.playStyle = data.playStyle;
    if (data.currentShip !== undefined) updateData.currentShip = data.currentShip;
    if (data.currentLocation !== undefined) updateData.currentLocation = data.currentLocation;
    if (data.tonePreference !== undefined) updateData.tonePreference = data.tonePreference;
    if (data.intensityLevel !== undefined) updateData.intensityLevel = data.intensityLevel;
    if (data.contentBoundaries !== undefined) updateData.contentBoundaries = data.contentBoundaries;
    if (data.resources !== undefined) updateData.resources = data.resources;

    // Update character with only provided fields
    const updatedCharacter = await db.character.update({
      where: {
        id: params.id,
      },
      data: updateData,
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
        data: updatedCharacter,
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

    console.error('Update character error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update character',
      },
      { status: 500 }
    );
  }
}

