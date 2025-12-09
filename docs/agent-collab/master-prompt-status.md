# Master Prompt Feature - Implementation Status

**Feature:** Master Prompt System for Story Creation  
**Status:** Ready for Implementation  
**Created:** 2025-12-09

---

## Overview

Implement master prompt system that allows players to input their open-ended vision/goal for a story, then guides them through conversational flow with tabletop RPG-style questions.

## Implementation Checklist

### Database
- [ ] Add `masterPrompt` field to Story model in `prisma/schema.prisma`
- [ ] Run `npx prisma db push`
- [ ] Run `npx prisma generate`

### AI Prompts
- [ ] Add `STORY_CREATION_SYSTEM` constant to `src/lib/ai/prompts.ts`
- [ ] Add `buildStoryCreationPrompt()` function
- [ ] Update `buildGMSystemPrompt()` to include masterPrompt

### API
- [ ] Create `src/app/api/stories/create-conversation/route.ts`
- [ ] Implement 'start' action (with masterPrompt)
- [ ] Implement 'continue' action
- [ ] Implement 'check_summary' action
- [ ] Implement 'generate_summary' action
- [ ] Update `src/app/api/stories/route.ts` to accept masterPrompt

### Frontend
- [ ] Update `src/app/play/new/page.tsx` with multi-step flow
- [ ] Add master prompt input step (text + voice)
- [ ] Add conversation step
- [ ] Add summary review step
- [ ] Integrate voice input hook
- [ ] Handle story creation with masterPrompt

### Types
- [ ] Add `masterPrompt?: string` to Story interface in `src/types/index.ts`

### Testing
- [ ] Test master prompt input (text + voice)
- [ ] Test AI conversation flow
- [ ] Test summary generation
- [ ] Test story creation with masterPrompt
- [ ] Test GM system prompt includes masterPrompt
- [ ] Test backward compatibility

## Notes

- Follow pattern from character creation (`/create` page)
- Use tabletop RPG terminology in AI prompts
- Voice-first experience is critical
- Master prompt is optional for backward compatibility

## Reference Documentation

- **Implementation Guide:** `docs/implementation-master-prompt.md`
- **Handoff Document:** `docs/handoffs/master-prompt-implementation.md`

