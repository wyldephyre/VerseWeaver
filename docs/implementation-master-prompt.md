# Master Prompt Feature - Implementation Guide

## Overview

This guide provides step-by-step instructions for implementing a master prompt system for story creation in Verseweaver. The feature allows players to input their open-ended vision/goal for a story, then the AI will ask leading tabletop RPG-style questions about origin story, backstory, and narrative direction before creating the story.

## Architecture

The master prompt feature follows the same pattern as character creation:
1. Player inputs master prompt (open-ended goal/vision)
2. AI conversation asks leading questions (origin story, backstory, themes, setting)
3. AI generates summary with extracted information
4. Story created with masterPrompt stored in database
5. Master prompt included in GM system prompt for story guidance

## Implementation Steps

### Step 1: Database Schema Update

**File:** `prisma/schema.prisma`

Add the `masterPrompt` field to the Story model:

```prisma
model Story {
  id            String   @id @default(cuid())
  characterId   String
  
  title         String   @default("Untitled Story")
  summary       String   @db.Text  // Rolling summary
  currentArc    String?  // Current major plotline
  masterPrompt  String?  @db.Text  // Player's vision/goal for the story
  
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  // ... rest of relations
}
```

**After making changes:**
```bash
npx prisma db push
npx prisma generate
```

### Step 2: AI Prompts

**File:** `src/lib/ai/prompts.ts`

Add the story creation system prompt and helper function:

```typescript
// ============================================
// STORY CREATION PROMPTS
// ============================================

export const STORY_CREATION_SYSTEM = `# VERSEWEAVER - STORY CREATION GUIDE

You are helping a player create their Star Citizen story. They've provided a master prompt - their open-ended goal or vision for where they want the story to go. Your job is to ask engaging, tabletop RPG-style questions to flesh out the story's foundation.

## YOUR APPROACH
- Be conversational and immersive, like a GM at session zero
- Use tabletop RPG terminology naturally (origin story, backstory, character arc, etc.)
- Ask ONE question at a time - don't overwhelm
- React to their answers with interest before asking the next question
- Build on what they tell you - make connections
- Keep it voice-friendly (short, punchy responses)

## QUESTION FLOW
Guide them through these areas naturally (not as a checklist):

1. **Origin Story & Backstory**
   - What events or circumstances set this story in motion?
   - What's the character's backstory relevant to this narrative?
   - Any important history, connections, or past events that matter?

2. **Story Direction & Themes**
   - What themes or conflicts interest them?
   - What kind of journey do they envision?
   - Any specific goals, ambitions, or challenges?

3. **Setting & Context**
   - Where does this story begin?
   - What's the current situation or state of affairs?
   - Any important locations, factions, or organizations involved?

4. **Narrative Tone & Style**
   - What kind of story feel are they going for?
   - Any specific inspirations or references?

## TONE
Match the energy of a friendly GM who's genuinely interested in helping them craft an epic story. Be encouraging but not sycophantic. Use tabletop RPG language naturally.

When you have enough information, provide a summary in this exact format:
---STORY SUMMARY---
Title: [story title]
Master Prompt: [their original vision]
Origin Story: [what set things in motion]
Backstory: [relevant character/context history]
Initial Setting: [where/how it begins]
Themes: [key themes or conflicts]
---END SUMMARY---`;

export function buildStoryCreationPrompt(masterPrompt: string): string {
  return `The player has provided this master prompt for their story:

"${masterPrompt}"

Based on this, start asking leading questions about their origin story, backstory, and story direction. Use tabletop RPG terminology. Begin with a warm, engaging question that builds on their vision.`;
}
```

Update `buildGMSystemPrompt` to include the master prompt:

```typescript
export function buildGMSystemPrompt(context: {
  character: Character;
  story: Story;
  activeThreads: PlotThread[];
  activeContracts: Contract[];
  npcs: NPC[];
  locationInfo?: string;
}): string {
  const { character, story, activeThreads, activeContracts, npcs, locationInfo } = context;

  return `# VERSEWEAVER GAME MASTER

// ... existing content ...

## STORY SO FAR
Title: ${story.title}
${story.currentArc ? `Current Arc: ${story.currentArc}` : ''}
${story.masterPrompt ? `Master Vision: ${story.masterPrompt}` : ''}

