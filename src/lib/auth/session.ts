import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';

const COOKIE_NAME = 'verseweaver_session';
const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds

/**
 * Generate a secure random session token
 */
function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Create a new session for a user
 * Creates a database record and sets an httpOnly cookie
 */
export async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  // Create session in database
  await db.userSession.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  });

  // Set httpOnly cookie
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });

  return token;
}

/**
 * Get the current session and user from cookie
 * Returns null if no valid session exists
 */
export async function getSession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) {
      return null;
    }

    // Find session in database
    const session = await db.userSession.findUnique({
      where: { token },
      include: { user: true },
    });

    // Check if session exists and hasn't expired
    if (!session || session.expiresAt < new Date()) {
      // Clean up expired session if it exists
      if (session) {
        await db.userSession.delete({
          where: { id: session.id },
        });
      }
      return null;
    }

    return {
      session,
      user: session.user,
    };
  } catch (error) {
    console.error('Error getting session:', error);
    return null;
  }
}

/**
 * Delete the current session from database and clear cookie
 */
export async function deleteSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (token) {
      // Delete from database
      await db.userSession.deleteMany({
        where: { token },
      });
    }

    // Clear cookie
    cookieStore.delete(COOKIE_NAME);
  } catch (error) {
    console.error('Error deleting session:', error);
    throw new Error('Failed to delete session');
  }
}

/**
 * Require an authenticated session
 * Throws an error if the user is not authenticated
 */
export async function requireSession() {
  const sessionData = await getSession();

  if (!sessionData) {
    throw new Error('Unauthorized: No valid session found');
  }

  return sessionData;
}

