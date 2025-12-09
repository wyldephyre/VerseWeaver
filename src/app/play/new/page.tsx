'use client';

import { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useVoiceInput } from '@/hooks/useVoice';
import { Mic, MicOff, Send, Loader2, AlertCircle, ArrowLeft, Rocket, CheckCircle2 } from 'lucide-react';
import type { ApiResponse } from '@/types';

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

type CreationStep = 'master-prompt' | 'conversation' | 'summary' | 'creating' | 'complete';

function NewStoryPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const characterId = searchParams.get('characterId');

  const [character, setCharacter] = useState<Character | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [step, setStep] = useState<CreationStep>('master-prompt');
  const [masterPrompt, setMasterPrompt] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [storySummary, setStorySummary] = useState<string>('');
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
      if (step === 'master-prompt') {
        setMasterPrompt(prev => prev + (prev ? ' ' : '') + text);
      } else if (step === 'conversation') {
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
      if (step === 'master-prompt') {
        setMasterPrompt(transcript);
      } else if (step === 'conversation') {
        setInputText(transcript);
      }
    }
  }, [transcript, step]);

  // Load character on mount
  useEffect(() => {
    if (!characterId) {
      setError('Character ID is required');
      setIsLoading(false);
      setIsInitializing(false);
      return;
    }

    loadCharacter();
  }, [characterId]);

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

  const handleMasterPromptSubmit = async () => {
    if (!masterPrompt.trim()) return;
    
    setIsSending(true);
    try {
      // Start conversation with master prompt
      const response = await fetch('/api/stories/create-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          masterPrompt: masterPrompt.trim(),
          conversationHistory: '',
        }),
      });

      const data = await response.json();
      if (data.success) {
        const aiMessage: ConversationMessage = {
          id: 'welcome-1',
          role: 'AI',
          content: data.data.response,
          createdAt: new Date(),
        };

        setMessages([aiMessage]);
        conversationHistoryRef.current = `AI: ${data.data.response}\n\n`;
        setStep('conversation');
      } else {
        throw new Error(data.error || 'Failed to start conversation');
      }
    } catch (err) {
      console.error('Failed to start conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to start conversation');
    } finally {
      setIsSending(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isSending || step !== 'conversation') return;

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
        }),
      });

      const checkData = await checkResponse.json();

      if (checkData.success && checkData.data.response.trim().toUpperCase().includes('YES')) {
        // Generate summary
        const summaryResponse = await fetch('/api/stories/create-conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'generate_summary',
            conversationHistory: conversationHistoryRef.current,
          }),
        });

        const summaryData = await summaryResponse.json();

        if (summaryData.success) {
          setStorySummary(summaryData.data.response);
          parseStoryData(summaryData.data.response);
          
          // Final AI message
          setMessages(prev => [
            ...prev,
            {
              id: Date.now().toString() + '-final',
              role: 'AI',
              content: 'Perfect! I\'ve gathered everything I need. Review your story summary below and let me know if you\'d like to make any changes, or confirm to create your story.',
              createdAt: new Date(),
            },
          ]);

          setStep('summary');
        } else {
          throw new Error('Failed to generate summary');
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
      if (step === 'master-prompt') {
        handleMasterPromptSubmit();
      } else if (step === 'conversation') {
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
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
          ) : (
            <button
              onClick={loadCharacter}
              className="px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
            >
              Try Again
            </button>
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
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Dashboard</span>
        </Link>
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

          {/* Master Prompt Step */}
          {step === 'master-prompt' && (
            <div className="bg-card rounded-lg border border-border p-6 space-y-4">
              <div>
                <h3 className="text-xl font-bold mb-2">What's Your Story Vision?</h3>
              </div>
              <p className="text-muted-foreground text-sm">
                Tell us your open-ended goal or vision for this story. What kind of adventure do you want to experience? The AI will ask you questions to help flesh out the details.
              </p>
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
                    className="w-full p-3 pr-12 bg-secondary rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[120px]"
                    rows={4}
                    disabled={isSending}
                  />
                  <button
                    onClick={handleMasterPromptSubmit}
                    disabled={!masterPrompt.trim() || isSending}
                    className="absolute right-2 bottom-2 p-2 rounded-lg bg-verse-glow text-verse-void disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Conversation Step */}
          {step === 'conversation' && (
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
                      <div className="narrative-text whitespace-pre-wrap">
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
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!inputText.trim() || isSending}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-verse-glow text-verse-void disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-center text-xs text-muted-foreground mt-2">
                  Press Enter to send • Shift+Enter for new line • Hold mic button to speak
                </p>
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
                  onClick={() => setStep('conversation')}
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
