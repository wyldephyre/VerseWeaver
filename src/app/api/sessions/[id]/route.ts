import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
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

    // Verify session exists
    if (!session) {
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
    const sessionId = params.id;

    // Verify session exists
    const session = await db.gameSession.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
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

