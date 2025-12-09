import { NextRequest, NextResponse } from 'next/server';
import { createGameMaster } from '@/lib/ai/gm';
import db from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { storyId, sessionId, message } = body;

    if (!storyId || !sessionId || !message) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: storyId, sessionId, message' },
        { status: 400 }
      );
    }

    // Verify session exists and belongs to story
    const session = await db.gameSession.findUnique({
      where: { id: sessionId },
      include: { story: true },
    });

    if (!session || session.storyId !== storyId) {
      return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      );
    }

    // Save player message
    await db.message.create({
      data: {
        sessionId,
        role: 'PLAYER',
        content: message,
      },
    });

    // Create GM and generate response
    const gm = await createGameMaster(storyId);
    const response = await gm.respond(message);

    // Save GM response
    const gmMessage = await db.message.create({
      data: {
        sessionId,
        role: 'GM',
        content: response,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        message: gmMessage,
        response,
      },
    });
  } catch (error) {
    console.error('GM message error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process message' },
      { status: 500 }
    );
  }
}
