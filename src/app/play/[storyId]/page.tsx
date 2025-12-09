'use client';

import { useState, useRef, useEffect } from 'react';
import { useVoiceInput } from '@/hooks/useVoice';
import { Mic, MicOff, Send, Settings, Download, Loader2 } from 'lucide-react';

interface Message {
  id: string;
  role: 'PLAYER' | 'GM' | 'SYSTEM';
  content: string;
  createdAt: Date;
}

// This would normally come from params and database
interface PlayPageProps {
  params: { storyId: string };
}

export default function PlayPage({ params }: PlayPageProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  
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

  // Initialize session (would normally fetch from API)
  useEffect(() => {
    // TODO: Fetch existing session or create new one
    setSessionId('demo-session');
    
    // Add welcome message
    setMessages([{
      id: '1',
      role: 'GM',
      content: "Welcome back, pilot. The verse is waiting. What's your status?",
      createdAt: new Date(),
    }]);
  }, [params.storyId]);

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading || !sessionId) return;

    const playerMessage: Message = {
      id: Date.now().toString(),
      role: 'PLAYER',
      content: inputText.trim(),
      createdAt: new Date(),
    };

    setMessages(prev => [...prev, playerMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/gm/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: params.storyId,
          sessionId,
          message: playerMessage.content,
        }),
      });

      const data = await response.json();

      if (data.success) {
        const gmMessage: Message = {
          id: Date.now().toString() + '-gm',
          role: 'GM',
          content: data.data.response,
          createdAt: new Date(),
        };
        setMessages(prev => [...prev, gmMessage]);
      } else {
        // Handle error
        setMessages(prev => [...prev, {
          id: Date.now().toString() + '-error',
          role: 'SYSTEM',
          content: 'Connection lost. Please try again.',
          createdAt: new Date(),
        }]);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-verse-void">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/50">
        <h1 className="text-xl font-bold">
          <span className="text-verse-glow">VERSE</span>WEAVER
        </h1>
        <div className="flex items-center gap-2">
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors">
            <Download className="w-5 h-5" />
          </button>
          <button className="p-2 rounded-lg hover:bg-secondary transition-colors">
            <Settings className="w-5 h-5" />
          </button>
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
              <div className="narrative-text whitespace-pre-wrap">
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

      {/* Status Bar */}
      <div className="px-4 py-2 border-t border-border bg-card/30 text-sm text-muted-foreground flex items-center gap-4">
        <span>📍 Location Unknown</span>
        <span>🚀 Ship Unknown</span>
        <span>📋 No active mission</span>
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
              placeholder={isListening ? 'Listening...' : 'Tell the GM what happened...'}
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
    </div>
  );
}
