# VERSEWEAVER - AI Agent Documentation

**Purpose:** This document provides context and procedures for AI agents working on Verseweaver. It's structured for AI consumption and should be referenced by all agents (Factory Droid and Worker Agents).

**For detailed explanations and learning content:** See `docs/learning-guide.md`

**Last Updated:** Phase 1A Complete (2025-12-09)

---

## PROJECT OVERVIEW

**Verseweaver** is a voice-first AI storytelling companion for Star Citizen. Players create characters, receive AI-generated missions, play in the actual game, then report back to have their actions woven into a persistent narrative.

### Tech Stack (DO NOT CHANGE)
- **Framework:** Next.js 14 with App Router
- **Language:** TypeScript (strict mode)
- **Database:** PostgreSQL + Prisma ORM
- **Styling:** Tailwind CSS + shadcn/ui components
- **AI:** Claude API (Anthropic) - Sonnet 4 for GM, Sonnet 3.5 for workers
- **Voice:** Web Speech API (primary), optional ElevenLabs for TTS

### Key Principles
1. **Voice-first** - Always provide voice input, text is fallback
2. **Story persistence is CRITICAL** - Never lose user data
3. **Working > Perfect** - Ship features, iterate later
4. **Lore-accurate** - Use real Star Citizen locations, factions, ships

---

## CURRENT IMPLEMENTATION STATUS

### ✅ Phase 1A: Database & Auth (COMPLETE)
- ✅ PostgreSQL database running in Docker (`verseweaver-db` container)
- ✅ Prisma schema deployed with all models
- ✅ Environment configuration (`.env` file created)
- ✅ Password hashing utilities (`src/lib/auth/password.ts`)
- ✅ Session management (`src/lib/auth/session.ts`)
- ✅ Database client singleton (`src/lib/db.ts`)
- ✅ Auth API routes:
  - `POST /api/auth/register` - User registration
  - `POST /api/auth/login` - User login with session
  - `GET /api/auth/me` - Get current user
  - `POST /api/auth/logout` - End session
  - `GET /api/auth/test` - Database connection test

**Test Results:** All endpoints verified working. Test user created: `pilot@verseweaver.com`

### 🚧 Phase 1B: Character System (NEXT)
- ⏳ Character CRUD API routes (`/api/characters/*`)
- ⏳ Character creation flow (`/create` page)
- ⏳ AI-guided character creation (conversational questions)
- ⏳ Character selection/dashboard

### ⏳ Phase 1C: Story & Session Management
- ⏳ Story CRUD API routes
- ⏳ Session management API routes
- ⏳ Dashboard page (`/dashboard`)
- ⏳ Story initialization

### ⏳ Phase 1D: Play Page Integration
- ⏳ Connect `/play/[storyId]` to real database
- ⏳ Real session initialization
- ⏳ Status bar with actual character data

### ⏳ Phase 2: Enhancement
- ⏳ Streaming GM responses
- ⏳ Star Citizen API integration
- ⏳ Export system

---

## AGENT WORKFLOW

### Factory Droid Role
The **Factory Droid** (primary planning agent) is responsible for:
1. Breaking down tasks into discrete worker prompts
2. Coordinating worker agents
3. Verifying completed work
4. Tracking phase progress
5. Providing educational context to human user

### Worker Agent Role
**Worker Agents** are specialized agents that:
1. Receive specific, focused prompts from Factory Droid
2. Implement single features or file sets
3. Follow project conventions strictly
4. Report completion back to Factory Droid

### Model Selection Strategy
- **Factory Droid (planning):** Claude Sonnet 4 - Best reasoning for architecture
- **Worker Agents (implementation):** Claude Sonnet 3.5 - Fast, cost-effective, excellent at patterns
- **Token Efficiency:** Using Sonnet 3.5 for workers saves ~70% on implementation tasks

---

## CONVERSATION HANDOFF

**Command:** Say "handoff" in the Factory Droid conversation to generate a handoff summary.

### When to Use
- Context usage >90%
- Taking a break and returning later
- Switching to a fresh conversation
- Handing off to a different agent

### How It Works
1. Say "handoff" in the Factory Droid conversation
2. Factory Droid extracts current state from conversation
3. Generates formatted handoff summary
4. **Auto-saves to `docs/handoffs/YYYY-MM-DD-HHMM-description.md`** (includes timestamp)
5. Shows file path for reference
6. Copy/paste into new conversation OR reference the saved file
7. New agent continues seamlessly

