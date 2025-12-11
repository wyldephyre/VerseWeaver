'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2 } from 'lucide-react';

interface SaveExitButtonProps {
  onSave: () => Promise<void> | void;
  onExitWithoutSaving?: () => void;
  disabled?: boolean;
  className?: string;
}

export function SaveExitButton({ 
  onSave, 
  onExitWithoutSaving, 
  disabled = false,
  className = '' 
}: SaveExitButtonProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleClick = () => {
    setShowConfirm(true);
  };

  const handleSaveAndExit = async () => {
    setIsSaving(true);
    try {
      await onSave();
      router.push('/dashboard');
    } catch (error) {
      console.error('Failed to save:', error);
      alert('Failed to save. Please try again.');
      setIsSaving(false);
    }
  };

  const handleExitWithoutSaving = () => {
    if (onExitWithoutSaving) {
      onExitWithoutSaving();
    }
    router.push('/dashboard');
  };

  const handleCancel = () => {
    setShowConfirm(false);
  };

  if (showConfirm) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={handleSaveAndExit}
          disabled={isSaving}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <LogOut className="w-4 h-4" />
              Save & Exit
            </>
          )}
        </button>
        {onExitWithoutSaving && (
          <button
            onClick={handleExitWithoutSaving}
            disabled={isSaving}
            className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm disabled:opacity-50"
          >
            Exit Without Saving
          </button>
        )}
        <button
          onClick={handleCancel}
          disabled={isSaving}
          className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={disabled || isSaving}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      title="Save progress and exit"
    >
      <LogOut className="w-4 h-4" />
      <span className="hidden sm:inline">Save & Exit</span>
    </button>
  );
}

