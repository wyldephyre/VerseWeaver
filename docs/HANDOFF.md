# FACTORY / CURSOR HANDOFF PROMPTS

Use these prompts to continue development in Factory AI or Cursor IDE.

---

## INITIAL SETUP PROMPT

```
I'm continuing development on Verseweaver, an AI storytelling app for Star Citizen. 

The project is scaffolded with:
- Next.js 14 App Router
- Prisma + PostgreSQL
- Claude API integration
- Voice input via Web Speech API
- Star Citizen lore database

Read the .cursorrules file and README.md for context. The core GM logic is in src/lib/ai/.

Current status: Basic structure complete. Need to build out character creation, authentication, and full story persistence UI.
```

---

## TASK PROMPTS

### 1. Complete Character Creation Flow

```
Build the character creation flow at /create:

1. Create src/app/create/page.tsx - multi-step form with voice support
2. The AI should ask questions conversationally (see CHARACTER_CREATION_SYSTEM prompt in src/lib/ai/prompts.ts)
3. Steps: Welcome → Origin questions → Profession questions → Narrative preferences → Summary confirmation
4. Save character to database when complete
5. Use the Character schema from prisma/schema.prisma
6. Redirect to /play/[storyId] after creating story

Make it feel like talking to a GM at session zero, not filling out a form.
```

### 2. Add Authentication

```
Add simple email/password auth using NextAuth.js:

1. Create src/app/api/auth/[...nextauth]/route.ts
2. Create src/app/(auth)/login/page.tsx and register/page.tsx
3. Use the existing User and UserSession models in Prisma
4. Add session provider to layout.tsx
5. Protect /dashboard, /create, and /play routes
6. Show user info in header when logged in

Keep it simple - we can add OAuth later.
```

### 3. Build Dashboard

```
Create the user dashboard at /dashboard:

1. List user's characters with their stories
2. Show story progress (session count, last played)
3. Quick actions: Continue story, Create new character, Export
4. Show active plot threads and contracts for each story
5. Link to /play/[storyId] for each story

Use cards for characters, show their ship and current location.
```

### 4. Story Export Feature

```
Implement story export at /api/export/[storyId]/[format]:

Formats needed:
- social: Twitter thread format (see buildSocialExportPrompt)
- longform: Prose narrative (see buildLongformExportPrompt)  
- recap: "Previously on..." summary (see buildRecapExportPrompt)
- sheet: Character sheet with current state

1. Create API routes for each format
2. Create ExportModal component for UI
3. Add export button to play page header
4. Return downloadable text/markdown files

Use the prompt functions in src/lib/ai/prompts.ts
```

### 5. Integrate Star Citizen API

```
Wire up the Star Citizen API for live data:

1. Use src/lib/sc/api.ts (already has client code)
2. Add ship selector to character creation (searchShips function)
3. Add location autocomplete using getLocation
4. Show faction info in narrative context
5. Cache API responses to avoid rate limits

Get an API key from starcitizen-api.com and add to .env
```

### 6. Add Session Management

```
Improve session handling in the play interface:

1. Create POST /api/stories/[storyId]/sessions to start sessions
2. Create PUT /api/sessions/[id] to update with messages
3. Create POST /api/sessions/[id]/end to close and summarize
4. Show session history in play page sidebar
5. Auto-save messages as they're sent
6. Generate summary when session ends (use summarizeSession in GM class)

Never lose a message - save immediately after send.
```

### 7. Voice Output (TTS)

```
Add text-to-speech for GM responses:

1. Create src/lib/voice/synthesis.ts
2. Use Web Speech API SpeechSynthesis as default
3. Optional: ElevenLabs integration for premium voices
4. Add play/pause button to GM messages
5. Auto-play option in settings
6. Voice selection dropdown

Keep browser TTS as fallback - not everyone has ElevenLabs.
```

### 8. Mobile Responsive

```
Make the play interface work on mobile:

1. Collapsible sidebar for character info
2. Full-width message input
3. Touch-friendly voice button (hold to speak)
4. Swipe gestures for panels
5. Test on iOS Safari and Android Chrome

Voice input is critical on mobile - make the mic button prominent.
```

---

## BUG FIX PROMPTS

### Fix Voice Recognition

```
Voice input stops working after a few messages. Debug useVoice.ts:

- Check if recognition instance is being recreated
- Verify onend handler properly resets state
- Add reconnection logic if aborted
- Test in Chrome, Firefox, Safari
```

### Fix Message Ordering

```
Messages sometimes appear out of order in the chat:

- Check createdAt timestamps in database
- Verify messages are sorted by createdAt ascending
- Add optimistic UI updates with proper ordering
- Handle race conditions when sending rapidly
```

---

## FEATURE ENHANCEMENT PROMPTS

### Add Plot Thread Tracking

```
The GM creates plot threads but they're not tracked in UI:

1. Parse GM responses for new plot threads (JSON tags or keywords)
2. Create PlotThread records automatically
3. Show active threads in sidebar
4. Allow player to mark threads resolved
5. Feed thread status back to GM context
```

### Add NPC Memory

```
NPCs should remember previous interactions:

1. When GM mentions an NPC, check if they exist in database
2. Create NPC record with personality extracted from context
3. Include NPC history in GM context for future interactions
4. Show NPC relationship status in character panel
5. Track last location where NPC was seen
```

---

## DEPLOYMENT PROMPT

```
Prepare for Vercel deployment:

1. Verify all env vars are in .env.example
2. Set up PostgreSQL on Supabase or Railway
3. Configure NEXTAUTH_URL for production
4. Add rate limiting to API routes
5. Set up error tracking (Sentry)
6. Create vercel.json if needed
7. Test production build locally with `npm run build`
```

---

## NOTES FOR DEVELOPERS

- The GM brain is in src/lib/ai/gm.ts - GameMaster class
- System prompts are modular in src/lib/ai/prompts.ts
- Star Citizen lore is pre-loaded in data/lore/star-citizen.json
- Voice hooks are in src/hooks/useVoice.ts
- Database schema is the source of truth - check prisma/schema.prisma

When in doubt, read the .cursorrules file. It has the project conventions.