**File naming includes timestamp** (HHMM format) so you can easily identify the most recent handoff when multiple exist on the same day.

### What Gets Extracted
- Current phase and completion status
- Recently completed work
- Work in progress
- Next steps
- Key decisions made
- Blockers/issues
- Testing status
- Important context

### Handoff Format
Factory Droid will generate a summary in this format:

```
# VERSEWEAVER - Conversation Handoff

**Date:** [Auto-filled]
**Previous Conversation:** [Auto-filled]
**Context Usage:** [Auto-filled]

## CURRENT STATUS
[Auto-extracted from conversation]

## KEY CONTEXT
[Auto-extracted decisions, blockers, notes]

## NEXT STEPS
[Auto-extracted from conversation]

**Ready to continue from here.**
```

Just say "handoff" and the summary will be:
- Generated and displayed
- Auto-saved to `docs/handoffs/YYYY-MM-DD-HHMM-description.md` (with timestamp)
- Ready to copy/paste or reference by file path

**Handoff files are tracked in git** - they're part of your project documentation and provide a timeline of development progress. The timestamp in the filename makes it easy to identify the most recent handoff.

---

## WORKER AGENT PROMPT TEMPLATE

When creating worker prompts, follow this structure:

```
I'm building Verseweaver, a Star Citizen AI storytelling app using Next.js 14, Prisma, and PostgreSQL.

TASK: [Specific, focused task description]

Create/Modify these files:
1. [file path] - [what it does]
2. [file path] - [what it does]

Requirements:
- [Specific requirement 1]
- [Specific requirement 2]

Import from:
- '@/lib/db' for database
- '@/lib/auth/[module]' for auth utilities
- [other imports]

Follow project conventions:
- Use TypeScript strict mode
- Functional React components with hooks
- Named exports preferred
- Error handling with try/catch
- Standard API response: { success: boolean, data?: T, error?: string }
```

---

## CODE PATTERNS & CONVENTIONS

### API Route Pattern
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import db from '@/lib/db';
import { requireSession } from '@/lib/auth/session';

const schema = z.object({
  // validation schema
});

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession(); // If auth required
    const body = await request.json();
    
    // Validate
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }
    
    // Business logic
    const result = await db.model.create({ data: {...} });
    
    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process request' },
      { status: 500 }
    );
  }
}
```

### Database Query Pattern
```typescript
// Always use Prisma client from '@/lib/db'
import db from '@/lib/db';

// Include relations when needed
const story = await db.story.findUnique({
  where: { id: storyId },
  include: {
    character: true,
    sessions: {
      orderBy: { startedAt: 'desc' },
      take: 10,
    },
  },
});
```

### Authentication Pattern
```typescript
import { requireSession, getSession } from '@/lib/auth/session';

// Require authentication (throws if not authenticated)
const session = await requireSession();
const userId = session.user.id;

// Optional authentication
const session = await getSession();
if (session) {
  // User is logged in
}
```

### Error Handling Pattern
```typescript
// Always wrap in try/catch
// Log errors with console.error
// Return user-friendly error messages
// Never expose internal errors to client
try {
  // operation
} catch (error) {
  console.error('Operation error:', error);
  return NextResponse.json(
    { success: false, error: 'User-friendly message' },
    { status: 500 }
  );
}
```

---

## TESTING PROCEDURES

### Before Marking Task Complete
1. **Verify file exists** - Check all created files are in correct locations
2. **Check imports** - Ensure all imports resolve correctly
3. **Test API endpoints** - Use curl or PowerShell to test:
   ```powershell
   $body = @{key="value"} | ConvertTo-Json
   Invoke-WebRequest -Uri "http://localhost:3000/api/endpoint" -Method POST -Body $body -ContentType "application/json"
   ```
4. **Check database** - Verify data is saved correctly
5. **Test error cases** - Invalid input, missing auth, etc.

### Database Testing
```powershell
# Test database connection
Invoke-WebRequest -Uri "http://localhost:3000/api/auth/test"

