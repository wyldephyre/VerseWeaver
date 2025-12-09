import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';

const createSessionSchema = z.object({
  storyId: z.string().min(1, 'Story ID is required'),
});

export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { user } = await requireSession();

    // Parse and validate request body
    const body = await request.json();
    const parsed = createSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { storyId } = parsed.data;

    // Verify story exists and belongs to authenticated user's character
    const story = await db.story.findUnique({
      where: { id: storyId },
      include: {
        character: true,
      },
    });

    if (!story || story.character.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Story not found',
        },
        { status: 404 }
      );
    }

    // Create session
    const session = await db.gameSession.create({
      data: {
        storyId,
        startedAt: new Date(),
        keyEvents: [],
      },
      include: {
        story: {
          select: {
            id: true,
            title: true,
            character: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: session,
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

    console.error('Session creation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create session',
      },
      { status: 500 }
    );
  }
}

