/**
 * API client for the ShipBots dashboard backend. When signed in (a Bearer token
 * is set) it calls the real API; otherwise it falls back to in-memory fixtures.
 */

import { API_BASE_URL, DEMO_TOKEN, FORCE_MOCK } from '@/config';
import { readCache } from './cache';
import { MOCK_CLIENTS, MOCK_DELIVERIES, MOCK_INDEX, MOCK_RECENTLY_DELIVERED, MOCK_TASKS } from './mock';
import type { ClientDetail, ClientDoc, ClientIndexEntry, DeliveryEvent, OnboardingInfo, OnboardingStep, StickyNote, Task, TaskBoardInfo } from './types';
/* eslint-disable @typescript-eslint/no-explicit-any */

export class AuthError extends Error {
  constructor() {
    super('unauthorized');
    this.name = 'AuthError';
  }
}

let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}
/** The current Bearer token (for requests outside this module, e.g. uploads). */
export function getAuthToken() {
  return authToken;
}
let currentUser: string | null = null;
export function setCurrentUser(email: string | null) {
  currentUser = email ? email.toLowerCase() : null;
}
export function getCurrentUser() {
  return currentUser;
}
/** True in demo mode (signed in with the demo code) or when FORCE_MOCK is on:
 *  every API call is answered from fixtures and nothing hits the network.
 *  Never true just because the token hasn't loaded yet — that used to return
 *  mock data on cold start and cache it (the "few clients" bug); without a
 *  token a real fetch 401s → AuthError and the cache stays untouched. */
export function isMockMode() {
  return FORCE_MOCK || authToken === DEMO_TOKEN;
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
  });
  if (res.status === 401 || res.status === 403) throw new AuthError();
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

async function apiPatch(path: string, body: unknown): Promise<void> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (res.status === 401 || res.status === 403) throw new AuthError();
  if (!res.ok) throw new Error(`PATCH ${path} → ${res.status}`);
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
    body: JSON.stringify(body),
  });
  if (res.status === 401 || res.status === 403) throw new AuthError();
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

async function apiPut(path: string, body: unknown): Promise<void> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
    body: JSON.stringify(body),
  });
  if (res.status === 401 || res.status === 403) throw new AuthError();
  if (!res.ok) throw new Error(`PUT ${path} → ${res.status}`);
}

const SEARCH_FIELDS: (keyof ClientIndexEntry)[] = [
  'name', 'legalEntity', 'contactName', 'contactEmail', 'contactPhone', 'warehouse',
];
function matchScore(entry: ClientIndexEntry, q: string): number {
  const query = q.trim().toLowerCase();
  if (!query) return 1;
  let best = 0;
  for (const field of SEARCH_FIELDS) {
    const v = String(entry[field] ?? '').toLowerCase();
    if (!v) continue;
    if (v === query) best = Math.max(best, 100);
    else if (v.startsWith(query)) best = Math.max(best, 70);
    else if (v.includes(query)) best = Math.max(best, 40);
  }
  return best;
}

/** The full client index (cached on-device by the Clients screen). */
export async function fetchClientIndex(): Promise<ClientIndexEntry[]> {
  return isMockMode() ? MOCK_INDEX : apiGet<ClientIndexEntry[]>('/api/clients/search-index');
}

/** Rank + filter an already-loaded index by a query (runs locally = instant). */
export function filterClients(index: ClientIndexEntry[], query: string): ClientIndexEntry[] {
  if (!query.trim()) return [...index].sort((a, b) => a.name.localeCompare(b.name));
  return index
    .map(e => ({ e, s: matchScore(e, query) }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name))
    .map(x => x.e);
}

function normalizeClient(c: Record<string, any>): ClientDetail {
  // Keep every string field (keys match the web ClientInfo names, which the
  // field registry reads directly). Non-strings (flags, nested objects) skipped.
  const out: ClientDetail = { id: String(c.id ?? ''), name: String(c.name ?? '') };
  for (const [k, v] of Object.entries(c)) if (typeof v === 'string') out[k] = v;
  return out;
}

