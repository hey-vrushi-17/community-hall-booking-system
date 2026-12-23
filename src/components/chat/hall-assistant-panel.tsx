'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  CalendarSearch,
  MapPin,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getAppTodayDateString } from '@/lib/utils/timezone';
import { useLanguage } from '@/lib/i18n/language-context';
import {
  AssistantHallCard,
  ChatMessage,
  SuggestedQuestion,
} from './hall-assistant-types';

export interface HallAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onClearConversation: () => void;
  onBookHall: (hall: AssistantHallCard) => void;
  onCheckAvailability: (hall: AssistantHallCard, date?: string) => void;
  suggestedQuestions: SuggestedQuestion[];
  messages: ChatMessage[];
  inputValue: string;
  onInputChange: (value: string) => void;
  onSendMessage: (text: string) => void;
  isReplying: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  panelId: string;
}

function InlineDatePicker({
  hall,
  disabled,
  onSelectDate,
}: {
  hall: AssistantHallCard;
  disabled: boolean;
  onSelectDate: (hall: AssistantHallCard, date: string) => void;
}) {
  const today = React.useMemo(() => getAppTodayDateString(), []);
  const [dateValue, setDateValue] = React.useState(hall.date || today);
  const inputId = React.useId();

  return (
    <div className="mt-2.5 pt-2.5 border-t border-[#E5DFD5] flex flex-wrap items-center gap-2">
      <label htmlFor={inputId} className="sr-only">
        Select date to check availability for {hall.name}
      </label>
      <div className="relative flex-1 min-w-[140px]">
        <Calendar
          className="w-3.5 h-3.5 text-[#615B52] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="date"
          min={today}
          value={dateValue}
          onChange={(e) => setDateValue(e.target.value)}
          disabled={disabled}
          className="w-full rounded-md border border-[#CDC5B7] bg-[#FAF8F4] pl-8 pr-2 py-1.5 text-xs text-[#1C1917] focus:outline-none focus:border-[#1A3B2B] focus:ring-2 focus:ring-[#1A3B2B]/20"
        />
      </div>
      <button
        type="button"
        disabled={!dateValue || disabled}
        onClick={() => onSelectDate(hall, dateValue)}
        className="inline-flex items-center gap-1 rounded-md bg-[#18283E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#101C2D] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18283E] cursor-pointer motion-safe:transition-colors"
      >
        <span>Check date</span>
      </button>
    </div>
  );
}

