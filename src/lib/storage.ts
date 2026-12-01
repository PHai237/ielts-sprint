import { z } from 'zod';
import type { DiagnosisCode } from './scoring';
import { EXAM, type Level, type ScoredSkill } from './vstep';

/**
 * All progress lives in this browser (localStorage). Nothing is sent anywhere.
 * The whole state can be exported/imported as JSON (with a schema version) from Cài đặt.
 *
 * VSTEP Sprint uses its own storage key. The previous IELTS Sprint progress stays untouched under LEGACY_KEY (it is never
 * merged into VSTEP statistics); only name, theme, explanation language and vocabulary box levels are carried over once.
 * `band` fields in attempts/mocks hold a VSTEP score on the 0–10 scale (name kept for storage compatibility).
 */
export const STATE_VERSION = 1;
export const APP_ID = 'vstep-sprint';
const KEY = 'vstep-sprint:v1';
export const LEGACY_KEY = 'ielts-sprint:v1';

export type Skill = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocab' | 'grammar';

export interface Settings {
  name: string;
  /** required output level (graduation standard); B1 = bậc 3 is the assumed default */
  level: Level;
  /** practice target score, 0–10 */
  targetScore: number;
  /** optional per-skill minimum scores if the school has its own rule */
  minSkill: Partial<Record<ScoredSkill, number>>;
  examDate: string; // YYYY-MM-DD, Asia/Ho_Chi_Minh
  /** first study day of the quick plan (YYYY-MM-DD); recomputed when the exam date changes */
  planStart?: string;
  examTime: string; // HH:mm
  dailyMinutes: number;
  theme: 'light' | 'dark' | 'system';
  explainLang: 'vi' | 'en';
}

export interface Attempt {
  id: string;
  skill: Skill;
  refId: string;
  title: string;
  mode: 'practice' | 'mock' | 'diagnostic' | 'retry';
  at: number;
  correct: number;
  total: number;
  /** question type → [correct, total] */
  byType: Record<string, [number, number]>;
  band?: number;
}

export interface Mistake {
  id: string; // question id
  skill: Skill;
  qtype: string;
  refId: string; // passage / part / grammar point / vocab id
  prompt: string;
  given: string;
  correct: string[];
  diagnoses: DiagnosisCode[];
  explanation?: string;
  /** Vietnamese explanation snapshot (AI-assisted), when the question had one */
  explanationVi?: string;
  count: number;
  firstAt: number;
  lastAt: number;
  status: 'open' | 'fixed';
}

export interface InProgress {
  key: string;
  route: string;
  title: string;
  answers: Record<string, string>;
  flags: string[];
  deadline?: number;
  startedAt: number;
  extra?: Record<string, unknown>;
}

export interface WritingDraft {
  text: string;
  updatedAt: number;
  checks: Record<string, boolean>;
  secondsUsed: number;
}

export interface MockRecord {
  id: string;
  startedAt: number;
  listening?: { testId: string; raw: number; total: number; band: number | null };
  reading?: { testId: string; raw: number; total: number; band: number | null };
  writing?: { band: number; note?: string };
  speaking?: { band: number; note?: string };
}

export interface State {
  version: number;
  onboarded: boolean;
  settings: Settings;
  attempts: Attempt[];
  mistakes: Record<string, Mistake>;
  inProgress: Record<string, InProgress>;
  writing: Record<string, WritingDraft>;
  vocab: Record<string, { box: number; due: number }>;
  planDone: Record<string, boolean>;
  mocks: MockRecord[];
  highlights: Record<string, { pid: string; start: number; end: number }[]>;
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  level: 'B1',
  targetScore: 5.5,
  minSkill: {},
  examDate: '2026-12-06',
  examTime: '08:00',
  dailyMinutes: 210,
  theme: 'system',
  explainLang: 'vi',
};