export async function getClient(id: string): Promise<ClientDetail | null> {
  if (isMockMode()) return MOCK_CLIENTS.find(c => c.id === id) ?? null;
  const raw = await apiGet<Record<string, any>>(`/api/client/${id}?surface=customer-service`);
  return normalizeClient(raw);
}

// ─── Sticky notes ────────────────────────────────────────────────────────────
export async function getStickyNotes(id: string): Promise<StickyNote[]> {
  if (isMockMode()) return [];
  const data = await apiGet<{ notes: StickyNote[] }>(`/api/client/${id}/sticky-notes`);
  return data.notes ?? [];
}
export async function addStickyNote(id: string, text: string, color: string): Promise<StickyNote> {
  if (isMockMode()) return { id: Math.random().toString(36).slice(2, 10), text, color, createdAt: new Date().toISOString() };
  const data = await apiPost<{ note: StickyNote }>(`/api/client/${id}/sticky-notes`, { text, color });
  return data.note;
}
export async function saveStickyNotes(id: string, notes: StickyNote[]): Promise<void> {
  if (isMockMode()) return;
  await apiPut(`/api/client/${id}/sticky-notes`, { notes });
}

// ─── Dropdown / status options + agents (cached for the session) ─────────────
let optionsCache: Record<string, string[]> | null = null;
export async function fetchColumnOptions(): Promise<Record<string, string[]>> {
  if (isMockMode()) return {};
  if (!optionsCache) optionsCache = await apiGet<Record<string, string[]>>('/api/client/column-options');
  return optionsCache;
}
let agentsCache: string[] | null = null;
export async function fetchAgents(): Promise<string[]> {
  if (isMockMode()) return [];
  if (!agentsCache) {
    const raw = await apiGet<any[]>('/api/client/agents');
    agentsCache = (raw ?? [])
      .map(a => (typeof a === 'string' ? a : a?.email ?? a?.value ?? a?.label ?? ''))
      .filter(Boolean);
  }
  return agentsCache;
}

// ─── Documents ───────────────────────────────────────────────────────────────
export async function fetchClientDocs(id: string): Promise<ClientDoc[]> {
  if (isMockMode()) return [];
  const [files, links] = await Promise.all([
    apiGet<any[]>(`/api/client/${id}/section-files/all`).catch(() => []),
    apiGet<any[]>(`/api/documents/${id}`).catch(() => []),
  ]);
  const f: ClientDoc[] = (files ?? []).map(x => ({
    name: x.name, url: x.url, category: x.category || 'documents',
    assetId: x.assetId != null ? String(x.assetId) : undefined, kind: 'file',
  }));
  const l: ClientDoc[] = (links ?? []).map(x => ({ name: x.name, url: x.url, category: x.category || 'documents', kind: 'link' }));
  return [...f, ...l].filter(d => d.name && d.url);
}

