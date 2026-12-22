import { BookingStatus } from '@/types';

export interface ChatActionLink {
  label: string;
  href: string;
}

export interface AssistantHallCard {
  id: string;
  slug: string;
  name: string;
  capacity: number;
  location: string;
  neighborhood?: string;
  amenities?: string[];
  detailsHref: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  recommendationScore?: number;
  recommendationReasons?: string[];
  availabilityLabel?: string;
  estimatedTotalInr?: number | null;
}

export interface AssistantBookingCard {
  id: string;
  referenceNumber: string;
  hallName: string;
  eventName: string;
  date: string;
  timeRange: string;
  status: BookingStatus;
}

export interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  links?: ChatActionLink[];
  halls?: AssistantHallCard[];
  bookings?: AssistantBookingCard[];
  datePickerHall?: AssistantHallCard;
  timestamp: string;
}

export interface SuggestedQuestion {
  id: string;
  label: string;
}

export const WELCOME_MESSAGE_TEXT =
  'Hello! I can help you find halls, check availability, and understand the booking process.';

export const DEFAULT_SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  { id: 'recommend', label: 'Recommend a hall for my event' },
  { id: 'book', label: 'How do I book a hall?' },
  { id: 'availability', label: 'Check hall availability' },
  { id: 'halls', label: 'View available halls' },
  { id: 'status', label: 'How do I check my booking status?' },
];
