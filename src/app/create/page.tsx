'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useVoiceInput } from '@/hooks/useVoice';
import { Mic, MicOff, Send, Loader2, CheckCircle2 } from 'lucide-react';
import type { CharacterCreationData, PlayStyle, TonePreference, IntensityLevel } from '@/types';

interface ConversationMessage {
  id: string;
  role: 'AI' | 'PLAYER';
  content: string;
  createdAt: Date;
}

type CreationStep = 'welcome' | 'conversation' | 'summary' | 'creating' | 'complete';

export default function CreateCharacterPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<CreationStep>('welcome');
  const [characterData, setCharacterData] = useState<Partial<CharacterCreationData>>({});
  const [summary, setSummary] = useState<string>('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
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
      setInputText(prev => prev + (prev ? ' ' : '') + text);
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
    if (transcript && step === 'conversation') {
      setInputText(transcript);
    }
  }, [transcript, step]);

  // Initialize conversation
  useEffect(() => {
    if (step === 'welcome') {
      initializeConversation();
    }
  }, [step]);

  const initializeConversation = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/characters/create-conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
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
    } catch (error) {
      console.error('Failed to initialize conversation:', error);
      setMessages([
        {
          id: 'error-1',
          role: 'AI',
          content: 'Welcome to Verseweaver! Let\'s create your character. Tell me, what brings you to the verse?',
          createdAt: new Date(),
        },
      ]);
      setStep('conversation');
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading || step !== 'conversation') return;

    const playerMessage: ConversationMessage = {
      id: Date.now().toString(),
      role: 'PLAYER',
      content: inputText.trim(),
      createdAt: new Date(),
    };

    setMessages(prev => [...prev, playerMessage]);
    const userInput = inputText.trim();
    setInputText('');
    setIsLoading(true);

    // Update conversation history
    conversationHistoryRef.current += `PLAYER: ${userInput}\n\n`;

    try {
      // Check if we should move to summary
      const checkResponse = await fetch('/api/characters/create-conversation', {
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
        const summaryResponse = await fetch('/api/characters/create-conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'generate_summary',
            conversationHistory: conversationHistoryRef.current,
          }),
        });

        const summaryData = await summaryResponse.json();

        if (summaryData.success) {
          setSummary(summaryData.data.response);
          parseCharacterData(summaryData.data.response);
          
          // Final AI message
          setMessages(prev => [
            ...prev,
            {
              id: Date.now().toString() + '-final',
              role: 'AI',
              content: 'Perfect! I\'ve gathered everything I need. Review your character summary below and let me know if you\'d like to make any changes, or confirm to create your character.',
              createdAt: new Date(),
            },
          ]);

          setStep('summary');
        } else {
          throw new Error('Failed to generate summary');
        }
      } else {
        // Continue conversation
        const continueResponse = await fetch('/api/characters/create-conversation', {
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
    } catch (error) {
      console.error('Failed to send message:', error);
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
      setIsLoading(false);
    }
  };

  const parseCharacterData = (summaryText: string) => {
    const data: Partial<CharacterCreationData> = {};

    // Extract name
    const nameMatch = summaryText.match(/Name:\s*(.+)/i);
    if (nameMatch) data.name = nameMatch[1].trim();

    // Extract origin
    const originMatch = summaryText.match(/Origin:\s*(.+)/i);
    if (originMatch) data.origin = originMatch[1].trim();

    // Extract background
    const backgroundMatch = summaryText.match(/Background:\s*([\s\S]+?)(?=\n|Profession:|$)/i);
    if (backgroundMatch) data.background = backgroundMatch[1].trim();

    // Extract profession
    const professionMatch = summaryText.match(/Profession:\s*(.+)/i);
    if (professionMatch) data.profession = professionMatch[1].trim();

    // Extract play style
    const playStyleMatch = summaryText.match(/Play Style:\s*(combat|stealth|social|trade|exploration|mixed)/i);
    if (playStyleMatch) {
      const style = playStyleMatch[1].toUpperCase() as PlayStyle;
      data.playStyle = style === 'MIXED' ? 'MIXED' : style;
    } else {
      data.playStyle = 'MIXED';
    }

    // Extract ship
    const shipMatch = summaryText.match(/Current Ship:\s*(.+)/i);
    if (shipMatch && !shipMatch[1].toLowerCase().includes('unknown') && !shipMatch[1].toLowerCase().includes('not mentioned')) {
      data.currentShip = shipMatch[1].trim();
    }

    // Extract location
    const locationMatch = summaryText.match(/Current Location:\s*(.+)/i);
    if (locationMatch && !locationMatch[1].toLowerCase().includes('unknown') && !locationMatch[1].toLowerCase().includes('not mentioned')) {
      data.currentLocation = locationMatch[1].trim();
    }

    // Extract tone
    const toneMatch = summaryText.match(/Tone:\s*(gritty|heroic|noir|political|adventure)/i);
    if (toneMatch) {
      const tone = toneMatch[1].toUpperCase() as TonePreference;
      data.tonePreference = tone;
    } else {
      data.tonePreference = 'ADVENTURE';
    }

    // Extract intensity
    const intensityMatch = summaryText.match(/Intensity:\s*(gentle|moderate|intense)/i);
    if (intensityMatch) {
      const intensity = intensityMatch[1].toUpperCase() as IntensityLevel;
      data.intensityLevel = intensity;
    } else {
      data.intensityLevel = 'MODERATE';
    }

    // Extract boundaries
    const boundariesMatch = summaryText.match(/Boundaries:\s*(.+)/i);
    if (boundariesMatch && !boundariesMatch[1].toLowerCase().includes('none') && !boundariesMatch[1].toLowerCase().includes('not mentioned')) {
      data.contentBoundaries = boundariesMatch[1].split(',').map(b => b.trim()).filter(Boolean);
    } else {
      data.contentBoundaries = [];
    }

    setCharacterData(data);
  };

  const handleConfirm = async () => {
    if (!characterData.name || !characterData.origin || !characterData.background || !characterData.profession) {
      alert('Missing required character information. Please go back and complete the conversation.');
      return;
    }

    setStep('creating');

    try {
      const response = await fetch('/api/characters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: characterData.name,
          rsiHandle: characterData.rsiHandle,
          origin: characterData.origin,
          background: characterData.background,
          profession: characterData.profession,
          playStyle: characterData.playStyle || 'MIXED',
          currentShip: characterData.currentShip,
          currentLocation: characterData.currentLocation,
          tonePreference: characterData.tonePreference || 'ADVENTURE',
          intensityLevel: characterData.intensityLevel || 'MODERATE',
          contentBoundaries: characterData.contentBoundaries || [],
        }),
      });

      const data = await response.json();

      if (data.success) {
        setStep('complete');
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);
      } else {
        throw new Error(data.error || 'Failed to create character');
      }
    } catch (error) {
      console.error('Failed to create character:', error);
      alert('Failed to create character. Please try again.');
      setStep('summary');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (step === 'conversation') {
        sendMessage();
      }
    }
  };

  if (step === 'complete') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-verse-void">
        <div className="text-center space-y-4">
          <CheckCircle2 className="w-16 h-16 text-verse-glow mx-auto" />
          <h1 className="text-2xl font-bold text-verse-glow">Character Created!</h1>
          <p className="text-muted-foreground">Redirecting to dashboard...</p>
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
        <div className="text-sm text-muted-foreground">
          Character Creation
        </div>
      </header>

      {/* Messages Area */}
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
                  : 'bg-card text-card-foreground'
              }`}
            >
              {message.role === 'AI' && (
                <div className="text-xs text-muted-foreground mb-2 font-mono">
                  CHARACTER GUIDE
                </div>
              )}
              <div className="narrative-text whitespace-pre-wrap">
                {message.content}
              </div>
            </div>
          </div>
        ))}

        {step === 'summary' && (
          <div className="max-w-3xl mx-auto">
            <div className="bg-card rounded-lg p-6 border border-verse-glow/30">
              <h2 className="text-xl font-bold mb-4 text-verse-glow">Character Summary</h2>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-semibold text-muted-foreground">Name:</span>{' '}
                  <span>{characterData.name || 'Not specified'}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Origin:</span>{' '}
                  <span>{characterData.origin || 'Not specified'}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Profession:</span>{' '}
                  <span>{characterData.profession || 'Not specified'}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Play Style:</span>{' '}
                  <span>{characterData.playStyle || 'MIXED'}</span>
                </div>
                {characterData.currentShip && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Ship:</span>{' '}
                    <span>{characterData.currentShip}</span>
                  </div>
                )}
                {characterData.currentLocation && (
                  <div>
                    <span className="font-semibold text-muted-foreground">Location:</span>{' '}
                    <span>{characterData.currentLocation}</span>
                  </div>
                )}
                <div>
                  <span className="font-semibold text-muted-foreground">Tone:</span>{' '}
                  <span>{characterData.tonePreference || 'ADVENTURE'}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Intensity:</span>{' '}
                  <span>{characterData.intensityLevel || 'MODERATE'}</span>
                </div>
                {characterData.background && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <span className="font-semibold text-muted-foreground block mb-2">Background:</span>
                    <p className="text-muted-foreground">{characterData.background}</p>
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
                  disabled={(step as CreationStep) === 'creating'}
                  className="flex-1 px-4 py-2 rounded-lg bg-verse-glow text-verse-void font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-verse-glow/80 transition-colors"
                >
                  {(step as CreationStep) === 'creating' ? (
                    <>
                      <Loader2 className="w-4 h-4 inline mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    'Create Character'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {isLoading && step === 'conversation' && (
          <div className="max-w-3xl mr-auto">
            <div className="bg-card rounded-lg p-4 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-verse-glow" />
              <span className="text-muted-foreground text-sm">Thinking...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      {/* Input Area */}
      {step === 'conversation' && (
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
                placeholder={isListening ? 'Listening...' : 'Tell me about your character...'}
                className="w-full p-3 pr-12 bg-secondary rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-verse-glow/50 min-h-[48px] max-h-[120px]"
                rows={1}
                disabled={isLoading}
              />
              <button
                onClick={sendMessage}
                disabled={!inputText.trim() || isLoading}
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
      )}
    </div>
  );
}

