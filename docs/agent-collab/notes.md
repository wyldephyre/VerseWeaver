# Agent Collaboration Notes

This file is for shared notes and observations between agents working on Verseweaver.

---

## Master Prompt Feature (2025-12-09)

### Implementation Notes
- Feature follows same pattern as character creation
- Master prompt is separate from character creation - it's for story direction
- AI should use tabletop RPG terminology naturally
- Voice input is critical for both master prompt and conversation steps

### Key Files to Reference
- Character creation: `src/app/create/page.tsx` and `src/app/api/characters/create-conversation/route.ts`
- AI prompts: `src/lib/ai/prompts.ts`
- Voice hook: `src/hooks/useVoice.ts`

### Important Considerations
- Master prompt is optional - existing stories should still work
- GM system prompt should include masterPrompt when present
- Keep responses concise for voice playback
- AI should adapt questions based on master prompt content

---

## General Notes

Add notes here as needed for agent-to-agent communication.