export const emptyState = (): State => ({
  version: STATE_VERSION,
  onboarded: false,
  settings: { ...DEFAULT_SETTINGS },
  attempts: [],
  mistakes: {},
  inProgress: {},
  writing: {},
  vocab: {},
  planDone: {},
  mocks: [],
  highlights: {},
});

const finite = z.number().finite();
const band = finite.min(0).max(10).multipleOf(0.5);
const skill = z.enum(['listening', 'reading', 'writing', 'speaking', 'vocab', 'grammar']);
const strings = z.record(z.string(), z.string());
const checks = z.record(z.string(), z.boolean());
const SettingsFile = z.object({
  name: z.string(), level: z.enum(['B1', 'B2', 'C1']),
  planStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  targetScore: band, minSkill: z.partialRecord(z.enum(['listening', 'reading', 'writing', 'speaking']), band),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }),
  examTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  dailyMinutes: finite.int().min(60).max(1440),
  theme: z.enum(['light', 'dark', 'system']), explainLang: z.enum(['vi', 'en']),
}).partial();
const resultFile = (full: number) => z.object({ testId: z.string(), raw: finite.int().min(0).max(40), total: finite.int().positive(), band: band.nullable() })
  .refine((v) => v.raw <= v.total && (v.total === full || v.band === null));
const StateFile = z.object({
  app: z.literal(APP_ID),
  version: z.number().int(),
  exportedAt: z.string(),
  state: z.object({
    version: finite.int(), onboarded: z.boolean().optional(), settings: SettingsFile,
    attempts: z.array(z.object({
      id: z.string(), skill, refId: z.string(), title: z.string(), mode: z.enum(['practice', 'mock', 'diagnostic', 'retry']),
      at: finite, correct: finite.int().nonnegative(), total: finite.int().nonnegative(),
      byType: z.record(z.string(), z.tuple([finite.int().nonnegative(), finite.int().nonnegative()])), band: band.optional(),
    }).refine((v) => v.correct <= v.total && (v.band === undefined || (v.skill === 'listening' && v.total === EXAM.listening.questions) || (v.skill === 'reading' && v.total === EXAM.reading.questions)))),
    mistakes: z.record(z.string(), z.object({
      id: z.string(), skill, qtype: z.string(), refId: z.string(), prompt: z.string(), given: z.string(), correct: z.array(z.string()),
      diagnoses: z.array(z.enum(['empty', 'over_limit', 'plural', 'spelling', 'article', 'number_format', 'wrong_choice', 'wrong'])),
      explanation: z.string().optional(), explanationVi: z.string().optional(), count: finite.int().nonnegative(), firstAt: finite, lastAt: finite, status: z.enum(['open', 'fixed']),
    })),
    inProgress: z.record(z.string(), z.object({ key: z.string(), route: z.string(), title: z.string(), answers: strings, flags: z.array(z.string()), deadline: finite.optional(), startedAt: finite, extra: z.record(z.string(), z.unknown()).optional() })).optional(),
    writing: z.record(z.string(), z.object({ text: z.string(), updatedAt: finite, checks, secondsUsed: finite.nonnegative() })).optional(),
    vocab: z.record(z.string(), z.object({ box: finite.int().min(0).max(5), due: finite })).optional(),
    planDone: checks.optional(),
    mocks: z.array(z.object({ id: z.string(), startedAt: finite, listening: resultFile(EXAM.listening.questions).optional(),
      reading: resultFile(EXAM.reading.questions).optional(),
      writing: z.object({ band, note: z.string().optional() }).optional(), speaking: z.object({ band, note: z.string().optional() }).optional(),
    })).optional(),
    highlights: z.record(z.string(), z.array(z.object({ pid: z.string(), start: finite.int().nonnegative(), end: finite.int().nonnegative() }))).optional(),
  }),
});