Summary:
${story.summary}

// ... rest of prompt ...
`;
}
```

### Step 3: API Endpoint

**File:** `src/app/api/stories/create-conversation/route.ts` (NEW FILE)

Create a new API endpoint modeled after the character creation conversation endpoint:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateResponse } from '@/lib/ai/client';
import { STORY_CREATION_SYSTEM, buildStoryCreationPrompt } from '@/lib/ai/prompts';
import type { AIMessage } from '@/lib/ai/client';

const conversationSchema = z.object({
  conversationHistory: z.string(),
  userMessage: z.string().optional(),
  masterPrompt: z.string().optional(),
  action: z.enum(['start', 'continue', 'check_summary', 'generate_summary']),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = conversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.errors.map(e => e.message).join(', '),
        },
        { status: 400 }
      );
    }

    const { conversationHistory, userMessage, masterPrompt, action } = parsed.data;

    let response: string;
    let messages: AIMessage[] = [];

    switch (action) {
      case 'start':
        if (!masterPrompt) {
          return NextResponse.json(
            { success: false, error: 'masterPrompt required for start action' },
            { status: 400 }
          );
        }
        messages = [
          {
            role: 'user',
            content: buildStoryCreationPrompt(masterPrompt),
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { temperature: 0.9 }
        );
        break;

      case 'check_summary':
        messages = [
          {
            role: 'user',
            content: `Based on this conversation, determine if we have enough information to create a story summary. Respond with ONLY "YES" or "NO".\n\n${conversationHistory}`,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { temperature: 0.3, maxTokens: 10 }
        );
        break;

      case 'generate_summary':
        const summaryPrompt = `Based on the conversation below, extract all story information and provide a summary in this exact format:
---STORY SUMMARY---
Title: [story title]
Master Prompt: [their original vision]
Origin Story: [what set things in motion]
Backstory: [relevant character/context history]
Initial Setting: [where/how it begins]
Themes: [key themes or conflicts]
---END SUMMARY---

If any field is not mentioned, use reasonable defaults or leave blank.

CONVERSATION:
${conversationHistory}`;

        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          [{ role: 'user', content: summaryPrompt }],
          { temperature: 0.5 }
        );
        break;

      case 'continue':
      default:
        if (!userMessage) {
          return NextResponse.json(
            { success: false, error: 'userMessage required for continue action' },
            { status: 400 }
          );
        }
        messages = [
          {
            role: 'user',
            content: `Continue the story creation conversation. Ask the next natural question based on what you've learned so far. Keep it conversational, voice-friendly, and use tabletop RPG terminology.\n\n${conversationHistory}\n\nPLAYER: ${userMessage}\n\n`,
          },
        ];
        response = await generateResponse(
          STORY_CREATION_SYSTEM,
          messages,
          { temperature: 0.9 }
        );
        break;
    }

    return NextResponse.json({
      success: true,
      data: { response },
    });
  } catch (error) {
    console.error('Story creation conversation error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process conversation' },
      { status: 500 }
    );
  }
}
```

### Step 4: Story Creation Page Update

**File:** `src/app/play/new/page.tsx`

Transform the simple story creation page into a multi-step flow similar to character creation:

**Key Changes:**
1. Add state for multi-step flow: `'master-prompt' | 'conversation' | 'summary' | 'creating' | 'complete'`
2. Add master prompt input step with text area and voice support
3. Add conversation step (similar to character creation)
4. Add summary review step
5. Update story creation to include masterPrompt

**Example structure:**

```typescript
type CreationStep = 'master-prompt' | 'conversation' | 'summary' | 'creating' | 'complete';

