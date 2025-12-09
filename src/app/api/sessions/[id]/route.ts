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

    const sessionId = params.id;

    // Fetch session with messages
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

    return NextResponse.json(
      {
        success: true,
        data: session,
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

    console.error('Get session by ID error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch session',
      },
      { status: 500 }
    );
  }
}

const updateSessionSchema = z.object({
  keyEvents: z.array(z.string()).optional(),
  messages: z.array(
    z.object({
      role: z.enum(['PLAYER', 'GM', 'SYSTEM']),
      content: z.string(),
    })
  ).optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Require authentication
    const { user } = await requireSession();

    const sessionId = params.id;

    // Verify session exists and its story belongs to authenticated user
    const session = await db.gameSession.findUnique({
      where: { id: sessionId },
      include: {
        story: {
          include: {
            character: true,
          },
        },
      },
    });

    if (!session || session.story.character.userId !== user.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Session not found',
        },
        { status: 404 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const parsed = updateSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { keyEvents, messages } = parsed.data;

    // Build update data
    const updateData: any = {};
    if (keyEvents !== undefined) {
      updateData.keyEvents = keyEvents;
    }

    // Update session (and optionally create messages)
    const updatedSession = await db.gameSession.update({
      where: { id: sessionId },
      data: {
        ...updateData,
        ...(messages && messages.length > 0
          ? {
              messages: {
                create: messages.map((msg) => ({
                  role: msg.role,
                  content: msg.content,
                })),
              },
            }
          : {}),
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

    console.error('Update session error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to update session',
      },
      { status: 500 }
    );
  }
}

