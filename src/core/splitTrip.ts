/**
 * "Traveling Together — Split the Trip": smart group split, room allocation and installments.
 *
 * 1. The admin enters the trip's base price (EGP) for a unit and dates.
 * 2. Guests enter the group: how many Families, Couples, Singles and Children.
 * 3. The unit's rooms each have a tier (Master > Standard > Small). The system suggests who
 *    sleeps where; guests can change it. A room shared by two or more parties becomes a
 *    Shared Bedroom and its weight is split between them.
 * 4. Each party's share = base price x (party points / all points), where
 *    party points = sum over its rooms of tier weight x its headcount share of that room.
 */
import type { Room, RoomTier } from './types';

export type PartyType = 'family' | 'couple' | 'single';

export interface GroupBreakdown {
  families: number;
  couples: number;
  singles: number;
  children: number;
}

export interface Party {
  id: string;
  type: PartyType;
  adults: number;
  children: number;
}

/** Room tier weights. Master is dearer, Small is cheaper. Change in one place. */
export const TIER_WEIGHT: Record<RoomTier, number> = { master: 1.35, standard: 1, small: 0.8 };
/** A child counts as half an adult when a room is shared. */
export const CHILD_WEIGHT = 0.5;
/** Adults per party type. */
const ADULTS: Record<PartyType, number> = { family: 2, couple: 2, single: 1 };

/** Builds parties from the breakdown. Children join families first, then couples, then singles. */
export function buildParties(g: GroupBreakdown): Party[] {
  const parties: Party[] = [];
  const add = (type: PartyType, n: number) => {
    for (let i = 0; i < Math.max(0, Math.floor(n)); i++) parties.push({ id: `${type}-${i + 1}`, type, adults: ADULTS[type], children: 0 });
  };
  add('family', g.families);
  add('couple', g.couples);
  add('single', g.singles);
  const hosts = parties.filter((p) => p.type === 'family').length ? parties.filter((p) => p.type === 'family') : parties;
  for (let c = 0; c < Math.max(0, Math.floor(g.children)) && hosts.length; c++) hosts[c % hosts.length].children++;
  return parties;
}

export const headcount = (p: Party) => p.adults + p.children * CHILD_WEIGHT;
const people = (p: Party) => p.adults + p.children;

/** Default rooms for a unit when the property has none listed. */
export function defaultRooms(bedrooms: number): Room[] {
  return Array.from({ length: Math.max(1, bedrooms) }, (_, i) => ({
    id: `room-${i + 1}`,
    tier: i === 0 ? 'master' : bedrooms >= 3 && i === bedrooms - 1 ? 'small' : 'standard',
    sleeps: i === 0 ? 3 : 2,
  }));
}

/** partyId -> roomId */
export type Assignment = Record<string, string>;

/**
 * Suggests rooms: biggest parties take the best private rooms; when parties outnumber rooms,
 * singles share the remaining room with the most free space.
 */
export function suggestAssignment(parties: Party[], rooms: Room[]): Assignment {
  const order = [...parties].sort((a, b) => people(b) - people(a) || (a.type === 'family' ? -1 : 1));
  const byTier = [...rooms].sort((a, b) => TIER_WEIGHT[b.tier] - TIER_WEIGHT[a.tier] || b.sleeps - a.sleeps);
  const used = new Map<string, number>();
  const out: Assignment = {};
  for (const p of order) {
    const empty = byTier.find((r) => !used.has(r.id) && r.sleeps >= people(p)) ?? byTier.find((r) => !used.has(r.id));
    const room = empty ?? [...byTier].sort((a, b) => a.sleeps - (used.get(a.id) ?? 0) - (b.sleeps - (used.get(b.id) ?? 0))).pop()!;
    out[p.id] = room.id;
    used.set(room.id, (used.get(room.id) ?? 0) + people(p));
  }
  return out;
}

export interface PartyShare {
  partyId: string;
  type: PartyType;
  roomId: string;
  roomTier: RoomTier;
  shared: boolean;
  points: number;
  amount: number;
}

export interface SplitResult {
  basePrice: number;
  shares: PartyShare[];
  /** Rooms over capacity (people > sleeps). */
  overfull: string[];
}

export function splitTrip(basePrice: number, parties: Party[], rooms: Room[], assignment: Assignment): SplitResult {
  const roomOf = (id: string) => rooms.find((r) => r.id === id) ?? rooms[0];
  const inRoom = new Map<string, Party[]>();
  for (const p of parties) {
    const r = roomOf(assignment[p.id]);
    inRoom.set(r.id, [...(inRoom.get(r.id) ?? []), p]);
  }
  const shares: PartyShare[] = parties.map((p) => {
    const r = roomOf(assignment[p.id]);
    const mates = inRoom.get(r.id)!;
    const total = mates.reduce((s, m) => s + headcount(m), 0);
    return { partyId: p.id, type: p.type, roomId: r.id, roomTier: r.tier, shared: mates.length > 1, points: (TIER_WEIGHT[r.tier] * headcount(p)) / total, amount: 0 };
  });
  const sum = shares.reduce((s, x) => s + x.points, 0) || 1;
  let allocated = 0;
  shares.forEach((s) => {
    s.amount = Math.floor((basePrice * s.points) / sum / 10 + 1e-9) * 10;
    allocated += s.amount;
  });
  // Rounding remainder goes to the party with the most points, so shares add up to the base price exactly.
  if (shares.length) shares.reduce((a, b) => (b.points > a.points ? b : a)).amount += basePrice - allocated;
  const overfull = [...inRoom.entries()].filter(([id, ps]) => ps.reduce((s, p) => s + people(p), 0) > roomOf(id).sleeps).map(([id]) => id);
  return { basePrice, shares, overfull };
}

/** Equal monthly installments, before any gateway (valU) fees or interest. */
export const installment = (amount: number, months: number) => Math.ceil(amount / Math.max(1, months) / 10) * 10;
export const INSTALLMENT_MONTHS = [3, 6, 9, 12] as const;
