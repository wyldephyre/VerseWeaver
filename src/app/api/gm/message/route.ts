import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createGameMaster } from '@/lib/ai/gm';
import db from '@/lib/db';

const messageSchema = z.object({
  storyId: z.string().min(1, 'storyId is required'),
  sessionId: z.string().min(1, 'sessionId is required'),
  message: z.string().min(1, 'message is required'),
  stream: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { storyId, sessionId, message, stream } = parsed.data;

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

    // Create GM
    const gm = await createGameMaster(storyId);

    // Handle streaming response
    if (stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          let fullResponse = '';

          try {
            await gm.respondStream(message, (chunk: string) => {
              fullResponse += chunk;
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chunk })}\n\n`));
            });

            // Save complete response to database
            await db.message.create({
              data: {
                sessionId,
                role: 'GM',
                content: fullResponse,
              },
            });

            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
            controller.close();
          } catch (error) {
            console.error('Streaming error:', error);
            controller.error(error);
          }
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    // Non-streaming response (original behavior)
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
