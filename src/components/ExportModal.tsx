'use client';

import { useState } from 'react';
import { X, Download, Loader2, FileText, Twitter, BookOpen, List, User } from 'lucide-react';
import type { ExportFormat } from '@/types';

interface ExportModalProps {
  storyId: string;
  storyTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ExportModal({ storyId, storyTitle, isOpen, onClose }: ExportModalProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);

  if (!isOpen) return null;

  const handleExport = async (format: ExportFormat) => {
    setIsExporting(true);
    setExportingFormat(format);

    try {
      const response = await fetch(`/api/export/story/${storyId}?format=${format}`);
      
      if (!response.ok) {
        throw new Error('Export failed');
      }

      // Get filename from Content-Disposition header or generate one
      const contentDisposition = response.headers.get('Content-Disposition');
      const filename = contentDisposition
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '') || `${storyTitle}_${format}.txt`
        : `${storyTitle}_${format}.txt`;

      // Download the file
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      onClose();
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export story. Please try again.');
    } finally {
      setIsExporting(false);
      setExportingFormat(null);
    }
  };

  const formats: { format: ExportFormat; label: string; description: string; icon: React.ReactNode }[] = [
    {
      format: 'social',
      label: 'Social Media',
      description: 'Twitter/X thread format (5-10 posts)',
      icon: <Twitter className="w-5 h-5" />,
    },
    {
      format: 'longform',
      label: 'Longform Narrative',
      description: 'Prose fiction format with chapters',
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      format: 'recap',
      label: 'Recap Summary',
      description: '"Previously on..." style summary',
      icon: <List className="w-5 h-5" />,
    },
    {
      format: 'sheet',
      label: 'Character Sheet',
      description: 'Character and story information',
      icon: <User className="w-5 h-5" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-card rounded-lg border border-border p-6 max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Export Story</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-secondary transition-colors"
            disabled={isExporting}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-muted-foreground mb-4">
          Choose a format to export your story: <span className="font-semibold">{storyTitle}</span>
        </p>

        <div className="space-y-2">
          {formats.map(({ format, label, description, icon }) => (
            <button
              key={format}
              onClick={() => handleExport(format)}
              disabled={isExporting}
              className="w-full flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-left"
            >
              <div className="text-verse-glow mt-0.5">{icon}</div>
              <div className="flex-1">
                <div className="font-semibold">{label}</div>
                <div className="text-xs text-muted-foreground">{description}</div>
              </div>
              {isExporting && exportingFormat === format && (
                <Loader2 className="w-4 h-4 animate-spin text-verse-glow" />
              )}
              {!isExporting && (
                <Download className="w-4 h-4 text-muted-foreground" />
              )}
            </button>
          ))}
        </div>

        {isExporting && (
          <div className="mt-4 text-sm text-muted-foreground text-center">
            Generating export...
          </div>
        )}
      </div>
    </div>
  );
}

