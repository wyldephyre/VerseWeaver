import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const count = await db.user.count();
    return NextResponse.json({
      success: true,
      message: 'Database connected',
      userCount: count
    });
  } catch (error) {
    console.error('Database test error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      ...(process.env.NODE_ENV === 'development' && {
        details: error instanceof Error ? error.stack : String(error)
      })
    }, { status: 500 });
  }
}

