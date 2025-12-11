import { NextResponse } from 'next/server';
import { buildFullCache } from '@/lib/sc/lore-cache';

export const dynamic = 'force-dynamic';

// Gate test routes to development only
function checkEnvironment() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404 }
    );
  }
  return null;
}

export async function POST() {
  const envCheck = checkEnvironment();
  if (envCheck) return envCheck;
  try {
    console.log('Starting cache build...');
    
    const metadata = await buildFullCache();

    return NextResponse.json({
      success: true,
      message: 'Cache built successfully',
      metadata,
    });
  } catch (error) {
    console.error('Cache build error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  const envCheck = checkEnvironment();
  if (envCheck) return envCheck;
  
  try {
    // Check if cache exists
    const fs = await import('fs/promises');
    const path = await import('path');
    
    const cacheDir = path.join(process.cwd(), 'data', 'cache');
    const metadataPath = path.join(cacheDir, '_metadata.json');

    try {
      const metadata = JSON.parse(
        await fs.readFile(metadataPath, 'utf-8')
      );

      return NextResponse.json({
        success: true,
        cacheExists: true,
        metadata,
      });
    } catch {
      return NextResponse.json({
        success: true,
        cacheExists: false,
        message: 'Cache not built yet. Use POST to build cache.',
      });
    }
  } catch (error) {
    console.error('Cache check error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

