/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Square,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Key,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { ChatMessage, AIHealthStatus } from '../../types';
import { streamAIChat, fetchAIHealth } from '../../services/api';
import { MarkdownRenderer } from '../common/MarkdownRenderer';

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  content:
    'Welcome to LIFEOS AI. I am your executive operational partner, powered by Gemini. ' +
    'Consult me to synthesize complex situations, evaluate trade-offs, draft strategic documents, or architect your agenda.',
  timestamp: Date.now(),
};

const SUGGESTED_PROMPTS = [
  'Synthesize my top 3 strategic priorities for maximum leverage',
  'How do I structure a delicate renegotiation with a partner?',
  'Draft a concise, authoritative executive follow-up memo',
  'Create a high-energy morning protocol for deep cognitive work',
];

interface AssistantViewProps {
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
}

export function AssistantView({ initialPrompt, onClearInitialPrompt }: AssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('lifeos_chat_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return [INITIAL_MESSAGE];
  });

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [responseStyle, setResponseStyle] = useState<'detailed' | 'concise'>('detailed');
  const [health, setHealth] = useState<AIHealthStatus | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // RAF-throttled rendering buffer to prevent DOM layout thrashing during streaming
  const streamBufferRef = useRef<string>('');
  const rafIdRef = useRef<number | null>(null);
  const activeAssistantMsgIdRef = useRef<string | null>(null);
  const activeRequestTokenRef = useRef<number>(0);

  const cancelPendingFlush = () => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  };

  const canRetryMessage = (msgId: string) => {
    const idx = messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return false;
    return messages.slice(0, idx).some((m) => m.role === 'user');
  };

  const scheduleTokenFlush = (assistantMsgId: string) => {
    activeAssistantMsgIdRef.current = assistantMsgId;
    if (rafIdRef.current !== null) return;

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const currentText = streamBufferRef.current;
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMsgId
            ? { ...msg, content: currentText, isStreaming: true }
            : msg
        )
      );
      // Fast, non-animating hardware scroll during active streaming prevents layout thrashing
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    });
  };

  const checkHealth = async () => {
    setIsCheckingHealth(true);
    setErrorNotice(null);
    try {
      const h = await fetchAIHealth();
      setHealth(h);
      if (!h.hasApiKey) {
        setErrorNotice(
          'GEMINI_API_KEY is not configured in the server environment. Please set your key in Google AI Studio Secrets.'
        );
      }
    } catch {
      setErrorNotice('Unable to connect to the backend server proxy.');
    } finally {
      setIsCheckingHealth(false);
    }
  };

  useEffect(() => {
    checkHealth();
    return () => {
      cancelPendingFlush();
    };
  }, []);

  // Save conversation locally
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('lifeos_chat_history', JSON.stringify(messages));
    }
  }, [messages]);

  const lastProcessedPromptRef = useRef<string | null>(null);

  // Handle incoming initialPrompt from Dashboard (exactly once)
  useEffect(() => {
    if (initialPrompt && initialPrompt.trim() && lastProcessedPromptRef.current !== initialPrompt.trim()) {
      lastProcessedPromptRef.current = initialPrompt.trim();
      handleSendMessage(initialPrompt.trim());
      if (onClearInitialPrompt) onClearInitialPrompt();
    }
  }, [initialPrompt]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearChat = () => {
    cancelPendingFlush();
    activeRequestTokenRef.current++;
    if (isStreaming) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
    setMessages([INITIAL_MESSAGE]);
    localStorage.removeItem('lifeos_chat_history');
    setErrorNotice(null);
  };

  const handleStopStream = () => {
    cancelPendingFlush();
    // Invalidate inflight callbacks from this canceled stream
    activeRequestTokenRef.current++;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    const stoppedText = streamBufferRef.current;
    const targetId = activeAssistantMsgIdRef.current;
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === targetId || msg.isStreaming
          ? {
              ...msg,
              content: stoppedText || msg.content || '[Response generation halted by user]',
              isStreaming: false,
              isInterrupted: true,
            }
          : msg
      )
    );
  };

  const executeChatStream = async (
    assistantMsgId: string,
    apiMessages: Array<{ role: 'user' | 'assistant'; text: string }>
  ) => {
    const requestToken = ++activeRequestTokenRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    activeAssistantMsgIdRef.current = assistantMsgId;
    streamBufferRef.current = '';

    const customInstruction =
      responseStyle === 'concise'
        ? 'You are LIFEOS AI, an intelligent, calm, disciplined, and practical everyday life assistant. ' +
          'Provide a direct, high-density, concise response. Emphasize bullet points and eliminate conversational filler. ' +
          'Never claim professional medical, legal, or financial liability.'
        : undefined;

    await streamAIChat({
      messages: apiMessages,
      systemInstruction: customInstruction,
      signal: controller.signal,
      onChunk: (chunk) => {
        if (activeRequestTokenRef.current !== requestToken) return;
        streamBufferRef.current += chunk;
        scheduleTokenFlush(assistantMsgId);
      },
      onError: (errorMsg, errorCode) => {
        if (activeRequestTokenRef.current !== requestToken) return;
        cancelPendingFlush();
        setIsStreaming(false);
        abortControllerRef.current = null;

        let displayNotice = errorMsg;
        if (errorCode === 'MISSING_API_KEY') {
          setErrorNotice(errorMsg);
          displayNotice = 'The Gemini API Key is missing. Please configure GEMINI_API_KEY in Google AI Studio Secrets.';
        } else if (errorCode === 'RATE_LIMIT_EXCEEDED') {
          displayNotice = 'Rate limit reached. Please wait a moment before sending another message.';
        } else if (errorCode === 'CONCURRENT_REQUEST_LIMIT') {
          displayNotice = 'A generation is already in progress. Please wait for it to finish or click Stop.';
        } else if (errorCode === 'PAYLOAD_TOO_LARGE') {
          displayNotice = 'Message exceeds character budget limit. Please reduce your prompt length.';
        } else if (errorCode === 'PROVIDER_QUOTA_EXCEEDED') {
          displayNotice = 'AI provider capacity reached. Please wait a moment before submitting your next prompt.';
        } else if (errorCode === 'PROVIDER_UNAVAILABLE') {
          displayNotice = 'The AI model service is temporarily unavailable. Please retry in a few seconds.';
        }

        const partialText = streamBufferRef.current;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: partialText || `⚠️ Notice: ${displayNotice}`,
                  isStreaming: false,
                  isError: true,
                  isInterrupted: false,
                }
              : msg
          )
        );
      },
      onAbort: () => {
        if (activeRequestTokenRef.current !== requestToken) return;
        cancelPendingFlush();
        setIsStreaming(false);
        abortControllerRef.current = null;
        const stoppedText = streamBufferRef.current;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: stoppedText || msg.content || '[Response generation halted by user]',
                  isStreaming: false,
                  isInterrupted: true,
                }
              : msg
          )
        );
      },
      onDone: () => {
        if (activeRequestTokenRef.current !== requestToken) return;
        cancelPendingFlush();
        const finalText = streamBufferRef.current;
        setIsStreaming(false);
        abortControllerRef.current = null;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: finalText || msg.content,
                  isStreaming: false,
                  isInterrupted: false,
                  isError: false,
                }
              : msg
          )
        );
        // Settle view with a single smooth scroll on stream conclusion
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      },
    });
  };

  const handleRetryMessage = (targetMsgId: string) => {
    if (isStreaming) return;
    const msgIndex = messages.findIndex((m) => m.id === targetMsgId);
    if (msgIndex === -1) return;

    const prevUserMsg = [...messages.slice(0, msgIndex)].reverse().find((m) => m.role === 'user');
    if (!prevUserMsg) return;

    // Remove the failed or interrupted message without duplicating the prompt
    const cleanedMessages = messages.filter((m) => m.id !== targetMsgId);

    const assistantMsgId = `assistant-${Date.now()}`;
    const nextMessages: ChatMessage[] = [
      ...cleanedMessages,
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        isStreaming: true,
        isInterrupted: false,
        isError: false,
      },
    ];

    setMessages(nextMessages);
    setIsStreaming(true);
    setErrorNotice(null);

    const apiMessages = nextMessages
      .filter((m) => m.id !== assistantMsgId && !m.isError)
      .map((m) => ({
        role: m.role,
        text: m.content,
      }));

    executeChatStream(assistantMsgId, apiMessages);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const promptText = (textToSend !== undefined ? textToSend : input).trim();
    if (!promptText || isStreaming) return;

    setErrorNotice(null);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    const newMessages: ChatMessage[] = [
      ...messages,
      {
        id: userMsgId,
        role: 'user',
        content: promptText,
        timestamp: Date.now(),
      },
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        isStreaming: true,
        isInterrupted: false,
        isError: false,
      },
    ];

    setMessages(newMessages);
    setIsStreaming(true);

    // Initial smooth scroll when the user submits their inquiry
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 10);

    const apiMessages = newMessages
      .filter((m) => m.id !== assistantMsgId && !m.isError)
      .map((m) => ({
        role: m.role,
        text: m.content,
      }));

    await executeChatStream(assistantMsgId, apiMessages);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-130px)] md:h-[calc(100vh-120px)] max-w-4xl mx-auto px-1 sm:px-2">
      {/* Streamlined Assistant Header & Quick Controls */}
      <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-[#E8E4DC] gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#F0E8D8] border border-[#C5A059]/40 flex items-center justify-center text-[#C5A059] shrink-0 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C5A059]" />
          </div>
          <div className="min-w-0 truncate">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm sm:text-base font-bold text-[#20242C] tracking-wide font-display truncate">
                AI Assistant
              </h2>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] text-[#8C6D2B] border border-[#E8E4DC] font-semibold truncate hidden xs:inline">
                {health?.model || 'gemini-3.5-flash-lite'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* User-Controlled Response Brevity Selector */}
          <div className="flex items-center rounded-xl bg-white border border-[#E8E4DC] p-0.5 text-[10px] sm:text-[11px] font-medium shadow-xs">
            <button
              type="button"
              onClick={() => setResponseStyle('detailed')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                responseStyle === 'detailed'
                  ? 'bg-[#F0E8D8] text-[#8C6D2B] font-semibold shadow-xs'
                  : 'text-[#687080] hover:text-[#20242C]'
              }`}
              title="Comprehensive breakdown"
            >
              Detailed
            </button>
            <button
              type="button"
              onClick={() => setResponseStyle('concise')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                responseStyle === 'concise'
                  ? 'bg-[#F0E8D8] text-[#8C6D2B] font-semibold shadow-xs'
                  : 'text-[#687080] hover:text-[#20242C]'
              }`}
              title="Concise bullet synthesis"
            >
              Concise
            </button>
          </div>

          {/* Connection status indicator */}
          <button
            onClick={checkHealth}
            disabled={isCheckingHealth}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white border border-[#E8E4DC] hover:border-[#C5A059]/40 text-[#20242C] transition-colors cursor-pointer shadow-xs min-h-[34px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
            title="Check server connection"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                health?.hasApiKey ? 'bg-emerald-500 shadow-xs' : 'bg-amber-500'
              } ${isCheckingHealth ? 'animate-ping' : ''}`}
            />
            <span className="font-mono text-[10px] hidden md:inline text-[#687080]">
              {health?.hasApiKey ? 'Ready' : 'No Key'}
            </span>
          </button>

          {/* Reset conversation */}
          <button
            onClick={handleClearChat}
            disabled={isStreaming || messages.length <= 1}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white border border-[#E8E4DC] hover:border-rose-400 text-[#687080] hover:text-rose-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-xs min-h-[34px] text-xs focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
            title="Reset conversation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline text-[11px]">Clear</span>
          </button>
        </div>
      </div>

      {/* Missing Key Notification */}
      {errorNotice && (
        <div className="mt-2 p-3 rounded-xl bg-[#FBF5E8] border border-[#E0D2B8] text-[#7A5B20] text-xs flex items-start gap-2.5 shrink-0">
          <Key className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold text-[#5C4212]">Configuration Required</p>
            <p className="mt-0.5 text-[#7A5B20] leading-relaxed">{errorNotice}</p>
          </div>
          <button
            onClick={checkHealth}
            className="px-2 py-1 bg-[#F0E8D8] hover:bg-[#E5DBC7] text-[#5C4212] border border-[#C5A059]/40 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Message History Feed - Optimized for Comfortable Reading Space */}
      <div className="flex-1 overflow-y-auto py-3 sm:py-4 space-y-3.5 sm:space-y-4 pr-1 min-h-0 -webkit-overflow-scrolling-touch">
        {messages.map((message) => {
          const isUser = message.role === 'user';
          const isCopied = copiedId === message.id;

          return (
            <div
              key={message.id}
              className={`flex items-start gap-2.5 sm:gap-3.5 ${
                isUser ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {/* Avatar Monogram */}
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0 flex items-center justify-center text-[10px] sm:text-xs font-semibold select-none ${
                  isUser
                    ? 'bg-[#EAE5D9] text-[#20242C] border border-[#DCD5C6]'
                    : 'bg-[#F0E8D8] text-[#C5A059] border border-[#C5A059]/40 shadow-xs'
                }`}
              >
                {isUser ? 'YOU' : <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />}
              </div>

              {/* Message Bubble - Expanded Horizontal Space for Assistant */}
              <div
                className={`group relative rounded-2xl p-3.5 sm:p-5 text-sm sm:text-[15px] leading-relaxed ${
                  isUser
                    ? 'max-w-[85%] sm:max-w-[75%] bg-[#F0E8D8] text-[#20242C] border border-[#E2D8C3] rounded-tr-xs shadow-xs'
                    : message.isError
                    ? 'w-full max-w-full sm:max-w-[92%] bg-rose-50 text-rose-900 border border-rose-200 rounded-tl-xs'
                    : message.isInterrupted
                    ? 'w-full max-w-full sm:max-w-[92%] bg-[#FCFAF6] text-[#20242C] border border-[#E8E2D5] rounded-tl-xs shadow-xs'
                    : 'w-full max-w-full sm:max-w-[92%] bg-white text-[#20242C] border border-[#E8E4DC] rounded-tl-xs shadow-xs'
                }`}
              >
                {/* Content with Proper Markdown Rendering */}
                {isUser ? (
                  <div className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm text-[#20242C]">
                    {message.content}
                  </div>
                ) : message.content ? (
                  <div className="selection:bg-[#C5A059]/20 font-sans">
                    <MarkdownRenderer content={message.content} />
                    {message.isStreaming && (
                      <span className="inline-block w-1.5 h-4 ml-1.5 bg-[#C5A059] animate-pulse align-middle" />
                    )}
                  </div>
                ) : message.isStreaming ? (
                  <span className="inline-flex items-center gap-2 text-xs text-[#8C6D2B] font-mono font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] animate-ping" />
                    Synthesizing response...
                  </span>
                ) : null}

                {/* Footer details & Actions */}
                <div className="mt-2.5 pt-2 border-t border-[#F0ECE4] flex items-center justify-between text-[10px] text-[#687080] font-mono">
                  <span>
                    {new Date(message.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>

                  <div className="flex items-center gap-2">
                    {/* Retry Action (Shown on interrupted or error messages when prompt is available) */}
                    {!isUser && !message.isStreaming && (message.isError || message.isInterrupted) && canRetryMessage(message.id) && (
                      <button
                        type="button"
                        onClick={() => handleRetryMessage(message.id)}
                        disabled={isStreaming}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer shadow-xs min-h-[30px] disabled:opacity-40 disabled:cursor-not-allowed ${
                          message.isError
                            ? 'bg-white border border-rose-300 text-rose-700 hover:bg-rose-50'
                            : 'bg-white border border-[#E0D2B8] text-[#7A5B20] hover:bg-[#FDFBF7] hover:border-[#C5A059]'
                        }`}
                        title="Retry sending this prompt"
                      >
                        <RotateCcw className={`w-3 h-3 ${message.isError ? 'text-rose-600' : 'text-[#C5A059]'}`} />
                        <span>Retry</span>
                      </button>
                    )}

                    {!isUser && message.content && (
                      <button
                        onClick={() => handleCopy(message.id, message.content)}
                        className="opacity-70 group-hover:opacity-100 hover:text-[#C5A059] transition-opacity flex items-center gap-1 cursor-pointer p-0.5"
                        title="Copy message to clipboard"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700 font-semibold">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompt Cards - Rendered only at conversation start, compact styling */}
      {messages.length === 1 && (
        <div className="mb-2 pt-1 shrink-0 animate-in fade-in duration-200">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#687080] mb-1.5 font-bold">
            <Sparkles className="w-3 h-3 text-[#C5A059]" />
            <span>Suggested Inquiries</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {SUGGESTED_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                disabled={isStreaming}
                onClick={() => handleSendMessage(prompt)}
                className="text-left text-xs px-3 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#E8E4DC] hover:border-[#C5A059]/60 text-[#384050] hover:text-[#20242C] transition-all flex items-center justify-between group disabled:opacity-50 cursor-pointer shadow-xs min-h-[38px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
              >
                <span className="truncate mr-2 font-medium">{prompt}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A0A6B2] group-hover:text-[#C5A059] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Ivory Luxury Composer */}
      <div className="pt-1.5 shrink-0">
        <div className="relative rounded-2xl bg-white border border-[#E8E4DC] focus-within:border-[#C5A059] shadow-sm transition-all p-2 sm:p-2.5">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={
              isStreaming
                ? 'Synthesizing response...'
                : 'Ask LIFEOS AI (Enter to send, Shift+Enter for newline)...'
            }
            disabled={isStreaming}
            // text-base on mobile prevents iOS Safari auto-zoom on input focus!
            className="w-full bg-transparent resize-none text-base sm:text-sm text-[#20242C] placeholder-[#8C94A4] px-2.5 py-1 focus:outline-none max-h-36 overflow-y-auto font-sans"
          />

          <div className="flex items-center justify-between pt-1.5 px-1 border-t border-[#F0ECE4] mt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-[#687080]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C5A059]" />
              <span className="hidden sm:inline font-sans text-[11px]">
                Private on-device storage • Server proxy
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStream}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer min-h-[38px] shadow-xs focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
                  title="Stop generation"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={!input.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#C5A059] hover:bg-[#B38E46] text-white text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shadow-[#C5A059]/20 cursor-pointer min-h-[38px] focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:outline-none"
                >
                  <span>Submit</span>
                  <Send className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
