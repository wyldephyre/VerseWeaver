'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Loader2, Plus, Play, BookOpen, FileText, AlertCircle, Save, X, Edit2 } from 'lucide-react';
import type { ApiResponse } from '@/types';
import { CHARACTER_ARCHETYPES } from '@/lib/character-archetypes';

interface Story {
  id: string;
  title: string;
  summary: string;
  currentArc?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  sessionCount: number;
  lastPlayedAt: string;
  activePlotThreadsCount: number;
  activeContractsCount: number;
}

interface Character {
  id: string;
  name: string;
  profession: string;
  currentShip?: string;
  currentLocation?: string;
  createdAt: string;
  storyCount: number;
  stories?: Story[];
}

export default function DashboardPage() {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editProfession, setEditProfession] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch characters with story details
      const charactersResponse = await fetch('/api/characters?includeStories=true');
      const charactersData: ApiResponse<Character[]> = await charactersResponse.json();

      if (!charactersData.success) {
        throw new Error(charactersData.error || 'Failed to load characters');
      }

      setCharacters(charactersData.data || []);
    } catch (err) {
      console.error('Dashboard load error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return formatDate(dateString);
  };

  const handleSaveCharacter = async (characterId: string) => {
    if (!editName.trim() || !editProfession.trim()) {
      alert('Character name and archetype are required');
      return;
    }

    try {
      const response = await fetch(`/api/characters/${characterId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          profession: editProfession.trim(),
        }),
      });

      const data: ApiResponse<Character> = await response.json();
      
      if (data.success && data.data) {
        // Update local state
        setCharacters(prev => prev.map(c => 
          c.id === characterId 
            ? { ...c, name: data.data!.name, profession: data.data!.profession }
            : c
        ));
        setEditingCharacterId(null);
        setEditName('');
        setEditProfession('');
      } else {
        throw new Error(data.error || 'Failed to update character');
      }
    } catch (err) {
      console.error('Failed to update character:', err);
      alert('Failed to update character. Please try again.');
    }
  };

  const handleStartEdit = (character: Character) => {
    setEditingCharacterId(character.id);
    setEditName(character.name);
    setEditProfession(character.profession);
  };

  const handleCancelEdit = () => {
    setEditingCharacterId(null);
    setEditName('');
    setEditProfession('');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-verse-glow mx-auto" />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4 max-w-md">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold">Error Loading Dashboard</h2>
          <p className="text-muted-foreground">{error}</p>
          <button
            onClick={loadDashboardData}
            className="px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-verse-void">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/50">
        <h1 className="text-xl font-bold">
          <span className="text-verse-glow">VERSE</span>WEAVER
        </h1>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Page Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-2">Your Characters</h2>
              <p className="text-muted-foreground">
                Manage your Star Citizen adventures and continue your stories
              </p>
            </div>
            <Link
              href="/create"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors"
            >
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">Create Character</span>
              <span className="sm:hidden">New</span>
            </Link>
          </div>

          {/* Empty State */}
          {characters.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 px-4">
              <div className="text-center space-y-4 max-w-md">
                <div className="text-6xl mb-4">🌌</div>
                <h3 className="text-2xl font-bold">No Characters Yet</h3>
                <p className="text-muted-foreground">
                  Create your first character to start your Star Citizen storytelling adventure.
                </p>
                <Link
                  href="/create"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
                >
                  <Plus className="w-5 h-5" />
                  Create Your First Character
                </Link>
              </div>
            </div>
          )}

          {/* Characters Grid */}
          {characters.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {characters.map((character) => (
                <div
                  key={character.id}
                  className="bg-card rounded-lg border border-border p-6 space-y-4 hover:border-verse-glow/50 transition-colors"
                >
                  {/* Character Header */}
                  <div>
                    {editingCharacterId === character.id ? (
                      <div className="space-y-3">
                        {/* Character Name Input */}
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground mb-1">
                            Character Name
                          </label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-foreground font-bold text-lg focus:outline-none focus:ring-2 focus:ring-verse-glow"
                            placeholder="Character Name"
                            autoFocus
                          />
                        </div>
                        
                        {/* Archetype Select */}
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground mb-1">
                            Archetype
                          </label>
                          <select
                            value={editProfession}
                            onChange={(e) => setEditProfession(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-verse-glow"
                          >
                            <option value="">Select Archetype...</option>
                            {CHARACTER_ARCHETYPES.map((archetype) => (
                              <option key={archetype.id} value={archetype.name}>
                                {archetype.name} - {archetype.description}
                              </option>
                            ))}
                          </select>
                        </div>
                        
                        {/* Save/Cancel Buttons */}
                        <div className="flex gap-2 pt-2">
                          <button
                            onClick={() => handleSaveCharacter(character.id)}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors text-sm"
                          >
                            <Save className="w-4 h-4" />
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm"
                          >
                            <X className="w-4 h-4" />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <h3 className="text-xl font-bold mb-1">{character.name}</h3>
                            <p className="text-sm text-muted-foreground">{character.profession}</p>
                          </div>
                          <button
                            onClick={() => handleStartEdit(character)}
                            className="p-2 rounded-lg hover:bg-secondary transition-colors flex-shrink-0"
                            title="Edit Character"
                          >
                            <Edit2 className="w-4 h-4 text-muted-foreground" />
                          </button>
                        </div>
                        {(character.currentShip || character.currentLocation) && (
                          <div className="mt-2 text-xs text-muted-foreground space-y-1">
                            {character.currentShip && (
                              <div>🚢 {character.currentShip}</div>
                            )}
                            {character.currentLocation && (
                              <div>📍 {character.currentLocation}</div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Stories Section */}
                  {character.stories && character.stories.length > 0 ? (
                    <div className="space-y-3">
                      <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                        Stories ({character.stories.length})
                      </div>
                      {character.stories.map((story) => (
                        <div
                          key={story.id}
                          className="bg-secondary/50 rounded-lg p-4 space-y-3 border border-border/50"
                        >
                          <div>
                            <h4 className="font-semibold mb-1">{story.title}</h4>
                            {story.summary && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {story.summary}
                              </p>
                            )}
                          </div>

                          {/* Story Stats */}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <BookOpen className="w-3 h-3" />
                              <span>{story.sessionCount} session{story.sessionCount !== 1 ? 's' : ''}</span>
                            </div>
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <FileText className="w-3 h-3" />
                              <span>{story.activePlotThreadsCount} threads</span>
                            </div>
                          </div>

                          {story.activeContractsCount > 0 && (
                            <div className="text-xs text-verse-glow">
                              ⚡ {story.activeContractsCount} active contract{story.activeContractsCount !== 1 ? 's' : ''}
                            </div>
                          )}

                          <div className="text-xs text-muted-foreground">
                            Last played: {formatRelativeTime(story.lastPlayedAt)}
                          </div>

                          {/* Continue Story Button */}
                          <Link
                            href={`/play/${story.id}`}
                            className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-lg bg-verse-glow/20 hover:bg-verse-glow/30 text-verse-glow font-semibold transition-colors text-sm"
                          >
                            <Play className="w-4 h-4" />
                            Continue Story
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-4 text-sm text-muted-foreground">
                      No stories yet. Start your first adventure!
                    </div>
                  )}

                  {/* Character Actions */}
                  <div className="pt-4 border-t border-border">
                    <div className="flex gap-2">
                      <Link
                        href={`/play/new?characterId=${character.id}`}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm font-semibold"
                      >
                        <Plus className="w-4 h-4" />
                        New Story
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

