'use client';

import { X, RotateCcw } from 'lucide-react';

interface ResumeBannerProps {
  onResume: () => void;
  onStartFresh: () => void;
  type: 'character' | 'story';
}

export function ResumeBanner({ onResume, onStartFresh, type }: ResumeBannerProps) {
  return (
    <div className="bg-verse-glow/20 border border-verse-glow/50 rounded-lg p-4 mb-4 flex items-start gap-3">
      <div className="flex-1">
        <h4 className="font-semibold text-verse-glow mb-1">
          {type === 'character' ? 'Resume Character Creation?' : 'Resume Story Creation?'}
        </h4>
        <p className="text-sm text-muted-foreground">
          You have a saved draft. Would you like to continue where you left off?
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onResume}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          Resume
        </button>
        <button
          onClick={onStartFresh}
          className="px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm"
        >
          Start Fresh
        </button>
      </div>
    </div>
  );
}

