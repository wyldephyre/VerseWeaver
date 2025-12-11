'use client';

import { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useVoiceInput } from '@/hooks/useVoice';
import { Mic, MicOff, Send, Loader2, AlertCircle, ArrowLeft, Rocket, CheckCircle2 } from 'lucide-react';
import type { ApiResponse } from '@/types';
import { SaveExitButton } from '@/components/SaveExitButton';
import { ResumeBanner } from '@/components/ResumeBanner';
import { saveDraft, loadDraft, clearDraft, hasDraft } from '@/lib/drafts/story-creation';

interface Character {
  id: string;
  name: string;
  profession: string;
  currentShip?: string;
  currentLocation?: string;
}

interface ConversationMessage {
  id: string;
  role: 'AI' | 'PLAYER';
  content: string;
  createdAt: Date;
}

type CreationStep = 'flavor-questions' | 'stage-questions' | 'text-input' | 'collaborative-origin' | 'summary' | 'creating' | 'complete';

function NewStoryPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const characterId = searchParams.get('characterId');

  const [character, setCharacter] = useState<Character | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [step, setStep] = useState<CreationStep>('flavor-questions');
  const [masterPrompt, setMasterPrompt] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [storySummary, setStorySummary] = useState<string>('');
  const [showProceedChoice, setShowProceedChoice] = useState(false);
  const [flavorAnswers, setFlavorAnswers] = useState<{
    setting?: string[];
    theme?: string[];
    tone?: string[];
    conflict?: string[];
  }>({});
  const [flavorCustomInputs, setFlavorCustomInputs] = useState<{
    setting?: string;
    theme?: string;
    tone?: string;
    conflict?: string;
  }>({});
  const [stageAnswers, setStageAnswers] = useState<{
    incitingIncident?: string;
    antagonist?: string;
    stakes?: string;
    goal?: string;
    hook?: string;
  }>({});
  const [storyData, setStoryData] = useState<{
    title?: string;
    masterPrompt?: string;
    originStory?: string;
    backstory?: string;
    initialSetting?: string;
    themes?: string;
    summary?: string;
  }>({});
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const masterPromptRef = useRef<HTMLTextAreaElement>(null);
  const conversationHistoryRef = useRef<string>('');

  // Voice input hook
  const {
    isListening,
    isSupported: voiceSupported,
    transcript,
    startListening,
    stopListening,
  } = useVoiceInput({
    onResult: (text) => {
      if (step === 'text-input') {
        setMasterPrompt(prev => prev + (prev ? ' ' : '') + text);
      } else if (step === 'collaborative-origin' || step === 'stage-questions') {
        setInputText(prev => prev + (prev ? ' ' : '') + text);
      }
    },
    onError: (error) => {
      console.error('Voice error:', error);
    },
  });

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Update input with voice transcript
  useEffect(() => {
    if (transcript) {
      if (step === 'text-input') {
        setMasterPrompt(transcript);
      } else if (step === 'collaborative-origin' || step === 'stage-questions') {
        setInputText(transcript);
      }
    }
  }, [transcript, step]);

  // Load character on mount
  useEffect(() => {
    if (!characterId) {
      setError('Character ID is required. Please select a character from your dashboard.');
      setIsLoading(false);
      setIsInitializing(false);
      // Redirect to dashboard after a brief delay to show the message
      setTimeout(() => {
        router.push('/dashboard');
      }, 2000);
      return;
    }

    loadCharacter();
  }, [characterId, router]);

  // Check for draft on mount
  useEffect(() => {
    if (characterId && hasDraft(characterId) && step === 'flavor-questions' && !isInitializing) {
      // Draft will be handled by user clicking resume
    }
  }, [characterId, step, isInitializing]);

  // Auto-save every 30 seconds
  useEffect(() => {
    if (!characterId || (step !== 'collaborative-origin' && step !== 'summary' && step !== 'text-input')) return;
    
    const interval = setInterval(() => {
      if (characterId) {
        saveDraft(
          characterId,
          step,
          flavorAnswers,
          flavorCustomInputs,
          stageAnswers,
          masterPrompt,
          messages.map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt.toISOString(),
          })),
          conversationHistoryRef.current
        );
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [characterId, step, flavorAnswers, flavorCustomInputs, stageAnswers, masterPrompt, messages]);

  // Save on blur (user leaves page/tab)
  useEffect(() => {
    if (!characterId) return;
    
    const handleBeforeUnload = () => {
      if (step === 'collaborative-origin' || step === 'summary' || step === 'text-input') {
        saveDraft(
          characterId,
          step,
          flavorAnswers,
          flavorCustomInputs,
          stageAnswers,
          masterPrompt,
          messages.map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt.toISOString(),
          })),
          conversationHistoryRef.current
        );
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [characterId, step, flavorAnswers, flavorCustomInputs, stageAnswers, masterPrompt, messages]);

  const loadCharacter = async () => {
    if (!characterId) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/characters/${characterId}`);
      const data: ApiResponse<Character> = await response.json();

      if (!data.success || !response.ok) {
        if (response.status === 401) {
          router.push('/');
          return;
        }
        if (response.status === 404) {
          setError('Character not found');
        } else {
          throw new Error(data.error || 'Failed to load character');
        }
        return;
      }

      setCharacter(data.data!);
    } catch (err) {
      console.error('Failed to load character:', err);
      setError(err instanceof Error ? err.message : 'Failed to load character');
    } finally {
      setIsLoading(false);
      setIsInitializing(false);
    }
  };

  const handleFlavorAnswer = (category: 'setting' | 'theme' | 'tone' | 'conflict', value: string) => {
    if (value === 'custom') {
      // Custom is a special case - if already has custom, toggle it off, otherwise set to custom only
      setFlavorAnswers(prev => {
        const current = prev[category] || [];
        const hasCustom = Array.isArray(current) && current.includes('custom');
        if (hasCustom) {
          // Remove custom - also clear custom input
          setFlavorCustomInputs(prevInputs => {
            const newInputs = { ...prevInputs };
            delete newInputs[category];
            return newInputs;
          });
          return { ...prev, [category]: current.filter(v => v !== 'custom') };
        } else {
          // Add custom (replaces all if already at max, otherwise adds)
          if (current.length >= 2) {
            return { ...prev, [category]: ['custom'] };
          }
          return { ...prev, [category]: [...current, 'custom'] };
        }
      });
    } else {
      setFlavorAnswers(prev => {
        const current = prev[category] || [];
        const isSelected = Array.isArray(current) && current.includes(value);
        
        if (isSelected) {
          // Deselect
          const newArray = current.filter(v => v !== value);
          // If custom is no longer in the array, clear custom input
          if (!newArray.includes('custom')) {
            setFlavorCustomInputs(prevInputs => {
              const newInputs = { ...prevInputs };
              delete newInputs[category];
              return newInputs;
            });
          }
          return { ...prev, [category]: newArray };
        } else {
          // Select (max 2)
          if (current.length >= 2) return prev; // Don't allow more than 2
          const newArray = [...current, value];
          // If custom is not in the new array, clear custom input
          if (!newArray.includes('custom')) {
            setFlavorCustomInputs(prevInputs => {
              const newInputs = { ...prevInputs };
              delete newInputs[category];
              return newInputs;
            });
          }
          return { ...prev, [category]: newArray };
        }
      });
    }
  };

  const handleFlavorCustomInput = (category: 'setting' | 'theme' | 'tone' | 'conflict', value: string) => {
    setFlavorCustomInputs(prev => ({ ...prev, [category]: value }));
    // Note: We don't update flavorAnswers here - "custom" is already in the array
    // The actual custom value is stored separately in flavorCustomInputs
  };

  const handleFlavorContinue = () => {
    // No longer require all categories - allow skipping
    // Only validate custom inputs if custom is selected
    const categories = ['setting', 'theme', 'tone', 'conflict'] as const;
    
    for (const category of categories) {
      const answers = flavorAnswers[category];
      if (Array.isArray(answers) && answers.includes('custom')) {
        const customInput = flavorCustomInputs[category];
        if (!customInput?.trim()) {
          alert(`Please enter your custom ${category}.`);
          return;
        }
      }
    }
    
    setStep('stage-questions');
  };

  const handleStageAnswer = (question: 'incitingIncident' | 'antagonist' | 'stakes' | 'goal' | 'hook', value: string) => {
    setStageAnswers(prev => ({ ...prev, [question]: value }));
  };

  const handleStageContinue = () => {
    setStep('text-input');
  };

  const handleTextInputSubmit = () => {
    if (!masterPrompt.trim()) {
      alert('Please enter your story vision.');
      return;
    }
    setStep('collaborative-origin');
    // Initialize collaborative origin conversation
    initializeCollaborativeOrigin();
  };

  const initializeCollaborativeOrigin = async () => {
    setIsSending(true);
    try {
      // Build context from flavor and stage answers
      const context = buildStoryContext();
      
      const response = await fetch('/api/stories/create-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          masterPrompt: masterPrompt.trim(),
          conversationHistory: '',
          characterId: characterId || undefined,
          characterData: character ? {
            name: character.name,
            origin: character.origin,
            profession: character.profession,
            playStyle: character.playStyle,
            tonePreference: character.tonePreference,
            intensityLevel: character.intensityLevel,
            background: character.background,
            currentShip: character.currentShip,
            currentLocation: character.currentLocation,
          } : undefined,
          flavorAnswers: processFlavorAnswersForAPI(),
          stageAnswers,
        }),
      });

      const data = await response.json();
      if (data.success) {
        const aiMessage: ConversationMessage = {
          id: 'origin-1',
          role: 'AI',
          content: data.data.response,
          createdAt: new Date(),
        };

        setMessages([aiMessage]);
        conversationHistoryRef.current = `AI: ${data.data.response}\n\n`;
      } else {
        throw new Error(data.error || 'Failed to start origin conversation');
      }
    } catch (err) {
      console.error('Failed to start origin conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to start origin conversation');
    } finally {
      setIsSending(false);
    }
  };

  const formatFlavorAnswer = (category: 'setting' | 'theme' | 'tone' | 'conflict'): string => {
    const answers = flavorAnswers[category];
    if (!answers || (Array.isArray(answers) && answers.length === 0)) {
      return 'Not selected';
    }
    if (Array.isArray(answers)) {
      const formatted = answers
        .map(a => {
          if (a === 'custom') {
            const customValue = flavorCustomInputs[category];
            return customValue?.trim() || 'Custom';
          }
          return a;
        })
        .filter(Boolean)
        .join(', ');
      return formatted || 'Not selected';
    }
    // Fallback for old format (shouldn't happen but just in case)
    return answers === 'custom' ? (flavorCustomInputs[category] || 'Custom') : answers;
  };

  // Process flavorAnswers for API - replace "custom" with actual custom values
  const processFlavorAnswersForAPI = () => {
    const processed: typeof flavorAnswers = {};
    const categories: Array<'setting' | 'theme' | 'tone' | 'conflict'> = ['setting', 'theme', 'tone', 'conflict'];
    
    for (const category of categories) {
      const answers = flavorAnswers[category];
      if (answers && Array.isArray(answers) && answers.length > 0) {
        processed[category] = answers.map(a => {
          if (a === 'custom') {
            const customValue = flavorCustomInputs[category];
            return customValue?.trim() || 'custom';
          }
          return a;
        });
      }
    }
    
    return processed;
  };

  const buildStoryContext = (): string => {
    const parts: string[] = [];
    const setting = formatFlavorAnswer('setting');
    const theme = formatFlavorAnswer('theme');
    const tone = formatFlavorAnswer('tone');
    const conflict = formatFlavorAnswer('conflict');
    
    if (setting !== 'Not selected') parts.push(`Setting: ${setting}`);
    if (theme !== 'Not selected') parts.push(`Theme: ${theme}`);
    if (tone !== 'Not selected') parts.push(`Tone: ${tone}`);
    if (conflict !== 'Not selected') parts.push(`Conflict Type: ${conflict}`);
    
    if (stageAnswers.incitingIncident) parts.push(`Inciting Incident: ${stageAnswers.incitingIncident}`);
    if (stageAnswers.antagonist) parts.push(`Antagonist: ${stageAnswers.antagonist}`);
    if (stageAnswers.stakes) parts.push(`Stakes: ${stageAnswers.stakes}`);
    if (stageAnswers.goal) parts.push(`Goal: ${stageAnswers.goal}`);
    if (stageAnswers.hook) parts.push(`Hook: ${stageAnswers.hook}`);
    return parts.join('\n');
  };

  // handleMasterPromptSubmit is no longer used - replaced by handleTextInputSubmit and initializeCollaborativeOrigin

  const sendMessage = async () => {
    if (!inputText.trim() || isSending || step !== 'collaborative-origin') return;

    const playerMessage: ConversationMessage = {
      id: Date.now().toString(),
      role: 'PLAYER',
      content: inputText.trim(),
      createdAt: new Date(),
    };

    setMessages(prev => [...prev, playerMessage]);
    const userInput = inputText.trim();
    setInputText('');
    setIsSending(true);

    // Update conversation history
    conversationHistoryRef.current += `PLAYER: ${userInput}\n\n`;

    try {
      // Check if we should move to summary
      const checkResponse = await fetch('/api/stories/create-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'check_summary',
          conversationHistory: conversationHistoryRef.current,
          characterId: characterId || undefined,
        }),
      });

      const checkData = await checkResponse.json();

      if (checkData.success && checkData.data.response.trim().toUpperCase().includes('YES')) {
        // AI thinks we have enough - get AI's response asking about proceeding
        const continueResponse = await fetch('/api/stories/create-conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'continue',
            conversationHistory: conversationHistoryRef.current,
            userMessage: userInput,
            characterId: characterId || undefined,
            characterData: character ? {
              name: character.name,
              origin: character.origin,
              profession: character.profession,
              playStyle: character.playStyle,
              tonePreference: character.tonePreference,
              intensityLevel: character.intensityLevel,
              background: character.background,
              currentShip: character.currentShip,
              currentLocation: character.currentLocation,
            } : undefined,
            flavorAnswers: processFlavorAnswersForAPI(),
            stageAnswers,
          }),
        });

        const continueData = await continueResponse.json();

        if (continueData.success) {
          const aiMessage: ConversationMessage = {
            id: Date.now().toString() + '-ai',
            role: 'AI',
            content: continueData.data.response,
            createdAt: new Date(),
          };

          setMessages(prev => [...prev, aiMessage]);
          conversationHistoryRef.current += `AI: ${continueData.data.response}\n\n`;
          
          // Show choice buttons
          setShowProceedChoice(true);
        } else {
          throw new Error(continueData.error || 'Failed to continue conversation');
        }
      } else {
        // Continue conversation
        const continueResponse = await fetch('/api/stories/create-conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'continue',
            conversationHistory: conversationHistoryRef.current,
            userMessage: userInput,
            characterId: characterId || undefined,
            characterData: character ? {
              name: character.name,
              origin: character.origin,
              profession: character.profession,
              playStyle: character.playStyle,
              tonePreference: character.tonePreference,
              intensityLevel: character.intensityLevel,
              background: character.background,
              currentShip: character.currentShip,
              currentLocation: character.currentLocation,
            } : undefined,
            flavorAnswers: processFlavorAnswersForAPI(),
            stageAnswers,
          }),
        });

        const continueData = await continueResponse.json();

        if (continueData.success) {
          const aiMessage: ConversationMessage = {
            id: Date.now().toString() + '-ai',
            role: 'AI',
            content: continueData.data.response,
            createdAt: new Date(),
          };

          setMessages(prev => [...prev, aiMessage]);
          conversationHistoryRef.current += `AI: ${continueData.data.response}\n\n`;
        } else {
          throw new Error(continueData.error || 'Failed to continue conversation');
        }
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString() + '-error',
          role: 'AI',
          content: 'I encountered an issue. Could you repeat that?',
          createdAt: new Date(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const parseStoryData = (summaryText: string) => {
    const data: typeof storyData = {};

    // Extract title
    const titleMatch = summaryText.match(/Title:\s*(.+)/i);
    if (titleMatch) data.title = titleMatch[1].trim();

    // Extract master prompt
    const masterPromptMatch = summaryText.match(/Master Prompt:\s*([\s\S]+?)(?=\n|Origin Story:|$)/i);
    if (masterPromptMatch) data.masterPrompt = masterPromptMatch[1].trim();

    // Extract origin story
    const originMatch = summaryText.match(/Origin Story:\s*([\s\S]+?)(?=\n|Backstory:|$)/i);
    if (originMatch) data.originStory = originMatch[1].trim();

    // Extract backstory
    const backstoryMatch = summaryText.match(/Backstory:\s*([\s\S]+?)(?=\n|Initial Setting:|$)/i);
    if (backstoryMatch) data.backstory = backstoryMatch[1].trim();

    // Extract initial setting
    const settingMatch = summaryText.match(/Initial Setting:\s*([\s\S]+?)(?=\n|Themes:|$)/i);
    if (settingMatch) data.initialSetting = settingMatch[1].trim();

    // Extract themes
    const themesMatch = summaryText.match(/Themes:\s*([\s\S]+?)(?=\n|---END SUMMARY---|$)/i);
    if (themesMatch) data.themes = themesMatch[1].trim();

    // Build summary from extracted data
    const summaryParts: string[] = [];
    if (data.originStory) summaryParts.push(`Origin: ${data.originStory}`);
    if (data.backstory) summaryParts.push(`Backstory: ${data.backstory}`);
    if (data.initialSetting) summaryParts.push(`Setting: ${data.initialSetting}`);
    if (data.themes) summaryParts.push(`Themes: ${data.themes}`);
    
    data.summary = summaryParts.join('\n\n');

    setStoryData(data);
  };

  const handleProceedToSummary = async () => {
    setIsSending(true);
    setShowProceedChoice(false);
    
    try {
      // Build full context for summary generation
      const fullContext = `STORY CONTEXT:\n${buildStoryContext()}\n\nSTORY VISION:\n${masterPrompt}\n\nORIGIN CONVERSATION:\n${conversationHistoryRef.current}`;
      
      const summaryResponse = await fetch('/api/stories/create-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_summary',
          conversationHistory: fullContext,
          characterId: characterId || undefined,
        }),
      });

      const summaryData = await summaryResponse.json();

      if (summaryData.success) {
        setStorySummary(summaryData.data.response);
        parseStoryData(summaryData.data.response);
        
        setMessages(prev => [
          ...prev,
          {
            id: Date.now().toString() + '-final',
            role: 'AI',
            content: 'Perfect! I\'ve generated your story summary. Review it below and let me know if you\'d like to make any changes, or confirm to create your story.',
            createdAt: new Date(),
          },
        ]);

        setStep('summary');
      } else {
        throw new Error(summaryData.error || 'Failed to generate summary');
      }
    } catch (err) {
      console.error('Failed to generate summary:', err);
      alert('Failed to generate summary. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleAskMoreQuestions = () => {
    setShowProceedChoice(false);
    // Conversation continues normally - user can keep chatting
  };

  const handleConfirm = async () => {
    if (!characterId || !storyData.title) {
      alert('Missing required story information. Please go back and complete the conversation.');
      return;
    }

    setIsCreating(true);
    setStep('creating');

    try {
      const response = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId,
          title: storyData.title,
          masterPrompt: storyData.masterPrompt || masterPrompt.trim(),
          summary: storyData.summary || '',
        }),
      });

      const data: ApiResponse<{ id: string }> = await response.json();

      if (data.success) {
        if (characterId) {
          clearDraft(characterId); // Clear draft on successful creation
        }
        setStep('complete');
        setTimeout(() => {
          router.push(`/play/${data.data!.id}`);
        }, 2000);
      } else {
        throw new Error(data.error || 'Failed to create story');
      }
    } catch (err) {
      console.error('Failed to create story:', err);
      alert('Failed to create story. Please try again.');
      setIsCreating(false);
      setStep('summary');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (step === 'text-input') {
        handleTextInputSubmit();
      } else if (step === 'collaborative-origin') {
        sendMessage();
      }
    }
  };

  // Show loading state during initialization
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-verse-glow mx-auto" />
          <p className="text-muted-foreground">Loading character...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error && !character) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4 max-w-md px-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold">Error</h2>
          <p className="text-muted-foreground">{error}</p>
          {!characterId ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Redirecting to dashboard...</p>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
              >
                <ArrowLeft className="w-4 h-4" />
                Go to Dashboard
              </Link>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 justify-center mt-4">
              <button
                onClick={loadCharacter}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors"
              >
                Try Again
              </button>
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-secondary text-foreground font-semibold hover:bg-secondary/80 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!character) {
    return null;
  }

  if (step === 'complete') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4">
          <CheckCircle2 className="w-16 h-16 text-verse-glow mx-auto" />
          <h1 className="text-2xl font-bold text-verse-glow">Story Created!</h1>
          <p className="text-muted-foreground">Redirecting to your story...</p>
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
        <div className="flex items-center gap-2">
          {(step === 'flavor-questions' || step === 'stage-questions' || step === 'text-input' || step === 'collaborative-origin' || step === 'summary') && characterId && (
            <SaveExitButton
              onSave={async () => {
                if (characterId) {
                  saveDraft(
                    characterId,
                    step,
                    flavorAnswers,
                    flavorCustomInputs,
                    stageAnswers,
                    masterPrompt,
                    messages.map(m => ({
                      id: m.id,
                      role: m.role,
                      content: m.content,
                      createdAt: m.createdAt.toISOString(),
                    })),
                    conversationHistoryRef.current
                  );
                }
              }}
              onExitWithoutSaving={() => {
                if (characterId) {
                  clearDraft(characterId);
                }
              }}
            />
          )}
          <Link
            href="/dashboard"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Page Header */}
          <div>
            <h2 className="text-2xl md:text-3xl font-bold mb-2">Start New Story</h2>
            <p className="text-muted-foreground">
              Begin a new adventure with {character.name}
            </p>
          </div>

          {/* Character Info Card */}
          <div className="bg-card rounded-lg border border-border p-6 space-y-4">
            <div>
              <h3 className="text-xl font-bold mb-1">{character.name}</h3>
              <p className="text-sm text-muted-foreground">{character.profession}</p>
            </div>

            {(character.currentShip || character.currentLocation) && (
              <div className="pt-4 border-t border-border space-y-2 text-sm">
                {character.currentShip && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>🚢</span>
                    <span>{character.currentShip}</span>
                  </div>
                )}
                {character.currentLocation && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>📍</span>
                    <span>{character.currentLocation}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-destructive/20 border border-destructive/50 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-semibold text-destructive mb-1">Error</h4>
                <p className="text-sm text-destructive-foreground">{error}</p>
              </div>
            </div>
          )}

          {/* Flavor Questions Step */}
          {step === 'flavor-questions' && (
            <div className="bg-card rounded-lg border border-border p-6 space-y-6">
              <div>
                <h3 className="text-xl font-bold mb-2">Choose Your Story Flavor</h3>
                <p className="text-muted-foreground text-sm">
                  Select up to 2 options per category that match your vision, or choose "Custom" to enter your own. You can skip categories you don't need.
                </p>
              </div>

              {/* Setting */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold">Setting</label>
                  {flavorAnswers.setting && flavorAnswers.setting.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {flavorAnswers.setting.length}/2 selected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {['Stanton System', 'Outer Rim', 'UEE Core Worlds', 'Pirate Territory', 'Unknown Space', 'Custom'].map((option) => {
                    const normalizedValue = option.toLowerCase().replace(/\s+/g, '-');
                    const currentAnswers = flavorAnswers.setting || [];
                    const isSelected = Array.isArray(currentAnswers) && currentAnswers.includes(normalizedValue);
                    const isMaxReached = currentAnswers.length >= 2 && !isSelected;
                    
                    return (
                      <button
                        key={option}
                        onClick={() => handleFlavorAnswer('setting', normalizedValue)}
                        disabled={isMaxReached}
                        className={`p-3 rounded-lg border transition-colors text-sm text-left ${
                          isSelected
                            ? 'bg-verse-glow/20 border-verse-glow'
                            : isMaxReached
                            ? 'bg-secondary/50 border-border opacity-50 cursor-not-allowed'
                            : 'bg-secondary border-border hover:bg-secondary/80'
                        }`}
                        title={isMaxReached ? 'Maximum 2 selections reached' : ''}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {flavorAnswers.setting && Array.isArray(flavorAnswers.setting) && flavorAnswers.setting.includes('custom') && (
                  <input
                    type="text"
                    value={flavorCustomInputs.setting || ''}
                    onChange={(e) => handleFlavorCustomInput('setting', e.target.value)}
                    placeholder="Enter your custom setting..."
                    className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50"
                    data-gramm="false"
                    aria-label="Custom setting input"
                  />
                )}
              </div>

              {/* Theme */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold">Theme</label>
                  {flavorAnswers.theme && flavorAnswers.theme.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {flavorAnswers.theme.length}/2 selected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {['Mystery & Investigation', 'Action & Combat', 'Exploration & Discovery', 'Political Intrigue', 'Survival & Resource Management', 'Personal Revenge', 'Faction Conflict', 'Custom'].map((option) => {
                    const normalizedValue = option.toLowerCase().replace(/\s+/g, '-').replace('&', 'and');
                    const currentAnswers = flavorAnswers.theme || [];
                    const isSelected = Array.isArray(currentAnswers) && currentAnswers.includes(normalizedValue);
                    const isMaxReached = currentAnswers.length >= 2 && !isSelected;
                    
                    return (
                      <button
                        key={option}
                        onClick={() => handleFlavorAnswer('theme', normalizedValue)}
                        disabled={isMaxReached}
                        className={`p-3 rounded-lg border transition-colors text-sm text-left ${
                          isSelected
                            ? 'bg-verse-glow/20 border-verse-glow'
                            : isMaxReached
                            ? 'bg-secondary/50 border-border opacity-50 cursor-not-allowed'
                            : 'bg-secondary border-border hover:bg-secondary/80'
                        }`}
                        title={isMaxReached ? 'Maximum 2 selections reached' : ''}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {flavorAnswers.theme && Array.isArray(flavorAnswers.theme) && flavorAnswers.theme.includes('custom') && (
                  <input
                    type="text"
                    value={flavorCustomInputs.theme || ''}
                    onChange={(e) => handleFlavorCustomInput('theme', e.target.value)}
                    placeholder="Enter your custom theme..."
                    className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50"
                    data-gramm="false"
                    aria-label="Custom theme input"
                  />
                )}
              </div>

              {/* Tone */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold">Tone</label>
                  {flavorAnswers.tone && flavorAnswers.tone.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {flavorAnswers.tone.length}/2 selected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {['Gritty & Realistic', 'Heroic & Epic', 'Noir & Dark', 'Adventure & Swashbuckling', 'Dark & Bleak', 'Custom'].map((option) => {
                    const normalizedValue = option.toLowerCase().replace(/\s+/g, '-').replace('&', 'and');
                    const currentAnswers = flavorAnswers.tone || [];
                    const isSelected = Array.isArray(currentAnswers) && currentAnswers.includes(normalizedValue);
                    const isMaxReached = currentAnswers.length >= 2 && !isSelected;
                    
                    return (
                      <button
                        key={option}
                        onClick={() => handleFlavorAnswer('tone', normalizedValue)}
                        disabled={isMaxReached}
                        className={`p-3 rounded-lg border transition-colors text-sm text-left ${
                          isSelected
                            ? 'bg-verse-glow/20 border-verse-glow'
                            : isMaxReached
                            ? 'bg-secondary/50 border-border opacity-50 cursor-not-allowed'
                            : 'bg-secondary border-border hover:bg-secondary/80'
                        }`}
                        title={isMaxReached ? 'Maximum 2 selections reached' : ''}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {flavorAnswers.tone && Array.isArray(flavorAnswers.tone) && flavorAnswers.tone.includes('custom') && (
                  <input
                    type="text"
                    value={flavorCustomInputs.tone || ''}
                    onChange={(e) => handleFlavorCustomInput('tone', e.target.value)}
                    placeholder="Enter your custom tone..."
                    className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50"
                    data-gramm="false"
                    aria-label="Custom tone input"
                  />
                )}
              </div>

              {/* Conflict Type */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold">Conflict Type</label>
                  {flavorAnswers.conflict && flavorAnswers.conflict.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {flavorAnswers.conflict.length}/2 selected
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {['Personal Quest', 'Faction War', 'Discovery Mission', 'Survival Challenge', 'Revenge Story', 'Mystery to Solve', 'Custom'].map((option) => {
                    const normalizedValue = option.toLowerCase().replace(/\s+/g, '-');
                    const currentAnswers = flavorAnswers.conflict || [];
                    const isSelected = Array.isArray(currentAnswers) && currentAnswers.includes(normalizedValue);
                    const isMaxReached = currentAnswers.length >= 2 && !isSelected;
                    
                    return (
                      <button
                        key={option}
                        onClick={() => handleFlavorAnswer('conflict', normalizedValue)}
                        disabled={isMaxReached}
                        className={`p-3 rounded-lg border transition-colors text-sm text-left ${
                          isSelected
                            ? 'bg-verse-glow/20 border-verse-glow'
                            : isMaxReached
                            ? 'bg-secondary/50 border-border opacity-50 cursor-not-allowed'
                            : 'bg-secondary border-border hover:bg-secondary/80'
                        }`}
                        title={isMaxReached ? 'Maximum 2 selections reached' : ''}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {flavorAnswers.conflict && Array.isArray(flavorAnswers.conflict) && flavorAnswers.conflict.includes('custom') && (
                  <input
                    type="text"
                    value={flavorCustomInputs.conflict || ''}
                    onChange={(e) => handleFlavorCustomInput('conflict', e.target.value)}
                    placeholder="Enter your custom conflict type..."
                    className="w-full p-2 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50"
                    data-gramm="false"
                    aria-label="Custom conflict type input"
                  />
                )}
              </div>

              <button
                onClick={handleFlavorContinue}
                className="w-full px-4 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors"
              >
                Continue
              </button>
            </div>
          )}

          {/* Stage Questions Step */}
          {step === 'stage-questions' && (
            <div className="bg-card rounded-lg border border-border p-6 space-y-6">
              <div>
                <h3 className="text-xl font-bold mb-2">Story Foundation</h3>
                <p className="text-muted-foreground text-sm">
                  Answer these questions to build your story's foundation. You can skip any question.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-semibold block mb-2">What's the inciting incident? What event sets your story in motion?</label>
                  <textarea
                    value={stageAnswers.incitingIncident || ''}
                    onChange={(e) => handleStageAnswer('incitingIncident', e.target.value)}
                    placeholder="The event that kicks off your adventure..."
                    className="w-full p-3 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[80px] resize-none"
                    data-gramm="false"
                    aria-label="Inciting incident input"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold block mb-2">Who or what is the main obstacle/antagonist?</label>
                  <textarea
                    value={stageAnswers.antagonist || ''}
                    onChange={(e) => handleStageAnswer('antagonist', e.target.value)}
                    placeholder="Person, organization, force of nature, etc..."
                    className="w-full p-3 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[80px] resize-none"
                    data-gramm="false"
                    aria-label="Antagonist input"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold block mb-2">What's at stake? What happens if you fail?</label>
                  <textarea
                    value={stageAnswers.stakes || ''}
                    onChange={(e) => handleStageAnswer('stakes', e.target.value)}
                    placeholder="The consequences of failure..."
                    className="w-full p-3 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[80px] resize-none"
                    data-gramm="false"
                    aria-label="Stakes input"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold block mb-2">What's your character's goal? What are they trying to achieve?</label>
                  <textarea
                    value={stageAnswers.goal || ''}
                    onChange={(e) => handleStageAnswer('goal', e.target.value)}
                    placeholder="Your character's primary objective..."
                    className="w-full p-3 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[80px] resize-none"
                    data-gramm="false"
                    aria-label="Goal input"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold block mb-2">What's the hook? What makes this story unique or compelling?</label>
                  <textarea
                    value={stageAnswers.hook || ''}
                    onChange={(e) => handleStageAnswer('hook', e.target.value)}
                    placeholder="What makes your story stand out..."
                    className="w-full p-3 bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[80px] resize-none"
                    data-gramm="false"
                    aria-label="Hook input"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep('flavor-questions')}
                  className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleStageContinue}
                  className="flex-1 px-4 py-3 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Text Input Step */}
          {step === 'text-input' && (
            <div className="bg-card rounded-lg border border-border p-6 space-y-4">
              <div>
                <h3 className="text-xl font-bold mb-2">Your Story Vision</h3>
                <p className="text-muted-foreground text-sm">
                  Write a paragraph or two about your story vision, incorporating what you've selected so far.
                </p>
                <div className="mt-2 p-3 bg-secondary/50 rounded-lg text-xs text-muted-foreground">
                  <div className="font-semibold mb-1">Your Selections:</div>
                  <div>Setting: {formatFlavorAnswer('setting')}</div>
                  <div>Theme: {formatFlavorAnswer('theme')}</div>
                  <div>Tone: {formatFlavorAnswer('tone')}</div>
                  <div>Conflict: {formatFlavorAnswer('conflict')}</div>
                </div>
              </div>
              <div className="flex gap-2">
                {voiceSupported && (
                  <button
                    onClick={isListening ? stopListening : startListening}
                    className={`relative p-4 rounded-lg transition-colors ${
                      isListening
                        ? 'bg-verse-glow text-verse-void voice-active'
                        : 'bg-secondary hover:bg-secondary/80'
                    }`}
                    title={isListening ? 'Stop listening' : 'Start voice input'}
                  >
                    {isListening ? (
                      <MicOff className="w-5 h-5" />
                    ) : (
                      <Mic className="w-5 h-5" />
                    )}
                  </button>
                )}
                <div className="flex-1 relative">
                  <textarea
                    ref={masterPromptRef}
                    value={masterPrompt}
                    onChange={(e) => setMasterPrompt(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isListening ? 'Listening...' : 'I want to explore the outer rim and discover ancient alien artifacts...'}
                    className="w-full p-3 pr-12 bg-secondary rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[200px]"
                    rows={8}
                    disabled={isSending}
                    data-gramm="false"
                    aria-label="Master prompt input"
                  />
                  <button
                    onClick={handleTextInputSubmit}
                    disabled={!masterPrompt.trim() || isSending}
                    className="absolute right-2 bottom-2 p-2 rounded-lg bg-verse-glow text-verse-void disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                    aria-label="Submit master prompt"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setStep('stage-questions')}
                  className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors"
                >
                  Back
                </button>
              </div>
            </div>
          )}

          {/* Collaborative Origin Step */}
          {step === 'collaborative-origin' && (
            <>
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`max-w-3xl ${
                      message.role === 'PLAYER' ? 'ml-auto' : 'mr-auto'
                    }`}
                  >
                    <div
                      className={`rounded-lg p-4 ${
                        message.role === 'PLAYER'
                          ? 'bg-verse-glow/20 text-white'
                          : 'bg-card text-card-foreground'
                      }`}
                    >
                      {message.role === 'AI' && (
                        <div className="text-xs text-muted-foreground mb-2 font-mono">
                          STORY GUIDE
                        </div>
                      )}
                      <div className="narrative-text whitespace-pre-wrap" data-gramm="false">
                        {message.content}
                      </div>
                    </div>
                  </div>
                ))}

                {isSending && (
                  <div className="max-w-3xl mr-auto">
                    <div className="bg-card rounded-lg p-4 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-verse-glow" />
                      <span className="text-muted-foreground text-sm">Thinking...</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <div className="p-4 border-t border-border bg-card/50">
                <div className="max-w-3xl mx-auto flex gap-2">
                  {voiceSupported && (
                    <button
                      onClick={isListening ? stopListening : startListening}
                      className={`relative p-4 rounded-lg transition-colors ${
                        isListening
                          ? 'bg-verse-glow text-verse-void voice-active'
                          : 'bg-secondary hover:bg-secondary/80'
                      }`}
                      title={isListening ? 'Stop listening' : 'Start voice input'}
                      aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                    >
                      {isListening ? (
                        <MicOff className="w-5 h-5" />
                      ) : (
                        <Mic className="w-5 h-5" />
                      )}
                    </button>
                  )}

                  <div className="flex-1 relative">
                    <textarea
                      ref={inputRef}
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={isListening ? 'Listening...' : 'Tell the story guide...'}
                      className="w-full p-3 pr-12 bg-secondary rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[48px] max-h-[120px]"
                      rows={1}
                      disabled={isSending}
                      data-gramm="false"
                      aria-label="Story guide conversation input"
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!inputText.trim() || isSending}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-verse-glow text-verse-void disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-center text-xs text-muted-foreground mt-2">
                  Press Enter to send • Shift+Enter for new line • Hold mic button to speak
                </p>
                
                {/* Proceed or Ask More Choice */}
                {showProceedChoice && (
                  <div className="flex justify-center gap-3 mt-4">
                    <button
                      onClick={handleProceedToSummary}
                      disabled={isSending}
                      className="px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                    >
                      {isSending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                          Generating...
                        </>
                      ) : (
                        '✓ Proceed to Summary'
                      )}
                    </button>
                    <button
                      onClick={handleAskMoreQuestions}
                      disabled={isSending}
                      className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors disabled:opacity-50"
                    >
                      Ask More Questions
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Summary Step */}
          {step === 'summary' && (
            <div className="bg-card rounded-lg border border-verse-glow/30 p-6 space-y-4">
              <h2 className="text-xl font-bold mb-4 text-verse-glow">Story Summary</h2>
              <div className="space-y-3 text-sm">
                {storyData.title && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Title:</span>{' '}
                    <span>{storyData.title}</span>
                  </div>
                )}
                {storyData.masterPrompt && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Master Vision:</span>
                    <p className="text-muted-foreground mt-1">{storyData.masterPrompt}</p>
                  </div>
                )}
                {storyData.originStory && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Origin Story:</span>
                    <p className="text-muted-foreground mt-1">{storyData.originStory}</p>
                  </div>
                )}
                {storyData.backstory && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Backstory:</span>
                    <p className="text-muted-foreground mt-1">{storyData.backstory}</p>
                  </div>
                )}
                {storyData.initialSetting && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Initial Setting:</span>
                    <p className="text-muted-foreground mt-1">{storyData.initialSetting}</p>
                  </div>
                )}
                {storyData.themes && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Themes:</span>
                    <p className="text-muted-foreground mt-1">{storyData.themes}</p>
                  </div>
                )}
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setStep('collaborative-origin')}
                  className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors"
                >
                  Go Back
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={isCreating}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Rocket className="w-4 h-4" />
                      Create Story
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function NewStoryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <NewStoryPageContent />
    </Suspense>
  );
}
