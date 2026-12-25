/**
 * Storage port. ONE source of truth for pricing, availability and bookings.
 * The API server and the in-browser fallback both use a Store; swap MemoryStore for a real
 * database adapter (Postgres, D1, Firestore...) by implementing this interface.
 */
import type { Booking, NotifyRequest, Property } from './types';
import { activePromotions, DEFAULT_AUTO_REWARDS, type AutoRewardsConfig } from './promotions/autoRewards';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  at: string;
}

export interface ChatSession {
  id: string;
  locale: string;
  channel: 'web' | 'whatsapp-inapp';
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  /**
   * Full Claude API conversation (content blocks incl. thinking and tool calls), append-only so
   * replayed thinking stays valid. Server-side only; never sent to browsers.
   */
  apiMessages?: unknown[];
}

export interface SplitTripConfig {
  propertyId: string;
  checkIn: string;
  checkOut: string;
  /** Entered by the admin. */
  basePrice: number;
  updatedAt: string;
}

export type ChangeEvent =
  | { type: 'property.updated'; propertyId: string; fields: string[] }
  | { type: 'availability.updated'; propertyId: string }
  | { type: 'rates.updated'; propertyId: string }
  | { type: 'booking.created'; ref: string; propertyId: string }
  | { type: 'booking.confirmed'; ref: string; propertyId: string }
  | { type: 'booking.cancelled'; ref: string; propertyId: string }
  | { type: 'promotions.updated' };

export interface Store {
  listProperties(): Promise<Property[]>;
  getProperty(id: string): Promise<Property | null>;
  saveProperty(p: Property): Promise<void>;
  listBookings(): Promise<Booking[]>;
  getBooking(ref: string): Promise<Booking | null>;
  saveBooking(b: Booking): Promise<void>;
  getPromotions(): Promise<AutoRewardsConfig>;
  savePromotions(c: AutoRewardsConfig): Promise<void>;
  listNotify(): Promise<NotifyRequest[]>;
  saveNotify(n: NotifyRequest): Promise<void>;
  getChat(id: string): Promise<ChatSession | null>;
  saveChat(s: ChatSession): Promise<void>;
  listChats(): Promise<ChatSession[]>;
  getSplitTrip(propertyId: string): Promise<SplitTripConfig | null>;
  saveSplitTrip(c: SplitTripConfig): Promise<void>;
  /** Fired after every write, so webhooks / channel managers / clients sync at once. */
  onChange(fn: (e: ChangeEvent) => void): () => void;
  emit(e: ChangeEvent): void;
}

export class MemoryStore implements Store {
  protected props = new Map<string, Property>();
  protected bookings = new Map<string, Booking>();
  protected notify = new Map<string, NotifyRequest>();
  protected chats = new Map<string, ChatSession>();
  protected splits = new Map<string, SplitTripConfig>();
  protected promotions: AutoRewardsConfig = structuredClone(DEFAULT_AUTO_REWARDS);
  private listeners = new Set<(e: ChangeEvent) => void>();

  constructor(seed: Property[] = []) {
    seed.forEach((p) => this.props.set(p.id, p));
  }
  async listProperties() { return [...this.props.values()]; }
  async getProperty(id: string) { return this.props.get(id) ?? null; }
  async saveProperty(p: Property) { this.props.set(p.id, p); }
  async listBookings() { return [...this.bookings.values()]; }
  async getBooking(ref: string) { return this.bookings.get(ref) ?? null; }
  async saveBooking(b: Booking) { this.bookings.set(b.ref, b); }
  async getPromotions() { return activePromotions(this.promotions); }
  async savePromotions(c: AutoRewardsConfig) { this.promotions = activePromotions(c); }
  async listNotify() { return [...this.notify.values()]; }
  async saveNotify(n: NotifyRequest) { this.notify.set(n.id, n); }
  async getChat(id: string) { return this.chats.get(id) ?? null; }
  async saveChat(s: ChatSession) { this.chats.set(s.id, s); }
  async listChats() { return [...this.chats.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)); }
  async getSplitTrip(propertyId: string) { return this.splits.get(propertyId) ?? null; }
  async saveSplitTrip(c: SplitTripConfig) { this.splits.set(c.propertyId, c); }
  onChange(fn: (e: ChangeEvent) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  emit(e: ChangeEvent) { this.listeners.forEach((fn) => { try { fn(e); } catch { /* a bad listener never breaks a write */ } }); }
}