# Test with Docker
docker exec verseweaver-db psql -U postgres -d verseweaver -c "SELECT COUNT(*) FROM \"User\";"
```

### Common Test Scenarios
- **Happy path** - Valid input, expected output
- **Validation errors** - Invalid input, proper error response
- **Authentication** - Protected routes require session
- **Database errors** - Handle connection failures gracefully
- **Edge cases** - Empty strings, null values, missing fields

---

## FILE STRUCTURE REFERENCE

```
verseweaver/
├── prisma/
│   └── schema.prisma          # Database schema (source of truth)
├── src/
│   ├── app/
│   │   ├── api/               # API routes
│   │   │   ├── auth/         # Authentication endpoints
│   │   │   ├── characters/   # Character CRUD (TODO)
│   │   │   ├── stories/      # Story CRUD (TODO)
│   │   │   ├── sessions/     # Session management (TODO)
│   │   │   ├── gm/           # Game Master AI endpoints
│   │   │   └── export/       # Story export (TODO)
│   │   ├── create/           # Character creation page (TODO)
│   │   ├── dashboard/        # User dashboard (TODO)
│   │   └── play/[storyId]/   # Main gameplay interface
│   ├── components/            # React components
│   ├── lib/
│   │   ├── db.ts             # Prisma client singleton
│   │   ├── ai/               # AI integration
│   │   │   ├── client.ts     # Claude API client
│   │   │   ├── gm.ts         # GameMaster class
│   │   │   └── prompts.ts    # System prompts
│   │   ├── auth/             # Authentication utilities
│   │   │   ├── password.ts   # Password hashing
│   │   │   └── session.ts    # Session management
│   │   └── sc/               # Star Citizen API
│   ├── hooks/                # React hooks
│   │   └── useVoice.ts       # Voice input hook
│   └── types/
│       └── index.ts          # TypeScript types
└── .env                      # Environment variables (not in git)
```

---

## DATABASE SCHEMA QUICK REFERENCE

### Key Models
- **User** - Authentication and user data
- **Character** - Player characters with preferences
- **Story** - Persistent narrative for a character
- **GameSession** - Individual play sessions
- **Message** - Player/GM conversation messages
- **NPC** - Non-player characters
- **PlotThread** - Ongoing story threads
- **Contract** - Missions/quests
- **Reputation** - Faction standing

### Relationships
- User → Characters (one-to-many)
- Character → Stories (one-to-many)
- Story → Sessions (one-to-many)
- Session → Messages (one-to-many)
- Character → NPCs (one-to-many)
- Story → PlotThreads (one-to-many)
- Story → Contracts (one-to-many)

**Always check `prisma/schema.prisma` for exact field names and types.**

---

## ENVIRONMENT VARIABLES

Required in `.env`:
- `DATABASE_URL` - PostgreSQL connection string
- `NEXTAUTH_SECRET` - Session encryption key
- `NEXTAUTH_URL` - Base URL (http://localhost:3000 for dev)
- `ANTHROPIC_API_KEY` - Claude API key (required for GM)

Optional:
- `SC_API_KEY` - Star Citizen API key
- `ELEVENLABS_API_KEY` - TTS API key

**Never commit `.env` to git. Always use `.env.example` as template.**

---

## COMMON ISSUES & SOLUTIONS

### Issue: Prisma Client Not Generated
**Symptom:** `Cannot find module '@prisma/client'` or `PrismaClient is not defined`
**Solution:** Run `npx prisma generate`
**Why:** Prisma client must be generated from schema before use

### Issue: Environment Variables Not Loading
**Symptom:** `Environment variable not found: DATABASE_URL`
**Solution:** 
1. Verify `.env` file exists in project root
2. Restart Next.js dev server (environment variables load at startup)
3. Check `.env` file format (no spaces around `=`, quotes optional)
**Why:** Next.js loads `.env` only at server start, not dynamically

### Issue: Database Connection Fails
**Symptom:** `Can't reach database server` or connection timeout
**Solution:**
1. Check Docker container is running: `docker ps | grep verseweaver-db`
2. Verify DATABASE_URL in `.env` matches container config
3. Test connection: `docker exec verseweaver-db psql -U postgres -d verseweaver -c "SELECT 1;"`
**Why:** Database must be running and accessible on configured port

