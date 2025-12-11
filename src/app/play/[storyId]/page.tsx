'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useVoiceInput } from '@/hooks/useVoice';
import { Mic, MicOff, Send, Settings, Download, Loader2, AlertCircle } from 'lucide-react';
import type { ApiResponse, StoryWithDetails, GameSession, Message as MessageType } from '@/types';
import ExportModal from '@/components/ExportModal';
import { SaveExitButton } from '@/components/SaveExitButton';
import { CorrectionSidebar } from '@/components/CorrectionSidebar';

interface Message {
  id: string;
  role: 'PLAYER' | 'GM' | 'SYSTEM';
  content: string;
  createdAt: Date;
}

interface PlayPageProps {
  params: { storyId: string };
}

export default function PlayPage({ params }: PlayPageProps) {
  const router = useRouter();
  const [story, setStory] = useState<StoryWithDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isSessionEnded, setIsSessionEnded] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Voice input hook
  const {
    isListening,
    isSupported: voiceSupported,
    transcript,
    startListening,
    stopListening,
  } = useVoiceInput({
    onResult: (text) => {
      setInputText(prev => prev + ' ' + text);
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
      setInputText(transcript);
    }
  }, [transcript]);

  // Load story data and initialize session
  useEffect(() => {
    const loadStoryAndSession = async () => {
      try {
        setIsInitializing(true);
        setError(null);

        // Fetch story data
        const storyResponse = await fetch(`/api/stories/${params.storyId}`);
        const storyData: ApiResponse<StoryWithDetails> = await storyResponse.json();

        if (!storyData.success || !storyResponse.ok) {
          if (storyResponse.status === 401 || storyResponse.status === 404) {
            router.push('/dashboard');
            return;
          }
          throw new Error(storyData.error || 'Failed to load story');
        }

        setStory(storyData.data!);

        // Check for active session (session with endedAt = null)
        const activeSession = storyData.data!.sessions.find(
          (s: GameSession) => !s.endedAt
        );

        if (activeSession) {
          // Load existing session and messages
          const sessionResponse = await fetch(`/api/sessions/${activeSession.id}`);
          const sessionData: ApiResponse<GameSession> = await sessionResponse.json();

          if (sessionData.success && sessionData.data) {
            setSessionId(activeSession.id);
            setIsSessionEnded(false);
            // Convert database messages to component format
            const formattedMessages: Message[] = sessionData.data.messages.map((msg: MessageType) => ({
              id: msg.id,
              role: msg.role,
              content: msg.content,
              createdAt: new Date(msg.createdAt),
            }));
            setMessages(formattedMessages);
          } else {
            throw new Error('Failed to load session');
          }
        } else {
          // Create new session
          const createResponse = await fetch('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ storyId: params.storyId }),
          });

          const createData: ApiResponse<GameSession> = await createResponse.json();

          if (createData.success && createData.data) {
            setSessionId(createData.data.id);
            setIsSessionEnded(false);
            setMessages([]);
          } else {
            throw new Error(createData.error || 'Failed to create session');
          }
        }
      } catch (err) {
        console.error('Failed to initialize:', err);
        setError(err instanceof Error ? err.message : 'Failed to initialize');
      } finally {
        setIsInitializing(false);
      }
    };

    loadStoryAndSession();
  }, [params.storyId, router]);

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading || !sessionId || isSessionEnded) return;

    const playerMessage: Message = {
      id: Date.now().toString(),
      role: 'PLAYER',
      content: inputText.trim(),
      createdAt: new Date(),
    };

    setMessages(prev => [...prev, playerMessage]);
    const messageContent = inputText.trim();
    setInputText('');
    setIsLoading(true);

    // Create placeholder for streaming GM message
    const gmMessageId = Date.now().toString() + '-gm';
    const gmMessage: Message = {
      id: gmMessageId,
      role: 'GM',
      content: '',
      createdAt: new Date(),
    };
    setMessages(prev => [...prev, gmMessage]);

    try {
      const response = await fetch('/api/gm/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: params.storyId,
          sessionId,
          message: messageContent,
          stream: true, // Enable streaming
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body');
      }

      let buffer = '';
      let fullResponse = '';

      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.done) {
                // Streaming complete
                break;
              }
              
              if (data.chunk) {
                fullResponse += data.chunk;
                // Update the GM message in real-time
                setMessages(prev => prev.map(msg => 
                  msg.id === gmMessageId 
                    ? { ...msg, content: fullResponse }
                    : msg
                ));
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      // Final update with complete response
      setMessages(prev => prev.map(msg => 
        msg.id === gmMessageId 
          ? { ...msg, content: fullResponse }
          : msg
      ));

      // Refresh messages from session to ensure sync
      if (sessionId) {
        try {
          const sessionResponse = await fetch(`/api/sessions/${sessionId}`);
          const sessionData: ApiResponse<GameSession> = await sessionResponse.json();
          if (sessionData.success && sessionData.data) {
            const formattedMessages: Message[] = sessionData.data.messages.map((msg: MessageType) => ({
              id: msg.id,
              role: msg.role,
              content: msg.content,
              createdAt: new Date(msg.createdAt),
            }));
            setMessages(formattedMessages);
          }
        } catch (refreshError) {
          // If refresh fails, keep local state
          console.warn('Failed to refresh messages:', refreshError);
        }
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      // Remove the placeholder message and add error
      setMessages(prev => prev.filter(msg => msg.id !== gmMessageId));
      setMessages(prev => [...prev, {
        id: Date.now().toString() + '-error',
        role: 'SYSTEM',
        content: 'Failed to reach the GM. Check your connection.',
        createdAt: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (!sessionId || isSessionEnded) return;

    try {
      setIsLoading(true);
      const response = await fetch(`/api/sessions/${sessionId}/end`, {
        method: 'POST',
      });

      const data: ApiResponse<GameSession> = await response.json();

      if (data.success && data.data) {
        setIsSessionEnded(true);
        // Optionally show session summary
        const sessionData = data.data;
        if (sessionData.summary) {
          setMessages(prev => [...prev, {
            id: Date.now().toString() + '-summary',
            role: 'SYSTEM',
            content: `Session ended. Summary: ${sessionData.summary}`,
            createdAt: new Date(),
          }]);
        }
      } else {
        throw new Error(data.error || 'Failed to end session');
      }
    } catch (error) {
      console.error('Failed to end session:', error);
      setMessages(prev => [...prev, {
        id: Date.now().toString() + '-error',
        role: 'SYSTEM',
        content: 'Failed to end session. Please try again.',
        createdAt: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Get status bar data
  const location = story?.character.currentLocation || 'Unknown';
  const ship = story?.character.currentShip || 'Unknown';
  const activeContract = story?.contracts.find(c => c.status === 'ACTIVE');
  const missionText = activeContract ? activeContract.title : 'No active mission';

  // Show loading state during initialization
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-verse-glow mx-auto" />
          <p className="text-muted-foreground">Loading story...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error && !story) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4 max-w-md px-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold">Error</h2>
          <p className="text-muted-foreground">{error}</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold hover:bg-verse-glow/80 transition-colors mt-4"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-verse-void">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/50">
        <div>
          <h1 className="text-xl font-bold">
            <span className="text-verse-glow">VERSE</span>WEAVER
          </h1>
          {story && (
            <p className="text-xs text-muted-foreground mt-0.5">{story.title}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExportModalOpen(true)}
            className="p-2 rounded-lg hover:bg-secondary transition-colors"
            title="Export Story"
            aria-label="Export Story"
          >
            <Download className="w-5 h-5" />
          </button>
          {sessionId && !isSessionEnded && (
            <SaveExitButton
              onSave={async () => {
                await handleEndSession();
              }}
              disabled={isLoading}
            />
          )}
        </div>
      </header>

      {/* Main Content Area - Two Columns */}
      <div className="flex-1 flex overflow-hidden">
        {/* Messages Area - Left Column */}
        <main className="flex-1 overflow-y-auto p-4 space-y-4">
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
                  : message.role === 'SYSTEM'
                  ? 'bg-destructive/20 text-destructive-foreground'
                  : 'bg-card text-card-foreground'
              }`}
            >
              {message.role === 'GM' && (
                <div className="text-xs text-muted-foreground mb-2 font-mono">
                  GAME MASTER
                </div>
              )}
              <div className="narrative-text whitespace-pre-wrap" data-gramm="false">
                {message.content}
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="max-w-3xl mr-auto">
            <div className="bg-card rounded-lg p-4 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-verse-glow" />
              <span className="text-muted-foreground text-sm">GM is responding...</span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
        </main>

        {/* Correction Sidebar - Right Column */}
        {story && (
          <CorrectionSidebar
            storyId={params.storyId}
            characterId={story.characterId}
          />
        )}
      </div>

      {/* Status Bar */}
      <div className="px-4 py-2 border-t border-border bg-card/30 text-sm text-muted-foreground flex items-center gap-4 flex-wrap">
        <span>📍 {location}</span>
        <span>🚀 {ship}</span>
        <span>📋 {missionText}</span>
        {isSessionEnded && (
          <span className="ml-auto text-verse-glow">Session Ended</span>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-border bg-card/50">
        <div className="max-w-3xl mx-auto flex gap-2">
          {/* Voice Button */}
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

          {/* Text Input */}
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isListening ? 'Listening...' : isSessionEnded ? 'Session ended' : 'Tell the GM what happened...'}
              className="w-full p-3 pr-12 bg-secondary rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[48px] max-h-[120px]"
              rows={1}
              disabled={isLoading || isSessionEnded}
              data-gramm="false"
              aria-label="Game master conversation input"
            />
            <button
              onClick={sendMessage}
              disabled={!inputText.trim() || isLoading || isSessionEnded}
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
      </div>

      {/* Export Modal */}
      {story && (
        <ExportModal
          storyId={params.storyId}
          storyTitle={story.title}
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
        />
      )}
    </div>
  );
}
