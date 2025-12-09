import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { createGameMaster } from '@/lib/ai/gm';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    const sessionId = params.id;

    // Fetch session with messages and story
    const session = await db.gameSession.findUnique({
      where: { id: sessionId },
      include: {
        story: {
          include: {
            character: true,
          },
        },
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    // Verify session exists and its story belongs to authenticated user
    if (!session || session.story.character.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    // Check if session already ended
    if (session.endedAt) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session already ended',
        },
        { status: 400 }
      );
    }

    // Generate summary using GameMaster
    // Map messages to convert null audioUrl to undefined for type compatibility
    const messages = session.messages.map(msg => ({
      ...msg,
      audioUrl: msg.audioUrl ?? undefined,
    }));
    const gm = await createGameMaster(session.storyId);
    const { summary, keyEvents } = await gm.summarizeSession(messages);

    // Update session with end time, summary, and key events
    const updatedSession = await db.gameSession.update({
      where: { id: sessionId },
      data: {
        endedAt: new Date(),
        summary,
        keyEvents,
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
        messages: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: updatedSession,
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

    console.error('End session error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to end session',
      },
      { status: 500 }
    );
  }
}

