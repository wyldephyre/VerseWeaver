# Conversation Handoffs

This folder contains handoff summaries from Factory Droid conversations. These summaries capture the current state of the project when context gets full or when switching conversations.

## Purpose

- **Version Control:** Track project state over time in git
- **Reference:** Easy lookup of what was done when
- **Backup:** Safe storage of conversation context
- **Timeline:** See project progress chronologically

## Naming Convention

Handoff files are named: `YYYY-MM-DD-HHMM-description.md`

**Format:** Date (YYYY-MM-DD) + Time (HHMM 24-hour) + Description

Examples:
- `2025-12-09-1232-character-crud-complete.md` (created at 12:32 PM)
- `2025-12-09-1430-handoff-system-complete.md` (created at 2:30 PM)
- `2025-12-10-0915-phase1b-complete.md` (created at 9:15 AM)

**Why timestamps?** Makes it easy to identify the most recent handoff when multiple exist on the same day.

## How It Works

1. Say **"handoff"** in the Factory Droid conversation
2. Factory Droid generates a summary from current conversation
3. Summary is automatically saved to this folder
4. File path is shown for easy reference
5. Commit to git with your code changes

## What Gets Saved

Each handoff includes:
- Current phase and completion status
- Recently completed work
- Work in progress
- Next steps
- Key decisions made
- Blockers/issues
- Testing status
- Important context

## Usage Tips

- **Before breaks:** Generate handoff to preserve context
- **After milestones:** Save handoff to mark completion
- **Context full:** Use handoff to start fresh conversation
- **Reference later:** Search past handoffs to see what was done

## Integration

These handoffs are tracked in git, so they're:
- Version controlled with your code
- Available in your repository
- Easy to reference in new conversations
- Part of your project documentation

---

**Note:** Handoffs don't contain sensitive data (no API keys, passwords, etc.) - just project state and context.