export default function NewStoryPage() {
  const [step, setStep] = useState<CreationStep>('master-prompt');
  const [masterPrompt, setMasterPrompt] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [storySummary, setStorySummary] = useState<string>('');
  // ... other state

  // Voice input hook (reuse from character creation)
  const { isListening, startListening, stopListening, transcript } = useVoiceInput({
    onResult: (text) => {
      if (step === 'master-prompt') {
        setMasterPrompt(prev => prev + (prev ? ' ' : '') + text);
      } else if (step === 'conversation') {
        setInputText(prev => prev + (prev ? ' ' : '') + text);
      }
    },
  });

  const handleMasterPromptSubmit = async () => {
    if (!masterPrompt.trim()) return;
    
    // Start conversation with master prompt
    const response = await fetch('/api/stories/create-conversation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'start',
        masterPrompt: masterPrompt.trim(),
        conversationHistory: '',
      }),
    });

    const data = await response.json();
    if (data.success) {
      setMessages([{
        id: 'welcome-1',
        role: 'AI',
        content: data.data.response,
        createdAt: new Date(),
      }]);
      setStep('conversation');
    }
  };

  // Continue conversation logic (similar to character creation)
  // Summary generation logic
  // Story creation with masterPrompt
}
```

**Reference:** See `src/app/create/page.tsx` for the full pattern.

### Step 5: Story API Update

**File:** `src/app/api/stories/route.ts`

Update the story creation schema and handler:

```typescript
const createStorySchema = z.object({
  characterId: z.string().min(1, 'Character ID is required'),
  title: z.string().optional(),
  masterPrompt: z.string().optional(),
  summary: z.string().optional(), // Initial summary from conversation
});

export async function POST(request: NextRequest) {
  // ... existing auth and validation ...

  const { characterId, title, masterPrompt, summary } = parsed.data;

  // Create story
  const story = await db.story.create({
    data: {
      characterId,
      title: title || 'Untitled Story',
      summary: summary || '',
      masterPrompt: masterPrompt || null,
    },
    // ... select fields
  });

  return NextResponse.json({
    success: true,
    data: story,
  });
}
```

### Step 6: Types Update

**File:** `src/types/index.ts`

Update the Story interface to include masterPrompt:

```typescript
export interface Story {
  id: string;
  characterId: string;
  title: string;
  summary: string;
  currentArc?: string;
  masterPrompt?: string;  // Add this
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

## Key Implementation Details

### Master Prompt Flow

1. **Master Prompt Input**
   - Player enters open-ended goal/vision in text area
   - Voice input supported via `useVoiceInput` hook
   - Submit button starts conversation

2. **AI Conversation**
   - AI receives master prompt and asks leading questions:
     - Origin story (what set things in motion)
     - Backstory (relevant character/context history)
     - Story direction & themes
     - Initial setting
   - Conversation continues until AI determines enough info gathered

3. **Summary Generation**
   - AI extracts information into structured summary
   - Player reviews summary
   - Can go back to conversation if needed

4. **Story Creation**
   - Story created with masterPrompt stored in database
   - Summary used as initial story summary
   - Redirect to play page

### Tabletop RPG Terminology

The AI should use natural tabletop RPG language:
- "origin story" instead of just "backstory"
- "character arc"
- "session zero"
- "narrative hooks"
- "plot threads"
- "campaign direction"

### Integration with GM

The masterPrompt is included in the GM system prompt so it guides all story generation. It appears in the "STORY SO FAR" section as "Master Vision" to remind the AI of the player's original goal.

## Testing Checklist

- [ ] Master prompt input accepts text and voice
- [ ] AI conversation asks appropriate leading questions using tabletop RPG terminology
- [ ] Summary extraction works correctly with all fields
- [ ] Story created with masterPrompt in database
- [ ] GM system prompt includes masterPrompt when present
- [ ] Existing story creation flow still works (backward compatibility)
- [ ] Voice input works in both master prompt and conversation steps
- [ ] Error handling for API failures
- [ ] Navigation between steps works correctly

## Reference Files

- Character creation conversation API: `src/app/api/characters/create-conversation/route.ts`
- Character creation page: `src/app/create/page.tsx`
- AI prompts: `src/lib/ai/prompts.ts`
- Story API: `src/app/api/stories/route.ts`
- Story creation page: `src/app/play/new/page.tsx`
- Voice hook: `src/hooks/useVoice.ts`
- Types: `src/types/index.ts`

## Notes

- The master prompt is optional - existing stories without it should still work
- The conversation flow should feel natural and not rushed
- Voice input is critical for the voice-first experience
- The AI should adapt its questions based on the master prompt content
- Keep responses concise for voice playback

