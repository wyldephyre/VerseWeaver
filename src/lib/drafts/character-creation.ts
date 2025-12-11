// Character creation draft management using localStorage

export interface CharacterCreationDraft {
  step: 'welcome' | 'conversation' | 'summary' | 'creating';
  messages: Array<{
    id: string;
    role: 'AI' | 'PLAYER';
    content: string;
    createdAt: string;
  }>;
  characterData: Partial<{
    name: string;
    rsiHandle: string;
    origin: string;
    background: string;
    profession: string;
    playStyle: string;
    currentShip: string;
    currentLocation: string;
    tonePreference: string;
    intensityLevel: string;
    contentBoundaries: string[];
  }>;
  conversationHistory: string;
  questionCount: number;
  timestamp: number;
  version: string;
}

const STORAGE_KEY = 'verseweaver:character-creation-draft';
const CURRENT_VERSION = '1.0';

export function saveDraft(
  step: 'welcome' | 'conversation' | 'summary' | 'creating',
  messages: CharacterCreationDraft['messages'],
  characterData: any, // Use any to avoid type conflicts with CharacterCreationData
  conversationHistory: string,
  questionCount: number
): void {
  try {
    const draft: CharacterCreationDraft = {
      step,
      messages,
      characterData,
      conversationHistory,
      questionCount,
      timestamp: Date.now(),
      version: CURRENT_VERSION,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch (error) {
    console.error('Failed to save character creation draft:', error);
  }
}

export function loadDraft(): CharacterCreationDraft | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    
    const draft = JSON.parse(stored) as CharacterCreationDraft;
    
    // Validate version (for future migrations)
    if (draft.version !== CURRENT_VERSION) {
      console.warn('Draft version mismatch, clearing old draft');
      clearDraft();
      return null;
    }
    
    return draft;
  } catch (error) {
    console.error('Failed to load character creation draft:', error);
    return null;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear character creation draft:', error);
  }
}

export function hasDraft(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch (error) {
    return false;
  }
}

