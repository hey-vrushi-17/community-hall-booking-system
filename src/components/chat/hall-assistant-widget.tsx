'use client';

import * as React from 'react';
import { MessageSquare, X } from 'lucide-react';
import {
  createChatMessage,
  createWelcomeMessage,
  generateHallAssistantReply,
} from '@/lib/chat/hall-assistant-engine';
import { HallAssistantPanel } from './hall-assistant-panel';
import { ChatMessage } from './hall-assistant-types';

const DUPLICATE_COOLDOWN_MS = 1500;

export function HallAssistantWidget() {
  const panelId = React.useId();
  const launcherRef = React.useRef<HTMLButtonElement>(null);
  const inFlightRef = React.useRef(false);
  const lastSubmissionRef = React.useRef<{ text: string; at: number } | null>(null);

  const [isOpen, setIsOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState('');
  const [isReplying, setIsReplying] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);

  const handleClose = React.useCallback(() => {
    setIsOpen(false);
    window.setTimeout(() => {
      launcherRef.current?.focus();
    }, 0);
  }, []);

  const handleClearConversation = React.useCallback(() => {
    if (inFlightRef.current) return;
    setMessages([createWelcomeMessage()]);
    setErrorMessage(null);
    setInputValue('');
    lastSubmissionRef.current = null;
  }, []);

  const handleSendMessage = React.useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || inFlightRef.current) return;

    const now = Date.now();
    if (
      lastSubmissionRef.current &&
      lastSubmissionRef.current.text.toLowerCase() === trimmed.toLowerCase() &&
      now - lastSubmissionRef.current.at < DUPLICATE_COOLDOWN_MS
    ) {
      return;
    }

    inFlightRef.current = true;
    lastSubmissionRef.current = { text: trimmed, at: now };
    setErrorMessage(null);
    setMessages((prev) => [...prev, createChatMessage('user', trimmed)]);
    setInputValue('');
    setIsReplying(true);

    try {
      const reply = await generateHallAssistantReply(trimmed);
      setMessages((prev) => [
        ...prev,
        createChatMessage('assistant', reply.text, { links: reply.links }),
      ]);
    } catch {
      setErrorMessage('Unable to process that message right now. Please try again.');
    } finally {
      inFlightRef.current = false;
      setIsReplying(false);
    }
  }, []);

  return (
    <>
      <HallAssistantPanel
        isOpen={isOpen}
        onClose={handleClose}
        onClearConversation={handleClearConversation}
        messages={messages}
        inputValue={inputValue}
        onInputChange={(val) => {
          setInputValue(val);
          if (errorMessage) setErrorMessage(null);
        }}
        onSendMessage={handleSendMessage}
        isReplying={isReplying}
        errorMessage={errorMessage}
        onDismissError={() => setErrorMessage(null)}
        panelId={panelId}
      />

      <button
        ref={launcherRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={isOpen ? 'Close Hall Assistant chat' : 'Open Hall Assistant chat'}
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#1A3B2B] px-4 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-white/20 hover:bg-[#132B20] active:bg-[#0E2017] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] cursor-pointer motion-safe:transition-colors"
      >
        {isOpen ? (
          <>
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Close</span>
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4 shrink-0 text-[#9DD4AE]" aria-hidden="true" />
            <span className="hidden sm:inline">Hall Assistant</span>
          </>
        )}
      </button>
    </>
  );
}
