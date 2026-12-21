'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  SUGGESTED_QUESTIONS,
} from './hall-assistant-types';

export interface HallAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onClearConversation: () => void;
  messages: ChatMessage[];
  inputValue: string;
  onInputChange: (value: string) => void;
  onSendMessage: (text: string) => void;
  isReplying: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  panelId: string;
}

export function HallAssistantPanel({
  isOpen,
  onClose,
  onClearConversation,
  messages,
  inputValue,
  onInputChange,
  onSendMessage,
  isReplying,
  errorMessage,
  onDismissError,
  panelId,
}: HallAssistantPanelProps) {
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages, isReplying, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submitCurrentInput = () => {
    if (!inputValue.trim() || isReplying) return;
    onSendMessage(inputValue);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCurrentInput();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitCurrentInput();
    }
  };

  const canClear = messages.length > 1 && !isReplying;

  return (
    <section
      id={panelId}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${panelId}-title`}
      className="fixed bottom-20 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[min(75vh,580px)] flex flex-col rounded-2xl bg-[#FAF8F4] border border-[#CDC5B7] shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="bg-[#1A3B2B] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg bg-white/12 border border-white/15 flex items-center justify-center shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-[#9DD4AE]" />
          </span>
          <div className="min-w-0">
            <h2
              id={`${panelId}-title`}
              className="text-sm font-bold tracking-tight text-white truncate"
            >
              Hall Assistant
            </h2>
            <p className="text-[11px] text-[#CBE5D5] truncate">
              CivicSpaces Booking Guide
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onClearConversation}
            disabled={!canClear}
            aria-label="Clear conversation"
            title="Clear conversation"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer motion-safe:transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hall Assistant"
            title="Close"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer motion-safe:transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Message History */}
      <div
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#FAF8F4]"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <span className="sr-only">
                {isUser ? 'You said:' : 'Hall Assistant said:'}
              </span>
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                  isUser
                    ? 'bg-[#1A3B2B] text-white rounded-br-sm'
                    : 'bg-white text-[#1C1917] border border-[#E5DFD5] rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                {msg.links && msg.links.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-[#E5DFD5] flex flex-wrap gap-1.5">
                    {msg.links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={onClose}
                        className="inline-flex items-center gap-1 rounded-md bg-[#EBF3EE] px-2.5 py-1 text-xs font-semibold text-[#1A3B2B] hover:bg-[#D9EBDF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] motion-safe:transition-colors"
                      >
                        <span>{link.label}</span>
                        <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isReplying && (
          <div className="flex items-start" aria-label="Hall Assistant is typing">
            <div className="rounded-2xl rounded-bl-sm bg-white border border-[#E5DFD5] px-3.5 py-3 inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1A3B2B]/65 motion-safe:animate-bounce" />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#1A3B2B]/65 motion-safe:animate-bounce"
                style={{ animationDelay: '150ms' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#1A3B2B]/65 motion-safe:animate-bounce"
                style={{ animationDelay: '300ms' }}
              />
              <span className="sr-only">Hall Assistant is typing…</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Inline Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="px-3.5 py-2 bg-[#FEF3F2] border-t border-[#FECDCA] text-xs text-[#912018] flex items-center justify-between gap-2 shrink-0"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-[#B42318] shrink-0" aria-hidden="true" />
            <span className="truncate">{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={onDismissError}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Suggested Questions */}
      <div className="px-3.5 py-2.5 bg-[#F3EFE8] border-t border-[#E5DFD5] shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4D4841] mb-2">
          <Sparkles className="w-3 h-3 text-[#A8431F]" aria-hidden="true" />
          <span>Suggested questions</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isReplying}
              onClick={() => onSendMessage(item.label)}
              className="text-left rounded-full border border-[#CDC5B7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1917] hover:border-[#1A3B2B] hover:bg-[#EBF3EE] hover:text-[#1A3B2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] disabled:opacity-50 cursor-pointer motion-safe:transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Message Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white border-t border-[#E5DFD5] flex items-end gap-2 shrink-0"
      >
        <label htmlFor={`${panelId}-input`} className="sr-only">
          Ask Hall Assistant a question (Enter to send, Shift+Enter for new line)
        </label>
        <textarea
          ref={inputRef}
          id={`${panelId}-input`}
          rows={1}
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleTextareaKeyDown}
          placeholder="Ask a question… (Enter to send)"
          maxLength={400}
          className="flex-1 min-w-0 max-h-24 resize-none rounded-lg border border-[#CDC5B7] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#615B52] focus:outline-none focus:border-[#1A3B2B] focus:ring-2 focus:ring-[#1A3B2B]/20"
        />
        <button
          type="submit"
          disabled={!inputValue.trim() || isReplying}
          aria-label="Send message"
          className="w-9 h-9 rounded-lg bg-[#1A3B2B] text-white inline-flex items-center justify-center shrink-0 hover:bg-[#132B20] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] cursor-pointer motion-safe:transition-colors"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
