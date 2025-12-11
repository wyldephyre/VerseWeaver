'use client';

import { useState, useEffect } from 'react';
import { Edit2, Trash2, Save, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

export interface Correction {
  memoryId: string;
  incorrect: string;
  correct: string;
  category: 'lore' | 'location' | 'ship' | 'faction' | 'npc' | 'event' | 'other';
  context?: string;
  createdAt?: string;
}

interface CorrectionSidebarProps {
  storyId: string;
  characterId: string;
}

const CATEGORIES: Array<{ value: Correction['category']; label: string }> = [
  { value: 'lore', label: 'Lore' },
  { value: 'location', label: 'Location' },
  { value: 'ship', label: 'Ship' },
  { value: 'faction', label: 'Faction' },
  { value: 'npc', label: 'NPC' },
  { value: 'event', label: 'Event' },
  { value: 'other', label: 'Other' },
];

export function CorrectionSidebar({ storyId, characterId }: CorrectionSidebarProps) {
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    incorrect: '',
    correct: '',
    category: 'lore' as Correction['category'],
    context: '',
  });

  // Load corrections on mount
  useEffect(() => {
    loadCorrections();
  }, [storyId, characterId]);

  const loadCorrections = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch(`/api/mem0/correction?storyId=${storyId}&characterId=${characterId}`);
      const data = await response.json();

      if (data.success) {
        setCorrections(data.data.corrections || []);
      } else {
        setError(data.error || 'Failed to load corrections');
      }
    } catch (err) {
      console.error('Failed to load corrections:', err);
      setError('Failed to load corrections');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.incorrect.trim() || !formData.correct.trim()) {
      setError('Please fill in both "What was incorrect" and "Correct information" fields');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      setSuccess(null);

      if (editingId) {
        // Update existing correction
        const response = await fetch('/api/mem0/correction', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyId,
            characterId,
            memoryId: editingId,
            ...formData,
          }),
        });

        const data = await response.json();
        if (data.success) {
          setSuccess('Correction updated successfully');
          setFormData({ incorrect: '', correct: '', category: 'lore', context: '' });
          setEditingId(null);
          await loadCorrections();
        } else {
          setError(data.error || 'Failed to update correction');
        }
      } else {
        // Create new correction
        const response = await fetch('/api/mem0/correction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyId,
            characterId,
            ...formData,
          }),
        });

        const data = await response.json();
        if (data.success) {
          setSuccess('Correction saved successfully');
          setFormData({ incorrect: '', correct: '', category: 'lore', context: '' });
          await loadCorrections();
        } else {
          setError(data.error || 'Failed to save correction');
        }
      }
    } catch (err) {
      console.error('Failed to save correction:', err);
      setError('Failed to save correction');
    } finally {
      setIsSaving(false);
      // Clear success/error messages after 3 seconds
      setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 3000);
    }
  };

  const handleEdit = (correction: Correction) => {
    setFormData({
      incorrect: correction.incorrect,
      correct: correction.correct,
      category: correction.category,
      context: correction.context || '',
    });
    setEditingId(correction.memoryId);
    // Scroll to form
    document.getElementById('correction-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCancelEdit = () => {
    setFormData({ incorrect: '', correct: '', category: 'lore', context: '' });
    setEditingId(null);
  };

  const handleDelete = async (memoryId: string) => {
    if (!confirm('Are you sure you want to delete this correction?')) {
      return;
    }

    try {
      const response = await fetch(`/api/mem0/correction?memoryId=${memoryId}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        setSuccess('Correction deleted successfully');
        await loadCorrections();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(data.error || 'Failed to delete correction');
        setTimeout(() => setError(null), 3000);
      }
    } catch (err) {
      console.error('Failed to delete correction:', err);
      setError('Failed to delete correction');
      setTimeout(() => setError(null), 3000);
    }
  };

  return (
    <div className="w-[400px] border-l border-border bg-card/50 flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-bold text-verse-glow">Lore Corrections</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Correct AI mistakes and build your personal knowledge base
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Success/Error Messages */}
        {success && (
          <div className="p-3 rounded-lg bg-green-500/20 border border-green-500/50 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-green-400">{success}</p>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-destructive/20 border border-destructive/50 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-sm text-destructive-foreground">{error}</p>
          </div>
        )}

        {/* Correction Form */}
        <form id="correction-form" onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm font-semibold mb-1 block">
              What Was Incorrect <span className="text-destructive">*</span>
            </label>
            <textarea
              value={formData.incorrect}
              onChange={(e) => setFormData(prev => ({ ...prev, incorrect: e.target.value }))}
              placeholder="The AI said something wrong..."
              className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 text-sm resize-none"
              rows={2}
              required
            />
          </div>

          <div>
            <label className="text-sm font-semibold mb-1 block">
              Correct Information <span className="text-destructive">*</span>
            </label>
            <textarea
              value={formData.correct}
              onChange={(e) => setFormData(prev => ({ ...prev, correct: e.target.value }))}
              placeholder="The correct information is..."
              className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 text-sm resize-none"
              rows={2}
              required
            />
          </div>

          <div>
            <label className="text-sm font-semibold mb-1 block">
              Category <span className="text-destructive">*</span>
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value as Correction['category'] }))}
              className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 text-sm"
              required
            >
              {CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-semibold mb-1 block">
              Context (Optional)
            </label>
            <textarea
              value={formData.context}
              onChange={(e) => setFormData(prev => ({ ...prev, context: e.target.value }))}
              placeholder="Where/when this happened in the story..."
              className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 text-sm resize-none"
              rows={2}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSaving || !formData.incorrect.trim() || !formData.correct.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors text-sm"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : editingId ? (
                <>
                  <Save className="w-4 h-4" />
                  Update
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Correction
                </>
              )}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSaving}
                className="px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>

        {/* Corrections List */}
        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-semibold mb-3">Saved Corrections ({corrections.length})</h3>
          
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-verse-glow" />
            </div>
          ) : corrections.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No corrections yet. Add one above to start building your knowledge base.
            </p>
          ) : (
            <div className="space-y-3">
              {corrections.map((correction) => (
                <div
                  key={correction.memoryId}
                  className="p-3 rounded-lg bg-secondary border border-border"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-verse-glow/20 text-verse-glow font-semibold">
                      {CATEGORIES.find(c => c.value === correction.category)?.label || correction.category}
                    </span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleEdit(correction)}
                        className="p-1 rounded hover:bg-secondary/80 transition-colors"
                        title="Edit correction"
                        aria-label="Edit correction"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => handleDelete(correction.memoryId)}
                        className="p-1 rounded hover:bg-destructive/20 transition-colors"
                        title="Delete correction"
                        aria-label="Delete correction"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div>
                      <span className="text-muted-foreground text-xs">Incorrect:</span>
                      <p className="text-destructive/80 line-through">{correction.incorrect}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs">Correct:</span>
                      <p className="text-verse-glow">{correction.correct}</p>
                    </div>
                    {correction.context && (
                      <div>
                        <span className="text-muted-foreground text-xs">Context:</span>
                        <p className="text-muted-foreground italic">{correction.context}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}