export function HallAssistantPanel({
  isOpen,
  onClose,
  onClearConversation,
  onBookHall,
  onCheckAvailability,
  suggestedQuestions,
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
  const { t } = useLanguage();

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

  const getSuggestedLabel = (item: SuggestedQuestion) => {
    if (item.id === 'recommend') return t('assistantSuggestRecommend');
    if (item.id === 'book') return t('assistantSuggestBook');
    if (item.id === 'availability') return t('assistantSuggestAvail');
    if (item.id === 'halls') return t('assistantSuggestHalls');
    if (item.id === 'status') return t('assistantSuggestStatus');
    return item.label;
  };

  return (
    <section
      id={panelId}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${panelId}-title`}
      className="fixed inset-0 w-full h-[100dvh] z-50 sm:inset-auto sm:bottom-20 sm:right-6 sm:z-40 sm:w-[420px] sm:h-auto sm:max-h-[min(78vh,620px)] flex flex-col rounded-none sm:rounded-2xl bg-[#FAF8F4] border-0 sm:border sm:border-[#CDC5B7] shadow-2xl overflow-hidden motion-safe:transition-opacity motion-safe:duration-150"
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
              {t('assistantTitle')}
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
            className="inline-flex items-center gap-1 px-2 h-8 rounded-lg text-xs font-medium text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer motion-safe:transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hall Assistant"
            title="Close (Esc)"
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
                className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                  isUser
                    ? 'bg-[#1A3B2B] text-white rounded-br-sm'
                    : 'bg-white text-[#1C1917] border border-[#E5DFD5] rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">
                  {msg.id === 'assistant-welcome' ? t('assistantWelcome') : msg.text}
                </p>

                {/* Inline Date Picker when availability needs a date */}
                {msg.datePickerHall && (
                  <InlineDatePicker
                    hall={msg.datePickerHall}
                    disabled={isReplying}
                    onSelectDate={onCheckAvailability}
                  />
                )}

                {/* Hall Result Cards */}
                {msg.halls && msg.halls.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {msg.halls.map((hall) => (
                      <div
                        key={hall.id}
                        className="rounded-xl border border-[#E5DFD5] bg-[#FAF8F4] p-3 space-y-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-bold text-[#1C1917]">
                              {hall.name}
                            </div>
                            {typeof hall.recommendationScore === 'number' && (
                              <span className="shrink-0 rounded bg-[#EBF3EE] border border-[#CDE3D5] px-1.5 py-0.5 text-[10px] font-bold text-[#1A3B2B]">
                                {hall.recommendationScore}/100 Match
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#4D4841]">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#1A3B2B]" aria-hidden="true" />
                              {hall.capacity} guests
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#A8431F]" aria-hidden="true" />
                              {hall.location}
                            </span>
                            {typeof hall.estimatedTotalInr === 'number' && (
                              <span className="font-semibold text-[#18283E]">
                                Est. ₹{hall.estimatedTotalInr.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>

                          {hall.availabilityLabel && (
                            <p className="text-[11px] font-medium text-[#1A3B2B]">
                              {hall.availabilityLabel}
                            </p>
                          )}

                          {hall.recommendationReasons && hall.recommendationReasons.length > 0 && (
                            <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] text-[#4D4841]">
                              {hall.recommendationReasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                          )}

                          {hall.amenities && hall.amenities.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {hall.amenities.slice(0, 3).map((amenity) => (
                                <span
                                  key={amenity}
                                  className="inline-block rounded bg-white border border-[#E5DFD5] px-1.5 py-0.5 text-[10px] font-medium text-[#4D4841]"
                                >
                                  {amenity}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <Link
                            href={hall.detailsHref}
                            onClick={onClose}
                            className="inline-flex items-center gap-1 rounded-md border border-[#CDC5B7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C1917] hover:bg-[#F3EFE8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] motion-safe:transition-colors"
                          >
                            <span>View Hall</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            disabled={isReplying}
                            onClick={() => onCheckAvailability(hall, hall.date)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#18283E]/25 bg-[#EDF3FA] px-2.5 py-1 text-[11px] font-semibold text-[#18283E] hover:bg-[#DCE7F5] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18283E] cursor-pointer motion-safe:transition-colors"
                          >
                            <CalendarSearch className="w-3 h-3" aria-hidden="true" />
                            <span>Check Availability</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onBookHall(hall)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1A3B2B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#132B20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] cursor-pointer motion-safe:transition-colors"
                          >
                            <CalendarPlus className="w-3 h-3" aria-hidden="true" />
                            <span>Book this hall</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Signed-in User Booking Status Cards */}
                {msg.bookings && msg.bookings.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {msg.bookings.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-xl border border-[#E5DFD5] bg-[#FAF8F4] p-2.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-[#1C1917]">
                            {b.hallName}
                          </span>
                          <Badge status={b.status} />
                        </div>
                        <div className="text-[11px] text-[#4D4841]">
                          <div>
                            {b.date} • {b.timeRange}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <span className="font-mono text-[10px] text-[#615B52]">
                              Ref: {b.referenceNumber}
                            </span>
                            <Link
                              href={`/track?ref=${encodeURIComponent(b.referenceNumber)}`}
                              onClick={onClose}
                              className="text-[11px] font-semibold text-[#1A3B2B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] rounded-xs"
                            >
                              Track →
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Action Links */}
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
            className="font-semibold underline shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Context-Aware Suggested Questions */}
      <div className="px-3.5 py-2.5 bg-[#F3EFE8] border-t border-[#E5DFD5] shrink-0">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4D4841] mb-2">
          <Sparkles className="w-3 h-3 text-[#A8431F]" aria-hidden="true" />
          <span>{t('assistantSuggested')}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {suggestedQuestions.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isReplying}
              onClick={() => onSendMessage(item.label)}
              className="text-left rounded-full border border-[#CDC5B7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1917] hover:border-[#1A3B2B] hover:bg-[#EBF3EE] hover:text-[#1A3B2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] disabled:opacity-50 cursor-pointer motion-safe:transition-colors"
            >
              {getSuggestedLabel(item)}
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
          placeholder={t('assistantPlaceholder')}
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