// ─── Delivery Timeline (from onboarding items) ───────────────────────────────
// Mirror the web onboarding "New Client Delivery Timeline" predicate exactly
// (components/onboarding-home.tsx) so mobile shows the same clients: exclude
// terminal statuses (exact match) + the "Inventory never arrived" GROUP +
// anything whose inventoryDelivered text reads received, and require an ISO date.
const TERMINAL_STATUSES = new Set(['completed', 'abandoned', 'n/a', 'zap error', 'inventory never arrived']);
const INVENTORY_NEVER_ARRIVED_GROUP = 'group_mks0npxe';
const RECEIVED_TEXT = /^(yes|received|delivered|arrived|complete)/i;
function isTerminalDelivery(i: any): boolean {
  return (
    TERMINAL_STATUSES.has(String(i.status || '').trim().toLowerCase()) ||
    i.groupId === INVENTORY_NEVER_ARRIVED_GROUP
  );
}
function inventoryReceived(i: any): boolean {
  if (i.deliveredDate) return true;
  return RECEIVED_TEXT.test(String(i.inventoryDelivered || '').trim());
}
export async function fetchDeliveries(): Promise<DeliveryEvent[]> {
  if (isMockMode()) return MOCK_DELIVERIES;
  // Note: the endpoint returns { items, alerts }, not a bare array.
  const data = await apiGet<{ items: any[] }>('/api/onboarding-items');
  return (data.items ?? [])
    .filter(
      i =>
        !isTerminalDelivery(i) &&
        !inventoryReceived(i) &&
        /^\d{4}-\d{2}-\d{2}/.test(String(i.estimatedDeliveryDate || '')),
    )
    .map(i => ({
      id: String(i.id),
      clientId: i.clientBoardItemId ? String(i.clientBoardItemId) : undefined,
      name: i.name ?? i.clientBoardItemName ?? '',
      date: String(i.estimatedDeliveryDate).slice(0, 10),
      delivered: false,
      method: i.deliveryMethod || '',
      qty: i.deliveryQty || '',
      warehouse: i.warehouse || '',
      subWarehouse: i.subWarehouse || '',
      agentEmail: i.supportAgentEmail || '',
    }))
    .filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.date))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Inventory that HAS arrived — the inverse of the upcoming timeline. Keyed and
 *  sorted by the actual delivered date (newest first) so the calendar's
 *  "Recently delivered" view can show the last N. Excludes the "never arrived"
 *  group and anything without a real delivered date. */
export async function fetchRecentlyDelivered(): Promise<DeliveryEvent[]> {
  if (isMockMode()) return MOCK_RECENTLY_DELIVERED;
  const data = await apiGet<{ items: any[] }>('/api/onboarding-items');
  return (data.items ?? [])
    .filter(
      i =>
        i.groupId !== INVENTORY_NEVER_ARRIVED_GROUP &&
        /^\d{4}-\d{2}-\d{2}/.test(String(i.deliveredDate || '')),
    )
    .map(i => ({
      id: String(i.id),
      clientId: i.clientBoardItemId ? String(i.clientBoardItemId) : undefined,
      name: i.name ?? i.clientBoardItemName ?? '',
      date: String(i.deliveredDate).slice(0, 10),
      delivered: true,
      method: i.deliveryMethod || '',
      qty: i.deliveryQty || '',
      warehouse: i.warehouse || '',
      subWarehouse: i.subWarehouse || '',
      agentEmail: i.supportAgentEmail || '',
    }))
    .sort((a, b) => b.date.localeCompare(a.date)); // most recently delivered first
}

// ─── Onboarding checklist (from the client's onboarding item) ────────────────
export function stepState(value: string, invert?: boolean): OnboardingStep['state'] {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return 'pending';
  if (/^(n\/?a|not connecting|no store)/.test(v)) return 'na';
  if (invert) return v === 'no' ? 'done' : 'pending'; // e.g. "Tech Demo Required": No = handled
  if (/^(done|yes|complete|completed|sent|signed|received|delivered)/.test(v)) return 'done';
  return 'pending';
}

/** Recompute the checklist % the same way the server does — round(done /
 *  applicable), where "applicable" excludes N/A steps. Kept in sync with
 *  lib/monday.ts so an optimistic update matches the eventual server value. */
export function onboardingProgress(steps: OnboardingStep[]): number {
  const applicable = steps.filter(s => s.state !== 'na');
  if (applicable.length === 0) return 0;
  const done = applicable.filter(s => s.state === 'done').length;
  return Math.round((done / applicable.length) * 100);
}
export async function fetchClientOnboarding(clientBoardItemId: string): Promise<OnboardingInfo | null> {
  if (isMockMode()) return null;
  const data = await apiGet<{ items: any[] }>('/api/onboarding-items');
  const item = (data.items ?? []).find(i => String(i.clientBoardItemId ?? '') === String(clientBoardItemId));
  if (!item) return null;
  const steps: OnboardingStep[] = (item.checklist ?? [])
    .filter((s: any) => s && s.label)
    .map((s: any) => ({
      label: String(s.label),
      columnId: String(s.id ?? ''),
      value: String(s.value ?? ''),
      options: Array.isArray(s.options) ? s.options.map(String) : [],
      invertLogic: !!s.invertLogic,
      state: stepState(s.value, s.invertLogic),
    }));
  return {
    onboardingItemId: String(item.id ?? ''),
    progress: Math.max(0, Math.min(100, Number(item.progress ?? 0))),
    steps,
  };
}

