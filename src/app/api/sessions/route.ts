import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';

const createSessionSchema = z.object({
  storyId: z.string().min(1, 'Story ID is required'),
});

export async function POST(request: NextRequest) {
  try {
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

    // Verify story exists
    const story = await db.story.findUnique({
      where: { id: storyId },
    });

    if (!story) {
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

