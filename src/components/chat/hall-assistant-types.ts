export interface ChatActionLink {
  label: string;
  href: string;
}

export interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  links?: ChatActionLink[];
  timestamp: string;
}

export interface SuggestedQuestion {
  id: string;
  label: string;
}

export const WELCOME_MESSAGE_TEXT =
  'Hello! I can help you find halls, check availability, and understand the booking process.';

export const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  { id: 'book', label: 'How do I book a hall?' },
  { id: 'availability', label: 'Check hall availability' },
  { id: 'halls', label: 'View available halls' },
  { id: 'status', label: 'How do I check my booking status?' },
];