/** Save one onboarding-board checklist status. Payment lives on the Clients
 *  board, so route that one column to the client PATCH instead. */
export async function updateOnboardingField(onboardingItemId: string, columnId: string, value: string): Promise<void> {
  if (isMockMode()) return;
  await apiPatch(`/api/onboarding/${onboardingItemId}`, { columnId, value });
}

/** Save one client field to Monday (columnId comes from EDITABLE_FIELDS). */
export async function updateClientField(id: string, columnId: string, value: string, valueType = 'text'): Promise<void> {
  if (isMockMode()) return; // no-op in mock mode
  await apiPatch(`/api/client/${id}`, { columnId, value, valueType });
}

export async function getTasks(): Promise<Task[]> {
  if (isMockMode()) return MOCK_TASKS;
  const raw = await apiGet<any[]>('/api/subitems');
  const me = currentUser;
  return (raw ?? [])
    .filter(s => !me || (Array.isArray(s.assigneeEmails) && s.assigneeEmails.some((x: string) => String(x).toLowerCase() === me)))
    .map(s => ({
      id: String(s.id),
      name: s.name ?? '',
      status: s.status ?? '',
      dueDate: s.dueDate ?? '',
      clientName: s.parentItemName ?? '',
      notes: s.notes ?? '',
    }));
}

let taskBoardInfoCache: TaskBoardInfo | null = null;
export async function fetchTaskBoardInfo(): Promise<TaskBoardInfo> {
  if (isMockMode()) {
    return { boardId: null, statusColumnId: null, statusOptions: ['Not Started', 'Working on it', 'Done'], dateColumnId: null, notesColumnId: null };
  }
  if (!taskBoardInfoCache) taskBoardInfoCache = await apiGet<TaskBoardInfo>('/api/subitems/board-info');
  return taskBoardInfoCache;
}

export interface TaskPatch {
  boardId: string;
  name?: string;
  status?: string;
  statusColumnId?: string;
  dueDate?: string;
  dateColumnId?: string;
  notes?: string;
  notesColumnId?: string;
}
export async function updateTask(id: string, patch: TaskPatch): Promise<void> {
  if (isMockMode()) return;
  await apiPatch(`/api/subitems/${id}`, patch);
}

/** Mark a task complete by setting its status to the board's "done"-like option.
 *  Returns the label applied (so the UI can reflect it), or null in mock mode. */
export async function completeTask(id: string): Promise<string | null> {
  if (isMockMode()) return 'Done';
  const info = await fetchTaskBoardInfo();
  if (!info.boardId || !info.statusColumnId) throw new Error('Task board not configured');
  const done = (info.statusOptions ?? []).find(o => /(done|complete|finished)/i.test(o)) ?? 'Done';
  await updateTask(id, { boardId: info.boardId, statusColumnId: info.statusColumnId, status: done });
  return done;
}

/** Resolve a client's Clients-board id from its name (for task → client link). */
export async function findClientIdByName(name: string): Promise<string | null> {
  const target = name.trim().toLowerCase();
  if (!target) return null;
  let index = (await readCache<ClientIndexEntry[]>('client-index'))?.value ?? null;
  if (!index) {
    try { index = await fetchClientIndex(); } catch { index = []; }
  }
  const hit = (index ?? []).find(c => c.name.trim().toLowerCase() === target);
  return hit ? hit.id : null;
}
