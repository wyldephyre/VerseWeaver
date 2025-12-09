import { NextRequest, NextResponse } from 'next/server';
import { deleteSession } from '@/lib/auth/session';

export async function POST(request: NextRequest) {
  try {
    await deleteSession();

    return NextResponse.json({
      success: true,
      data: {
        message: 'Logged out',
      },
    });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to log out',
      },
      { status: 500 }
    );
  }
}

