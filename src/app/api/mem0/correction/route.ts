import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { storeCorrection, getCorrections, updateCorrection, deleteCorrection, type CorrectionData } from '@/lib/mem0/client';

const correctionSchema = z.object({
  storyId: z.string(),
  characterId: z.string(),
  incorrect: z.string().min(1, 'Incorrect information is required'),
  correct: z.string().min(1, 'Correct information is required'),
  category: z.enum(['lore', 'location', 'ship', 'faction', 'npc', 'event', 'other']),
  context: z.string().optional(),
  memoryId: z.string().optional(), // For updates
});

export const dynamic = 'force-dynamic';

// GET - Retrieve all corrections for a story/character
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const storyId = searchParams.get('storyId');
    const characterId = searchParams.get('characterId');

    if (!storyId && !characterId) {
      return NextResponse.json(
        { success: false, error: 'storyId or characterId is required' },
        { status: 400 }
      );
    }

    const corrections = await getCorrections(storyId || '', characterId || undefined);

    return NextResponse.json({
      success: true,
      data: { corrections },
    });
  } catch (error) {
    console.error('Failed to get corrections:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get corrections',
      },
      { status: 500 }
    );
  }
}

// POST - Create new correction
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = correctionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { storyId, characterId, incorrect, correct, category, context } = parsed.data;

    const memoryId = await storeCorrection(storyId, characterId, {
      incorrect,
      correct,
      category,
      context,
    });

    if (!memoryId) {
      return NextResponse.json(
        { success: false, error: 'Failed to store correction' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { memoryId },
    });
  } catch (error) {
    console.error('Failed to create correction:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create correction',
      },
      { status: 500 }
    );
  }
}

// PUT - Update existing correction
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = correctionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { storyId, characterId, memoryId, incorrect, correct, category, context } = parsed.data;

    if (!memoryId) {
      return NextResponse.json(
        { success: false, error: 'memoryId is required for updates' },
        { status: 400 }
      );
    }

    const success = await updateCorrection(memoryId, storyId, characterId, {
      incorrect,
      correct,
      category,
      context,
    });

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Failed to update correction' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { memoryId },
    });
  } catch (error) {
    console.error('Failed to update correction:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update correction',
      },
      { status: 500 }
    );
  }
}

// DELETE - Delete correction
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const memoryId = searchParams.get('memoryId');

    if (!memoryId) {
      return NextResponse.json(
        { success: false, error: 'memoryId is required' },
        { status: 400 }
      );
    }

    const success = await deleteCorrection(memoryId);

    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Failed to delete correction' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('Failed to delete correction:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete correction',
      },
      { status: 500 }
    );
  }
}







