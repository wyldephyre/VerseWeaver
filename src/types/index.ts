// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================
// Character Types
// ============================================

export type PlayStyle = 'COMBAT' | 'STEALTH' | 'SOCIAL' | 'TRADE' | 'EXPLORATION' | 'MIXED';
export type TonePreference = 'GRITTY' | 'HEROIC' | 'NOIR' | 'POLITICAL' | 'ADVENTURE';
export type IntensityLevel = 'GENTLE' | 'MODERATE' | 'INTENSE';

export interface CharacterCreationData {
  name: string;
  rsiHandle?: string;
  origin: string;
  background: string;
  profession: string;
  playStyle: PlayStyle;
  currentShip?: string;
  currentLocation?: string;
  tonePreference: TonePreference;
  intensityLevel: IntensityLevel;
  contentBoundaries: string[];
}

export interface Character extends CharacterCreationData {
  id: string;
  userId: string;
  resources?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// NPC Types
// ============================================

export interface NPC {
  id: string;
  characterId: string;
  name: string;
  role: string;
  faction?: string;
  personality: string;
  relationship: 'ally' | 'enemy' | 'neutral' | 'contact';
  lastSeen?: string;
  notes?: string;
  isAlive: boolean;
}

// ============================================
// Story Types
// ============================================

export interface Story {
  id: string;
  characterId: string;
  title: string;
  summary: string;
  currentArc?: string;
  masterPrompt?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoryWithDetails extends Story {
  character: Character;
  sessions: GameSession[];
  plotThreads: PlotThread[];
  contracts: Contract[];
}

// ============================================
// Session Types
// ============================================

export interface GameSession {
  id: string;
  storyId: string;
  summary?: string;
  keyEvents: string[];
  startedAt: Date;
  endedAt?: Date;
  messages: Message[];
}

export interface Message {
  id: string;
  sessionId: string;
  role: 'PLAYER' | 'GM' | 'SYSTEM';
  content: string;
  audioUrl?: string;
  createdAt: Date;
}

// ============================================
// Plot Types
// ============================================

export type PlotStatus = 'ACTIVE' | 'DORMANT' | 'RESOLVED' | 'FAILED';
export type PlotUrgency = 'BACKGROUND' | 'SIMMERING' | 'URGENT' | 'CRITICAL';

export interface PlotThread {
  id: string;
  storyId: string;
  title: string;
  description: string;
  status: PlotStatus;
  urgency: PlotUrgency;
  notes?: string;
  relatedNPCs: NPC[];
}

// ============================================
// Contract Types
// ============================================

export type ContractStatus = 'OFFERED' | 'ACTIVE' | 'COMPLETED' | 'FAILED' | 'ABANDONED';

export interface Contract {
  id: string;
  storyId: string;
  giverId?: string;
  title: string;
  description: string;
  objectives: string[];
  rewards?: string;
  consequences?: string;
  status: ContractStatus;
  giver?: NPC;
}

// ============================================
// GM Types
// ============================================

export interface GMContext {
  character: Character;
  story: Story;
  recentMessages: Message[];
  activeThreads: PlotThread[];
  activeContracts: Contract[];
  npcs: NPC[];
  currentLocation?: StarCitizenLocation;
}

export interface GMResponse {
  narrative: string;
  suggestedActions?: string[];
  newNPCs?: Partial<NPC>[];
  newPlotThreads?: Partial<PlotThread>[];
  updatedContracts?: Partial<Contract>[];
  locationChange?: string;
}

// ============================================
// Star Citizen Data Types
// ============================================

export interface StarCitizenShip {
  id: string;
  name: string;
  manufacturer: string;
  focus: string;
  size: string;
  crew: {
    min: number;
    max: number;
  };
  url: string;
  image: string;
}

export interface StarCitizenLocation {
  code: string;
  name: string;
  type: string; // planet, moon, station, city
  system: string;
  affiliation: string;
  description?: string;
}

export interface StarCitizenFaction {
  id: string;
  code: string;
  name: string;
  color: string;
}

// ============================================
// Voice Types
// ============================================

export interface VoiceSettings {
  inputEnabled: boolean;
  outputEnabled: boolean;
  voiceId?: string; // For TTS voice selection
  language: string;
}

// ============================================
// Export Types
// ============================================

export type ExportFormat = 'social' | 'longform' | 'recap' | 'sheet';

export interface ExportOptions {
  format: ExportFormat;
  storyId: string;
  sessionIds?: string[]; // Specific sessions to include
  includeNPCs?: boolean;
  includeContracts?: boolean;
}