### Issue: Session Not Persisting
**Symptom:** User logged out after page refresh
**Solution:**
1. Check cookie is set: Browser DevTools → Application → Cookies
2. Verify `NEXTAUTH_SECRET` is set in `.env`
3. Check cookie settings in `src/lib/auth/session.ts` (httpOnly, secure, sameSite)
**Why:** Sessions require proper cookie configuration

### Issue: TypeScript Errors After Schema Change
**Symptom:** Type mismatches with Prisma models
**Solution:**
1. Run `npx prisma generate` to regenerate client types
2. Restart TypeScript server in IDE
3. Verify schema changes are correct
**Why:** Prisma generates TypeScript types from schema

---

## PHASE TRACKING

### Completed Phases
- ✅ **Phase 1A:** Database & Auth (2025-12-09)

### Current Phase
- 🚧 **Phase 1B:** Character System

### Upcoming Phases
- ⏳ **Phase 1C:** Story & Session Management
- ⏳ **Phase 1D:** Play Page Integration
- ⏳ **Phase 2:** Enhancement (streaming, SC API, export)

---

## QUICK REFERENCE COMMANDS

```bash
# Start dev server
npm run dev

# Database operations
npx prisma generate      # Regenerate Prisma client
npx prisma db push       # Push schema to database
npx prisma studio        # Open database GUI

# Docker operations
docker ps                # List running containers
docker start verseweaver-db    # Start database
docker stop verseweaver-db     # Stop database
docker logs verseweaver-db     # View logs

# Testing
curl http://localhost:3000/api/auth/test
```

---

## COMMON MISTAKES TO AVOID

### ❌ Don't: Hardcode Values
Use `process.env.VARIABLE_NAME` instead of hardcoded strings.

### ❌ Don't: Expose Internal Errors
Log with `console.error()`, return generic messages to users.

### ❌ Don't: Skip Input Validation
Always validate with Zod schemas before processing.

### ❌ Don't: Forget Authentication Checks
Use `requireSession()` on protected routes.

### ❌ Don't: Create New Prisma Clients
Import `db` from `@/lib/db` (singleton pattern).

### ❌ Don't: Ignore TypeScript Errors
Fix type issues, don't use `any` or `@ts-ignore`.

### ❌ Don't: Commit `.env` Files
Only commit `.env.example` with placeholders.

### ❌ Don't: Forget Error Handling
Wrap async operations in try/catch blocks.

### ❌ Don't: Use `any` Type
Use proper types or `unknown` instead.

### ❌ Don't: Skip Database Indexes
Add `@@index([field])` for frequently queried fields.

**For detailed explanations:** See `docs/learning-guide.md`

---

## QUICK GLOSSARY

**API** - REST endpoints that frontend calls  
**ORM** - Prisma converts TypeScript to SQL  
**CRUD** - Create, Read, Update, Delete operations  
**Session** - Database-stored login state (not JWT)  
**Prisma Client** - Generated TypeScript database client  
**Zod** - Schema validation library  
**Async/Await** - Wait for slow operations (DB queries)  
**Try/Catch** - Error handling syntax  

**For detailed explanations:** See `docs/learning-guide.md`

---

## CODE REVIEW CHECKLIST

Use this checklist before marking any task as complete:

### ✅ File Structure
- [ ] Files are in correct directories (API routes in `src/app/api/`, components in `src/components/`)
- [ ] File names follow conventions (kebab-case for files, PascalCase for components)
- [ ] No duplicate files or conflicting implementations

### ✅ TypeScript
- [ ] No `any` types (use proper types or `unknown`)
- [ ] All functions have return types
- [ ] Imports are correct and resolve
- [ ] No TypeScript errors (check with `npm run build` or IDE)

