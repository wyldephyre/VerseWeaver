# VERSEWEAVER - Master Prompt Feature Implementation

**Feature:** Master Prompt System for Story Creation  
**Status:** Ready for Implementation  
**Priority:** High

---

## OVERVIEW

Implement a master prompt system that allows players to input their open-ended vision/goal for a story, then guides them through a conversational flow where the AI asks leading tabletop RPG-style questions about origin story, backstory, and narrative direction.

## CONTEXT

This feature follows the same pattern as character creation (`/create` page). The master prompt is separate from character creation and is used specifically for story creation to establish narrative direction.

## IMPLEMENTATION TASKS

### 1. Database Schema Update
**File:** `prisma/schema.prisma`
- Add `masterPrompt String? @db.Text` to Story model
- Run `npx prisma db push` after changes

### 2. AI Prompts
**File:** `src/lib/ai/prompts.ts`
- Add `STORY_CREATION_SYSTEM` constant (tabletop RPG terminology)
- Add `buildStoryCreationPrompt(masterPrompt: string)` function
- Update `buildGMSystemPrompt()` to include masterPrompt in context

### 3. API Endpoint (NEW)
**File:** `src/app/api/stories/create-conversation/route.ts`
- Model after `src/app/api/characters/create-conversation/route.ts`
- Handle actions: 'start', 'continue', 'check_summary', 'generate_summary'
- Accept masterPrompt in request body

### 4. Story Creation Page Update
**File:** `src/app/play/new/page.tsx`
- Transform into multi-step flow:
  1. Master prompt input (text area + voice)
  2. AI conversation (leading questions)
  3. Summary review
  4. Story creation
- Use `useVoiceInput` hook from `src/hooks/useVoice.ts`
- Reference `src/app/create/page.tsx` for pattern

### 5. Story API Update
**File:** `src/app/api/stories/route.ts`
- Update `createStorySchema` to accept `masterPrompt` and `summary`
- Store masterPrompt when creating story

### 6. Types Update
**File:** `src/types/index.ts`
- Add `masterPrompt?: string` to Story interface

## KEY REQUIREMENTS

### Master Prompt Flow
1. Player enters open-ended goal/vision
2. AI asks leading questions (origin story, backstory, themes, setting)
3. AI generates summary with extracted information
4. Story created with masterPrompt stored

### Tabletop RPG Terminology
AI must use natural tabletop RPG language:
- "origin story" (not just "backstory")
- "character arc"
- "session zero"
- "narrative hooks"
- "plot threads"

### Integration
- Master prompt included in GM system prompt as "Master Vision"
- Guides all story generation
- Optional field (backward compatible)

## REFERENCE FILES

- **Character creation pattern:** `src/app/api/characters/create-conversation/route.ts` and `src/app/create/page.tsx`
- **AI prompts:** `src/lib/ai/prompts.ts`
- **Story API:** `src/app/api/stories/route.ts`
- **Voice hook:** `src/hooks/useVoice.ts`
- **Types:** `src/types/index.ts`

## DETAILED GUIDE

See `docs/implementation-master-prompt.md` for comprehensive implementation guide with code examples.

## TESTING CHECKLIST

- [ ] Master prompt input (text + voice)
- [ ] AI conversation with tabletop RPG terminology
- [ ] Summary extraction
- [ ] Story creation with masterPrompt
- [ ] GM system prompt includes masterPrompt
- [ ] Backward compatibility (stories without masterPrompt)
- [ ] Voice input in both steps
- [ ] Error handling

## NOTES

- Voice-first experience is critical
- Keep responses concise for voice playback
- AI should adapt questions based on master prompt content
- Master prompt is optional for backward compatibility

