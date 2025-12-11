// Story creation draft management using localStorage

export interface StoryCreationDraft {
  step: 'flavor-questions' | 'stage-questions' | 'text-input' | 'collaborative-origin' | 'summary';
  flavorAnswers: {
    setting?: string | string[];
    theme?: string | string[];
    tone?: string | string[];
    conflict?: string | string[];
  };
  flavorCustomInputs: {
    setting?: string;
    theme?: string;
    tone?: string;
    conflict?: string;
  };
  stageAnswers: {
    incitingIncident?: string;
    antagonist?: string;
    stakes?: string;
    goal?: string;
    hook?: string;
  };
  masterPrompt: string;
  messages: Array<{
    id: string;
    role: 'AI' | 'PLAYER';
    content: string;
    createdAt: string;
  }>;
  conversationHistory: string;
  characterId: string;
  timestamp: number;
  version: string;
}

const STORAGE_KEY_PREFIX = 'verseweaver:story-creation-draft:';
const CURRENT_VERSION = '2.0'; // Updated to support multi-select flavor answers

function getStorageKey(characterId: string): string {
  return `${STORAGE_KEY_PREFIX}${characterId}`;
}

export function saveDraft(
  characterId: string,
  step: StoryCreationDraft['step'],
  flavorAnswers: StoryCreationDraft['flavorAnswers'],
  flavorCustomInputs: StoryCreationDraft['flavorCustomInputs'],
  stageAnswers: StoryCreationDraft['stageAnswers'],
  masterPrompt: string,
  messages: StoryCreationDraft['messages'],
  conversationHistory: string
): void {
  try {
    const draft: StoryCreationDraft = {
      step,
      flavorAnswers,
      flavorCustomInputs,
      stageAnswers,
      masterPrompt,
      messages,
      conversationHistory,
      characterId,
      timestamp: Date.now(),
      version: CURRENT_VERSION,
    };
    localStorage.setItem(getStorageKey(characterId), JSON.stringify(draft));
  } catch (error) {
    console.error('Failed to save story creation draft:', error);
  }
}

export function loadDraft(characterId: string): StoryCreationDraft | null {
  try {
    const stored = localStorage.getItem(getStorageKey(characterId));
    if (!stored) return null;
    
    const draft = JSON.parse(stored) as StoryCreationDraft;
    
    // Migrate old drafts (v1.0) to new format (v2.0)
    if (draft.version === '1.0') {
      // Convert string flavor answers to arrays for backward compatibility
      const migratedDraft: StoryCreationDraft = {
        ...draft,
        version: CURRENT_VERSION,
        flavorAnswers: {
          setting: draft.flavorAnswers.setting 
            ? (typeof draft.flavorAnswers.setting === 'string' 
                ? (draft.flavorAnswers.setting === 'custom' ? ['custom'] : [draft.flavorAnswers.setting])
                : Array.isArray(draft.flavorAnswers.setting) ? draft.flavorAnswers.setting : [])
            : undefined,
          theme: draft.flavorAnswers.theme 
            ? (typeof draft.flavorAnswers.theme === 'string' 
                ? (draft.flavorAnswers.theme === 'custom' ? ['custom'] : [draft.flavorAnswers.theme])
                : Array.isArray(draft.flavorAnswers.theme) ? draft.flavorAnswers.theme : [])
            : undefined,
          tone: draft.flavorAnswers.tone 
            ? (typeof draft.flavorAnswers.tone === 'string' 
                ? (draft.flavorAnswers.tone === 'custom' ? ['custom'] : [draft.flavorAnswers.tone])
                : Array.isArray(draft.flavorAnswers.tone) ? draft.flavorAnswers.tone : [])
            : undefined,
          conflict: draft.flavorAnswers.conflict 
            ? (typeof draft.flavorAnswers.conflict === 'string' 
                ? (draft.flavorAnswers.conflict === 'custom' ? ['custom'] : [draft.flavorAnswers.conflict])
                : Array.isArray(draft.flavorAnswers.conflict) ? draft.flavorAnswers.conflict : [])
            : undefined,
        },
      };
      // Save migrated draft
      saveDraft(
        migratedDraft.characterId,
        migratedDraft.step,
        migratedDraft.flavorAnswers,
        migratedDraft.flavorCustomInputs,
        migratedDraft.stageAnswers,
        migratedDraft.masterPrompt,
        migratedDraft.messages,
        migratedDraft.conversationHistory
      );
      return migratedDraft;
    }
    
    // Validate version
    if (draft.version !== CURRENT_VERSION) {
      console.warn('Draft version mismatch, clearing old draft');
      clearDraft(characterId);
      return null;
    }
    
    return draft;
  } catch (error) {
    console.error('Failed to load story creation draft:', error);
    return null;
  }
}

export function clearDraft(characterId: string): void {
  try {
    localStorage.removeItem(getStorageKey(characterId));
  } catch (error) {
    console.error('Failed to clear story creation draft:', error);
  }
}

export function hasDraft(characterId: string): boolean {
  try {
    return localStorage.getItem(getStorageKey(characterId)) !== null;
  } catch (error) {
    return false;
  }
}

