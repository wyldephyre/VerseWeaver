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

    const storyId = params.id;

    // Fetch story with full details
    const story = await db.story.findUnique({
      where: { id: storyId },
      include: {
        character: true,
        sessions: {
          orderBy: {
            startedAt: 'desc',
          },
          include: {
            messages: {
              orderBy: {
                createdAt: 'asc',
              },
            },
          },
        },
        plotThreads: true,
        contracts: {
          include: {
            giver: true,
          },
        },
      },
    });

    // Verify story exists and belongs to authenticated user's character
    if (!story || story.character.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Story not found',
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: story,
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

    console.error('Get story by ID error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch story',
      },
      { status: 500 }
    );
  }
}

const updateStorySchema = z.object({
  title: z.string().optional(),
  summary: z.string().optional(),
  currentArc: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    const storyId = params.id;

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

    // Parse and validate request body
    const body = await request.json();
    const parsed = updateStorySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const updateData = parsed.data;

    // Update story
    const updatedStory = await db.story.update({
      where: { id: storyId },
      data: updateData,
      include: {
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
        data: updatedStory,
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

    console.error('Update story error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update story',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    const storyId = params.id;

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

    // Soft delete (set isActive=false)
    const updatedStory = await db.story.update({
      where: { id: storyId },
      data: {
        isActive: false,
      },
      include: {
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
        data: updatedStory,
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

    console.error('Delete story error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete story',
      },
      { status: 500 }
    );
  }
}

