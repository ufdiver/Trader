'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { ChatMessage, ChatSession } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { cn } from '@/lib/utils';
import {
  Send, RefreshCw, MessageSquare, Bot, User,
  TrendingUp, AlertCircle, Sparkles
} from 'lucide-react';

const STARTER_PROMPTS = [
  "What's your take on my portfolio today?",
  "Are there any concerning positions I should exit?",
  "What options strategies fit my risk profile right now?",
  "Summarize today's key market news and how it affects my holdings",
  "What are good entry points for any positions on my watchlist?",
  "Should I hedge any positions given current volatility?",
];

function renderMessage(content: string) {
  // Convert markdown-ish formatting to HTML
  const html = content
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>');
  return `<p>${html}</p>`;
}

export default function ChatPage() {
  const [session, setSession] = useState<ChatSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [contextRefreshed, setContextRefreshed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/chat');
      if (res.ok) {
        const data = await res.json();
        setSession(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSession(); }, [fetchSession]);
  useEffect(() => { scrollToBottom(); }, [session?.messages]);

  const sendMessage = async (messageText?: string) => {
    const text = (messageText || input).trim();
    if (!text || sending) return;

    setInput('');
    setSending(true);
    setError(null);

    // Optimistically add user message to UI
    const tempUserMsg: ChatMessage = {
      id: 'temp-' + Date.now(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setSession(prev => prev
      ? { ...prev, messages: [...prev.messages, tempUserMsg] }
      : { id: 'new', date: new Date().toISOString().split('T')[0], messages: [tempUserMsg] }
    );

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          sessionId: session?.id,
          refreshContext: !contextRefreshed,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || 'Failed to get response');
        // Remove temp message on error
        setSession(prev => prev
          ? { ...prev, messages: prev.messages.filter(m => m.id !== tempUserMsg.id) }
          : null
        );
        return;
      }

      setContextRefreshed(true);

      // Replace temp message and add assistant message
      setSession(prev => {
        if (!prev) return null;
        const msgs = prev.messages.filter(m => m.id !== tempUserMsg.id);
        const userMsg: ChatMessage = {
          id: data.message.id + '-user',
          role: 'user',
          content: text,
          timestamp: tempUserMsg.timestamp,
        };
        return {
          ...prev,
          id: data.sessionId,
          messages: [...msgs, userMsg, data.message],
        };
      });
    } catch {
      setError('Network error. Please try again.');
      setSession(prev => prev
        ? { ...prev, messages: prev.messages.filter(m => m.id !== tempUserMsg.id) }
        : null
      );
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const refreshContext = async () => {
    setContextRefreshed(false);
    if (input.trim()) {
      sendMessage();
    } else {
      sendMessage('Please refresh your market context and give me a brief update on my portfolio and today\'s key market themes.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const messages = session?.messages.filter(m => m.role !== 'system') || [];
  const isNewSession = messages.length === 0;

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] max-h-[900px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-blue-400" />
            Strategy Chat
          </h1>
          <p className="text-gray-400 text-sm mt-0.5">
            AI advisor with live market data, news, and your portfolio context
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={refreshContext} disabled={sending}>
          <RefreshCw className={`w-4 h-4 ${sending ? 'animate-spin' : ''}`} />
          Refresh Market Data
        </Button>
      </div>

      {/* Messages Area */}
      <Card className="flex-1 flex flex-col overflow-hidden p-0">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <LoadingSpinner />
            </div>
          ) : isNewSession ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-6 py-8">
              <div className="w-16 h-16 rounded-2xl bg-blue-600/20 flex items-center justify-center">
                <Bot className="w-8 h-8 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Ready to discuss strategy</h2>
                <p className="text-gray-400 text-sm mt-1 max-w-md">
                  I&apos;ll analyze your portfolio, pull live prices, and review today&apos;s market news before giving advice.
                </p>
              </div>
              {/* Starter prompts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
                {STARTER_PROMPTS.map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(prompt)}
                    disabled={sending}
                    className="text-left p-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-sm text-gray-300 hover:text-white transition-colors border border-gray-700 hover:border-gray-600"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, idx) => (
                <MessageBubble key={msg.id || idx} message={msg} />
              ))}
              {sending && (
                <div className="flex gap-3 items-start">
                  <div className="w-8 h-8 rounded-full bg-blue-600/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-blue-400" />
                  </div>
                  <div className="bg-gray-800 rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex gap-1 items-center h-5">
                      <div className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-2 flex items-center gap-2 p-3 bg-red-900/20 border border-red-700/40 rounded-lg text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Suggested follow-ups after messages */}
        {!isNewSession && !sending && messages.length > 0 && messages.length < 4 && (
          <div className="px-4 pb-2 flex flex-wrap gap-2">
            {['What are the risks?', 'Any other strategies?', 'How does this affect my Greeks?'].map((s, i) => (
              <button
                key={i}
                onClick={() => sendMessage(s)}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-full text-xs text-gray-400 hover:text-white transition-colors border border-gray-700"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input area */}
        <div className="p-4 border-t border-gray-800 shrink-0">
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your portfolio, options strategies, market conditions..."
                rows={1}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 resize-none max-h-32 leading-relaxed"
                style={{ minHeight: '46px' }}
                disabled={sending}
              />
            </div>
            <Button
              variant="primary"
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending}
              className="shrink-0 h-[46px] w-[46px] !p-0"
            >
              {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-xs text-gray-600 mt-2 text-center">
            Press Enter to send · Shift+Enter for new line · For educational purposes only, not financial advice
          </p>
        </div>
      </Card>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  const time = new Date(message.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <div className={cn('flex gap-3 items-start', isUser && 'flex-row-reverse')}>
      {/* Avatar */}
      <div className={cn(
        'w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5',
        isUser ? 'bg-gray-700' : 'bg-blue-600/30'
      )}>
        {isUser
          ? <User className="w-4 h-4 text-gray-300" />
          : <TrendingUp className="w-4 h-4 text-blue-400" />
        }
      </div>

      {/* Bubble */}
      <div className={cn('max-w-[80%] group', isUser && 'items-end flex flex-col')}>
        <div className={cn(
          'rounded-2xl px-4 py-3 text-sm leading-relaxed',
          isUser
            ? 'bg-blue-600 text-white rounded-tr-sm'
            : 'bg-gray-800 text-gray-200 rounded-tl-sm prose-dark'
        )}>
          {isUser ? (
            <p>{message.content}</p>
          ) : (
            <div
              className="prose-dark"
              dangerouslySetInnerHTML={{ __html: renderMessage(message.content) }}
            />
          )}
        </div>
        <span className="text-xs text-gray-600 mt-1 px-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {time}
        </span>
      </div>
    </div>
  );
}