### ✅ Code Quality
- [ ] Follows existing code patterns (see CODE PATTERNS section)
- [ ] Uses named exports (not default exports for utilities)
- [ ] Functions are focused (do one thing)
- [ ] No commented-out code (remove or explain why it's there)
- [ ] Meaningful variable names (not `x`, `data`, `temp`)

### ✅ Error Handling
- [ ] All async operations wrapped in try/catch
- [ ] Errors are logged with `console.error()`
- [ ] User-friendly error messages (no stack traces exposed)
- [ ] Proper HTTP status codes (400 for validation, 401 for auth, 404 for not found, 500 for server errors)

### ✅ Security
- [ ] Authentication checks on protected routes (`requireSession()`)
- [ ] Input validation with Zod schemas
- [ ] No secrets in code (use environment variables)
- [ ] SQL injection prevented (using Prisma, not raw SQL)
- [ ] XSS prevention (HttpOnly cookies, no `dangerouslySetInnerHTML`)

### ✅ Database
- [ ] Uses Prisma client from `@/lib/db` (not new instances)
- [ ] Includes relations when needed (`include: { character: true }`)
- [ ] Handles null/undefined cases (user not found, etc.)
- [ ] Proper error handling for database failures
- [ ] Queries are efficient (not N+1 queries)

### ✅ API Routes
- [ ] Standard response format: `{ success: boolean, data?: T, error?: string }`
- [ ] Proper HTTP methods (GET for read, POST for create, etc.)
- [ ] Request validation with Zod
- [ ] Authentication where required
- [ ] CORS handled (Next.js does this automatically)

### ✅ Testing
- [ ] Endpoint tested with valid input (happy path)
- [ ] Endpoint tested with invalid input (validation errors)
- [ ] Endpoint tested without authentication (if protected)
- [ ] Database queries verified (data actually saved/retrieved)
- [ ] Error cases handled gracefully

### ✅ Documentation
- [ ] Complex logic has comments explaining "why"
- [ ] Function names are self-documenting
- [ ] No magic numbers (use named constants)
- [ ] README or code comments updated if needed

### ✅ Performance
- [ ] No unnecessary database queries
- [ ] No blocking operations in API routes
- [ ] Large data sets are paginated (if applicable)
- [ ] Images/assets optimized (if applicable)

### ✅ Accessibility (for UI components)
- [ ] Semantic HTML elements
- [ ] ARIA labels where needed
- [ ] Keyboard navigation works
- [ ] Screen reader friendly

### ✅ Browser Compatibility
- [ ] Works in modern browsers (Chrome, Firefox, Safari, Edge)
- [ ] Graceful degradation for unsupported features
- [ ] No browser-specific code without fallbacks

---

## ADDITIONAL PATTERNS & CONVENTIONS

### Naming Conventions

#### Files
- **API routes:** `route.ts` (Next.js convention)
- **Components:** `ComponentName.tsx` (PascalCase)
- **Utilities:** `utility-name.ts` (kebab-case)
- **Hooks:** `useHookName.ts` (camelCase, starts with "use")
- **Types:** `index.ts` in `types/` folder

#### Variables & Functions
- **Variables:** `camelCase` (e.g., `userName`, `sessionData`)
- **Functions:** `camelCase` (e.g., `createSession`, `validatePassword`)
- **Constants:** `UPPER_SNAKE_CASE` (e.g., `MAX_TOKENS`, `SESSION_DURATION`)
- **Types/Interfaces:** `PascalCase` (e.g., `Character`, `ApiResponse`)
- **Enums:** `PascalCase` for name, `UPPER_SNAKE_CASE` for values (e.g., `PlayStyle.COMBAT`)

#### Database
- **Models:** `PascalCase` singular (e.g., `User`, `Character`, `Story`)
- **Fields:** `camelCase` (e.g., `userId`, `createdAt`)
- **Relations:** `camelCase` plural (e.g., `characters`, `sessions`)

### File Organization Patterns

#### API Routes
```
src/app/api/
  ├── [resource]/
  │   ├── route.ts              # List (GET) and Create (POST)
  │   └── [id]/
  │       ├── route.ts          # Read (GET), Update (PUT), Delete (DELETE)
  │       └── [action]/
  │           └── route.ts      # Custom actions
```

#### Components
```
src/components/
  ├── ui/                       # shadcn/ui base components
  ├── CharacterCard.tsx         # Feature-specific components
  └── NarrativeDisplay.tsx
```

#### Utilities
```
src/lib/
  ├── [domain]/                 # Grouped by domain (auth, ai, sc)
  │   ├── [utility].ts          # Related utilities together
  │   └── types.ts              # Domain-specific types
```

### Import Order Convention
```typescript
// 1. External libraries
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

// 2. Internal utilities
import db from '@/lib/db';
import { requireSession } from '@/lib/auth/session';

// 3. Types
import type { Character, ApiResponse } from '@/types';

// 4. Constants (if any)
const MAX_RETRIES = 3;
```

### Component Structure Pattern
```typescript
'use client'; // Only if needed (interactivity, hooks)

import { useState } from 'react';
import type { Character } from '@/types';

interface ComponentProps {
  // Props defined here
}

export function ComponentName({ prop1, prop2 }: ComponentProps) {
  // 1. Hooks
  const [state, setState] = useState();
  
  // 2. Event handlers
  const handleClick = () => { ... };
  
  // 3. Effects
  useEffect(() => { ... }, []);
  
  // 4. Render
  return <div>...</div>;
}
```

### API Response Pattern
Always use this structure:
```typescript
// Success
{ success: true, data: T }

// Error
{ success: false, error: string }
```

Never mix formats or add extra fields inconsistently.

### Error Message Patterns
- **Validation errors:** Specific to the field (e.g., "Email is required")
- **Authentication errors:** Generic (e.g., "Invalid email or password")
- **Server errors:** Generic (e.g., "Failed to process request")
- **Not found:** Specific resource (e.g., "Character not found")

### Database Query Patterns

#### Find One
```typescript
const user = await db.user.findUnique({
  where: { id: userId },
});
if (!user) {
  throw new Error('User not found');
}
```

#### Find Many with Filters
```typescript
const characters = await db.character.findMany({
  where: { userId },
  orderBy: { createdAt: 'desc' },
  take: 10,
});
```

#### Create with Relations
```typescript
const story = await db.story.create({
  data: {
    characterId,
    title: 'New Story',
    summary: '...',
    character: { connect: { id: characterId } }, // If needed
  },
});
```

#### Update
```typescript
const updated = await db.character.update({
  where: { id: characterId },
  data: { name: newName },
});
```

#### Delete
```typescript
await db.character.delete({
  where: { id: characterId },
});
```

### Authentication Pattern Variations

#### Public Route (No Auth)
```typescript
export async function GET() {
  // No auth check needed
}
```

#### Protected Route (Auth Required)
```typescript
export async function POST(request: NextRequest) {
  const session = await requireSession(); // Throws if not authenticated
  const userId = session.user.id;
  // Use userId in query
}
```

#### Optional Auth Route
```typescript
export async function GET() {
  const session = await getSession(); // Returns null if not authenticated
  if (session) {
    // Show personalized content
  } else {
    // Show public content
  }
}
```

### Validation Pattern Variations

#### Simple Validation
```typescript
const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
});
```

#### Complex Validation
```typescript
const schema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain uppercase letter'),
  age: z.number().int().min(18).max(100),
});
```

#### Optional Fields
```typescript
const schema = z.object({
  required: z.string(),
  optional: z.string().optional(),
  nullable: z.string().nullable(),
});
```

### State Management Pattern
For simple state, use React hooks:
```typescript
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const [data, setData] = useState<Type | null>(null);
```

For complex state, consider useReducer or external library (not needed yet).

### Async Operation Pattern
```typescript
const handleSubmit = async () => {
  setLoading(true);
  setError(null);
  
  try {
    const response = await fetch('/api/endpoint', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    
    const result = await response.json();
    
    if (result.success) {
      setData(result.data);
    } else {
      setError(result.error);
    }
  } catch (err) {
    setError('Failed to submit');
  } finally {
    setLoading(false);
  }
};
```

---

## NOTES FOR WORKER AGENTS

1. **Read this file first** - Understand project context before starting
2. **Check current phase** - Don't implement features from future phases
3. **Follow patterns** - Use code examples above as templates
4. **Test your work** - Verify endpoints work before marking complete
5. **Ask if stuck** - Factory Droid is here to help
6. **Educational context** - Include brief explanations in code comments when appropriate
7. **Use the checklist** - Review CODE REVIEW CHECKLIST before marking complete
8. **Avoid common mistakes** - Reference COMMON MISTAKES section

---

## CONTACT & COORDINATION

- **Factory Droid:** Primary planning and coordination agent
- **Worker Agents:** Specialized implementation agents
- **Human User:** Final decision maker, provides API keys and requirements

**Workflow:** Factory Droid → Creates worker prompts → Worker implements → Factory Droid verifies → Reports to human

---

*This document is a living reference. Update as project evolves.*