/** Merge a possibly-partial or older object into a complete state. */
export function migrate(raw: unknown): State {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<State>;
  return {
    ...base,
    ...r,
    version: STATE_VERSION,
    settings: { ...base.settings, ...(r.settings ?? {}), minSkill: { ...((r.settings as Partial<Settings> | undefined)?.minSkill ?? {}) } },
    attempts: Array.isArray(r.attempts) ? r.attempts : [],
    mistakes: r.mistakes ?? {},
    inProgress: r.inProgress ?? {},
    writing: r.writing ?? {},
    vocab: r.vocab ?? {},
    planDone: r.planDone ?? {},
    mocks: Array.isArray(r.mocks) ? r.mocks : [],
    highlights: r.highlights ?? {},
  };
}

export function exportState(s: State): string {
  return JSON.stringify({ app: APP_ID, version: STATE_VERSION, exportedAt: new Date().toISOString(), state: s }, null, 2);
}

export function parseImport(text: string): State {
  if (text.length > 5_000_000) throw new Error('File tiến độ quá lớn (tối đa 5 MB).');
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('File không phải JSON hợp lệ.'); }
  const r = StateFile.safeParse(json);
  if (!r.success) throw new Error(json && typeof json === 'object' && (json as { app?: unknown }).app === 'ielts-sprint' ? 'Đây là file tiến độ của IELTS Sprint cũ. VSTEP Sprint không nhập dữ liệu IELTS để tránh trộn thống kê.' : 'File không đúng định dạng xuất của VSTEP Sprint.');
  if (r.data.version > STATE_VERSION) throw new Error('File được tạo bởi phiên bản mới hơn của ứng dụng.');
  return migrate({ ...r.data.state, onboarded: true });
}

/* ------------------------------------------------------------------ store */
type Listener = () => void;
const listeners = new Set<Listener>();
let state: State = load();

interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
function storage(): StorageLike | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

/**
 * First run after the IELTS → VSTEP conversion: take over only what is not an IELTS result (name, theme, explanation language,
 * vocabulary boxes). Attempts, mistakes, writing drafts and mock results are NOT imported; the old key stays as a backup.
 */
export function carryOverFromLegacy(legacyRaw: string): State {
  const base = emptyState();
  try {
    const old = JSON.parse(legacyRaw) as Partial<State> & { settings?: Partial<Settings> };
    return {
      ...base,
      settings: {
        ...base.settings,
        name: typeof old.settings?.name === 'string' ? old.settings.name : '',
        ...(old.settings?.theme === 'light' || old.settings?.theme === 'dark' || old.settings?.theme === 'system' ? { theme: old.settings.theme } : {}),
        ...(old.settings?.explainLang === 'en' || old.settings?.explainLang === 'vi' ? { explainLang: old.settings.explainLang } : {}),
      },
      vocab: old.vocab && typeof old.vocab === 'object' ? old.vocab : {},
    };
  } catch {
    return base;
  }
}

/** Raw IELTS Sprint progress still stored on this device (for the backup download), or null. */
export function legacyBackup(): string | null {
  try { return storage()?.getItem(LEGACY_KEY) ?? null; } catch { return null; }
}

function load(): State {
  const s = storage();
  if (!s) return emptyState();
  try {
    const raw = s.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
    const legacy = s.getItem(LEGACY_KEY);
    return legacy ? carryOverFromLegacy(legacy) : emptyState();
  } catch {
    return emptyState();
  }
}

let saveError: string | null = null;
function persist() {
  const s = storage();
  if (!s) return;
  try { s.setItem(KEY, JSON.stringify(state)); saveError = null; } catch (e) { saveError = e instanceof Error ? e.message : 'Không lưu được'; }
}
export const lastSaveError = () => saveError;

export function getState(): State { return state; }
export function subscribe(l: Listener): () => void { listeners.add(l); return () => { listeners.delete(l); }; }
export function setState(update: (s: State) => State) {
  state = update(state);
  persist();
  listeners.forEach((l) => l());
}
export function replaceState(next: State) { setState(() => next); }
export function resetState() { setState(() => emptyState()); }
/** For tests: reload from storage. */
export function reloadFromStorage() { state = load(); listeners.forEach((l) => l()); }

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
