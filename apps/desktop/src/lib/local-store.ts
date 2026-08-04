import type { LocalVaultStatus } from "@sparkypals/contracts";

import { decryptLocalText, encryptLocalText } from "./local-crypto";

export interface LocalMessage {
  id: string;
  conversationId: string;
  author: string;
  body: string;
  createdAt: string;
  deliveryState: "local" | "queued" | "synced" | "failed";
}

export type JournalMood = "Curious" | "Calm" | "Happy" | "Proud" | "Thoughtful";

export interface LocalJournalEntry {
  id: string;
  title: string;
  body: string;
  mood: JournalMood;
  createdAt: string;
  updatedAt: string;
  favorite: boolean;
  deletedAt: string | null;
}

export type LocalGoalType = "habit" | "count" | "milestone";
export type LocalGoalStatus = "active" | "paused" | "completed" | "archived";

export interface LocalGoalCompletion {
  id: string;
  goalId: string;
  completedAt: string;
  increment: number;
}

export interface LocalGoal {
  id: string;
  title: string;
  notes: string;
  type: LocalGoalType;
  cadence: "daily" | "weekdays";
  weekdays: number[];
  targetCount: number;
  currentCount: number;
  dueDate: string | null;
  status: LocalGoalStatus;
  streak: number;
  bestStreak: number;
  createdAt: string;
  updatedAt: string;
  completions: LocalGoalCompletion[];
}

export interface PersonalProgressSummary {
  activeGoals: number;
  completedGoals: number;
  totalCheckIns: number;
  bestStreak: number;
}

interface StoredJournalEntry extends Omit<LocalJournalEntry, "title" | "body"> {
  title: string;
  body: string;
}

interface StoredGoal extends Omit<LocalGoal, "title" | "notes" | "completions"> {
  title: string;
  notes: string;
}

const FALLBACK_MESSAGES = "sparkypals.local.messages";
const FALLBACK_JOURNAL = "sparkypals.local.journal";
const FALLBACK_GOALS = "sparkypals.local.goals";
const FALLBACK_GOAL_COMPLETIONS = "sparkypals.local.goal-completions";
const JOURNAL_TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_ACTIVE_GOALS = 5;
let recoveryNotice: string | null = null;

function recordRecoveryNotice(kind: "journal" | "goal", count: number) {
  if (count <= 0) return;
  const label = count === 1 ? "record" : "records";
  recoveryNotice = `${count} older ${kind} ${label} could not be opened. They were left untouched so they can be recovered later.`;
}

async function decodeAvailable<T, U>(
  records: T[],
  decode: (record: T) => Promise<U>,
  kind: "journal" | "goal",
) {
  const results = await Promise.allSettled(records.map(decode));
  const decoded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  recordRecoveryNotice(kind, results.length - decoded.length);
  return decoded;
}

export function consumeLocalStoreRecoveryNotice() {
  const notice = recoveryNotice;
  recoveryNotice = null;
  return notice;
}

function inTauri() {
  return "__TAURI_INTERNALS__" in window;
}

function readFallback<T>(key: string): T[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("Local records must be an array.");
    return parsed as T[];
  } catch {
    const recoveryKey = `${key}.recovery.${Date.now()}`;
    localStorage.setItem(recoveryKey, raw);
    if (key === FALLBACK_JOURNAL || key === FALLBACK_GOALS || key === FALLBACK_GOAL_COMPLETIONS) {
      recoveryNotice = "A damaged local record list could not be opened. An untouched recovery copy was kept on this device.";
    }
    return [];
  }
}

function writeFallback<T>(key: string, records: T[]) {
  localStorage.setItem(key, JSON.stringify(records));
}

async function loadDatabase() {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const db = await Database.load("sqlite:sparkypals.db");
  await db.execute(`
    CREATE TABLE IF NOT EXISTS local_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      author TEXT NOT NULL,
      body_ciphertext TEXT NOT NULL,
      created_at TEXT NOT NULL,
      delivery_state TEXT NOT NULL
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS local_journal (
      id TEXT PRIMARY KEY,
      title_ciphertext TEXT NOT NULL,
      body_ciphertext TEXT NOT NULL,
      mood TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      favorite INTEGER NOT NULL DEFAULT 0,
      deleted_at TEXT
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS local_goals (
      id TEXT PRIMARY KEY,
      title_ciphertext TEXT NOT NULL,
      notes_ciphertext TEXT NOT NULL,
      goal_type TEXT NOT NULL,
      cadence TEXT NOT NULL,
      weekdays_json TEXT NOT NULL,
      target_count INTEGER NOT NULL,
      current_count INTEGER NOT NULL,
      due_date TEXT,
      status TEXT NOT NULL,
      streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS local_goal_completions (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL,
      payload_ciphertext TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (goal_id) REFERENCES local_goals(id) ON DELETE CASCADE
    )
  `);
  return db;
}

export async function queueLocalMessage(message: LocalMessage) {
  const encryptedBody = await encryptLocalText(message.body);
  if (!inTauri()) {
    const current = readFallback<LocalMessage>(FALLBACK_MESSAGES);
    writeFallback(FALLBACK_MESSAGES, [...current.filter((candidate) => candidate.id !== message.id), { ...message, body: encryptedBody }]);
    return;
  }
  const db = await loadDatabase();
  await db.execute(
    `INSERT OR REPLACE INTO local_messages
      (id, conversation_id, author, body_ciphertext, created_at, delivery_state)
      VALUES ($1, $2, $3, $4, $5, $6)`,
    [message.id, message.conversationId, message.author, encryptedBody, message.createdAt, message.deliveryState],
  );
}

export async function listLocalMessages(conversationId: string): Promise<LocalMessage[]> {
  const decrypt = async (message: LocalMessage): Promise<LocalMessage> => ({
    ...message,
    body: await decryptLocalText(message.body),
  });
  if (!inTauri()) {
    const records = readFallback<LocalMessage>(FALLBACK_MESSAGES)
      .filter((message) => message.conversationId === conversationId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    const decoded = await Promise.allSettled(records.map(decrypt));
    return decoded.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  }
  const db = await loadDatabase();
  const records = await db.select<LocalMessage[]>(
    `SELECT id,
      conversation_id AS conversationId,
      author,
      body_ciphertext AS body,
      created_at AS createdAt,
      delivery_state AS deliveryState
    FROM local_messages
    WHERE conversation_id = $1
    ORDER BY created_at ASC`,
    [conversationId],
  );
  const decoded = await Promise.allSettled(records.map(decrypt));
  return decoded.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
}

export async function updateLocalMessageDelivery(id: string, deliveryState: LocalMessage["deliveryState"]) {
  if (!inTauri()) {
    const current = readFallback<LocalMessage>(FALLBACK_MESSAGES);
    writeFallback(FALLBACK_MESSAGES, current.map((message) => message.id === id ? { ...message, deliveryState } : message));
    return;
  }
  const db = await loadDatabase();
  await db.execute("UPDATE local_messages SET delivery_state = $1 WHERE id = $2", [deliveryState, id]);
}

async function decodeJournal(record: {
  id: string;
  title: string;
  body: string;
  mood?: string;
  createdAt?: string;
  updatedAt?: string;
  favorite?: boolean | number;
  deletedAt?: string | null;
}): Promise<LocalJournalEntry> {
  const updatedAt = record.updatedAt || new Date().toISOString();
  return {
    id: record.id,
    title: await decryptLocalText(record.title),
    body: await decryptLocalText(record.body),
    mood: (record.mood || "Curious") as JournalMood,
    createdAt: record.createdAt || updatedAt,
    updatedAt,
    favorite: Boolean(record.favorite),
    deletedAt: record.deletedAt || null,
  };
}

export async function listLocalJournalEntries(options: { includeDeleted?: boolean } = {}) {
  const includeDeleted = options.includeDeleted ?? false;
  const trashCutoff = new Date(Date.now() - JOURNAL_TRASH_RETENTION_MS).toISOString();
  let entries: LocalJournalEntry[];

  if (!inTauri()) {
    const current = readFallback<StoredJournalEntry>(FALLBACK_JOURNAL);
    const records = current.filter((record) => !record.deletedAt || record.deletedAt > trashCutoff);
    if (records.length !== current.length) writeFallback(FALLBACK_JOURNAL, records);
    entries = await decodeAvailable(records, decodeJournal, "journal");
  } else {
    const db = await loadDatabase();
    await db.execute(
      "DELETE FROM local_journal WHERE deleted_at IS NOT NULL AND deleted_at <= $1",
      [trashCutoff],
    );
    const records = await db.select<Array<{
      id: string;
      title_ciphertext: string;
      body_ciphertext: string;
      mood: string;
      created_at: string;
      updated_at: string;
      favorite: number;
      deleted_at: string | null;
    }>>(
      `SELECT id, title_ciphertext, body_ciphertext, mood, created_at, updated_at, favorite, deleted_at
       FROM local_journal
       ORDER BY favorite DESC, updated_at DESC`,
    );
    entries = await decodeAvailable(
      records,
      (record) => decodeJournal({
        id: record.id,
        title: record.title_ciphertext,
        body: record.body_ciphertext,
        mood: record.mood,
        createdAt: record.created_at,
        updatedAt: record.updated_at,
        favorite: record.favorite,
        deletedAt: record.deleted_at,
      }),
      "journal",
    );
  }

  return entries
    .filter((entry) => includeDeleted || !entry.deletedAt)
    .sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export async function saveLocalJournal(entry: LocalJournalEntry) {
  const now = new Date().toISOString();
  const normalized = {
    ...entry,
    title: entry.title.trim() || "Untitled thought",
    createdAt: entry.createdAt || now,
    updatedAt: now,
  };
  const [encryptedTitle, encryptedBody] = await Promise.all([
    encryptLocalText(normalized.title),
    encryptLocalText(normalized.body),
  ]);

  if (!inTauri()) {
    const current = readFallback<StoredJournalEntry>(FALLBACK_JOURNAL);
    const stored: StoredJournalEntry = {
      ...normalized,
      title: encryptedTitle,
      body: encryptedBody,
    };
    writeFallback(FALLBACK_JOURNAL, [...current.filter((candidate) => candidate.id !== entry.id), stored]);
    return normalized;
  }

  const db = await loadDatabase();
  await db.execute(
    `INSERT OR REPLACE INTO local_journal
      (id, title_ciphertext, body_ciphertext, mood, created_at, updated_at, favorite, deleted_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      normalized.id,
      encryptedTitle,
      encryptedBody,
      normalized.mood,
      normalized.createdAt,
      normalized.updatedAt,
      normalized.favorite ? 1 : 0,
      normalized.deletedAt,
    ],
  );
  return normalized;
}

async function updateJournalEntry(id: string, update: (entry: LocalJournalEntry) => LocalJournalEntry) {
  const entries = await listLocalJournalEntries({ includeDeleted: true });
  const entry = entries.find((candidate) => candidate.id === id);
  if (!entry) return null;
  return saveLocalJournal(update(entry));
}

export function setLocalJournalFavorite(id: string, favorite: boolean) {
  return updateJournalEntry(id, (entry) => ({ ...entry, favorite }));
}

export function softDeleteLocalJournal(id: string) {
  return updateJournalEntry(id, (entry) => ({ ...entry, deletedAt: new Date().toISOString() }));
}

export function restoreLocalJournal(id: string) {
  return updateJournalEntry(id, (entry) => ({ ...entry, deletedAt: null }));
}

export async function permanentlyDeleteLocalJournal(id: string) {
  if (!inTauri()) {
    writeFallback(
      FALLBACK_JOURNAL,
      readFallback<StoredJournalEntry>(FALLBACK_JOURNAL).filter((entry) => entry.id !== id),
    );
    return;
  }
  const db = await loadDatabase();
  await db.execute("DELETE FROM local_journal WHERE id = $1", [id]);
}

async function decodeCompletion(record: { payload: string }): Promise<LocalGoalCompletion> {
  return JSON.parse(await decryptLocalText(record.payload)) as LocalGoalCompletion;
}

export async function listLocalGoals(options: { includeArchived?: boolean } = {}) {
  const includeArchived = options.includeArchived ?? true;
  let goals: LocalGoal[];
  let completions: LocalGoalCompletion[];

  if (!inTauri()) {
    const goalRecords = readFallback<StoredGoal>(FALLBACK_GOALS);
    const completionRecords = readFallback<{ payload: string }>(FALLBACK_GOAL_COMPLETIONS);
    completions = await decodeAvailable(completionRecords, decodeCompletion, "goal");
    goals = await decodeAvailable(
      goalRecords,
      async (record) => ({
        ...record,
        title: await decryptLocalText(record.title),
        notes: await decryptLocalText(record.notes),
        completions: completions.filter((completion) => completion.goalId === record.id),
      }),
      "goal",
    );
  } else {
    const db = await loadDatabase();
    const [goalRecords, completionRecords] = await Promise.all([
      db.select<Array<{
        id: string;
        title_ciphertext: string;
        notes_ciphertext: string;
        goal_type: LocalGoalType;
        cadence: "daily" | "weekdays";
        weekdays_json: string;
        target_count: number;
        current_count: number;
        due_date: string | null;
        status: LocalGoalStatus;
        streak: number;
        best_streak: number;
        created_at: string;
        updated_at: string;
      }>>("SELECT * FROM local_goals ORDER BY updated_at DESC"),
      db.select<Array<{ payload_ciphertext: string }>>(
        "SELECT payload_ciphertext FROM local_goal_completions ORDER BY created_at DESC",
      ),
    ]);
    completions = await decodeAvailable(
      completionRecords,
      (record) => decodeCompletion({ payload: record.payload_ciphertext }),
      "goal",
    );
    goals = await decodeAvailable(
      goalRecords,
      async (record) => ({
        id: record.id,
        title: await decryptLocalText(record.title_ciphertext),
        notes: await decryptLocalText(record.notes_ciphertext),
        type: record.goal_type,
        cadence: record.cadence,
        weekdays: JSON.parse(record.weekdays_json) as number[],
        targetCount: Number(record.target_count),
        currentCount: Number(record.current_count),
        dueDate: record.due_date,
        status: record.status,
        streak: Number(record.streak),
        bestStreak: Number(record.best_streak),
        createdAt: record.created_at,
        updatedAt: record.updated_at,
        completions: completions.filter((completion) => completion.goalId === record.id),
      }),
      "goal",
    );
  }

  return goals.filter((goal) => includeArchived || goal.status !== "archived");
}

export async function saveLocalGoal(goal: LocalGoal) {
  const now = new Date().toISOString();
  if (
    goal.cadence === "weekdays"
    && (
      goal.weekdays.length === 0
      || new Set(goal.weekdays).size !== goal.weekdays.length
      || goal.weekdays.some((weekday) => !Number.isInteger(weekday) || weekday < 0 || weekday > 6)
    )
  ) {
    throw new Error("Selected-day goals need unique weekdays between 0 and 6.");
  }
  if (goal.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(goal.dueDate)) {
    throw new Error("Goal due dates must use YYYY-MM-DD.");
  }
  const targetCount = Math.max(1, Math.round(goal.targetCount));
  const normalized: LocalGoal = {
    ...goal,
    title: (goal.title.trim() || "My new goal").slice(0, 80),
    notes: goal.notes.slice(0, 1000),
    weekdays: [...new Set(goal.weekdays)].sort((left, right) => left - right),
    targetCount,
    currentCount: Math.min(targetCount, Math.max(0, Math.round(goal.currentCount))),
    createdAt: goal.createdAt || now,
    updatedAt: now,
  };
  if (normalized.status === "active") {
    if (!inTauri()) {
      const activeOtherGoals = readFallback<StoredGoal>(FALLBACK_GOALS).filter(
        (candidate) => candidate.id !== normalized.id && candidate.status === "active",
      ).length;
      if (activeOtherGoals >= MAX_ACTIVE_GOALS) {
        throw new Error(`Only ${MAX_ACTIVE_GOALS} goals can be active at once.`);
      }
    } else {
      const db = await loadDatabase();
      const active = await db.select<Array<{ count: number }>>(
        "SELECT COUNT(*) AS count FROM local_goals WHERE status = 'active' AND id <> $1",
        [normalized.id],
      );
      if (Number(active[0]?.count ?? 0) >= MAX_ACTIVE_GOALS) {
        throw new Error(`Only ${MAX_ACTIVE_GOALS} goals can be active at once.`);
      }
    }
  }
  const [encryptedTitle, encryptedNotes] = await Promise.all([
    encryptLocalText(normalized.title),
    encryptLocalText(normalized.notes),
  ]);

  if (!inTauri()) {
    const current = readFallback<StoredGoal>(FALLBACK_GOALS);
    const stored: StoredGoal = {
      ...normalized,
      title: encryptedTitle,
      notes: encryptedNotes,
    };
    delete (stored as Partial<LocalGoal>).completions;
    writeFallback(FALLBACK_GOALS, [...current.filter((candidate) => candidate.id !== goal.id), stored]);
    return normalized;
  }

  const db = await loadDatabase();
  await db.execute(
    `INSERT INTO local_goals
      (id, title_ciphertext, notes_ciphertext, goal_type, cadence, weekdays_json, target_count,
       current_count, due_date, status, streak, best_streak, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT(id) DO UPDATE SET
        title_ciphertext = excluded.title_ciphertext,
        notes_ciphertext = excluded.notes_ciphertext,
        goal_type = excluded.goal_type,
        cadence = excluded.cadence,
        weekdays_json = excluded.weekdays_json,
        target_count = excluded.target_count,
        current_count = excluded.current_count,
        due_date = excluded.due_date,
        status = excluded.status,
        streak = excluded.streak,
        best_streak = excluded.best_streak,
        updated_at = excluded.updated_at`,
    [
      normalized.id,
      encryptedTitle,
      encryptedNotes,
      normalized.type,
      normalized.cadence,
      JSON.stringify(normalized.weekdays),
      normalized.targetCount,
      normalized.currentCount,
      normalized.dueDate,
      normalized.status,
      normalized.streak,
      normalized.bestStreak,
      normalized.createdAt,
      normalized.updatedAt,
    ],
  );
  return normalized;
}

async function saveGoalCompletion(completion: LocalGoalCompletion) {
  const payload = await encryptLocalText(JSON.stringify(completion));
  if (!inTauri()) {
    const current = readFallback<{ id: string; goalId: string; payload: string }>(FALLBACK_GOAL_COMPLETIONS);
    writeFallback(FALLBACK_GOAL_COMPLETIONS, [...current, {
      id: completion.id,
      goalId: completion.goalId,
      payload,
    }]);
    return;
  }
  const db = await loadDatabase();
  await db.execute(
    `INSERT INTO local_goal_completions (id, goal_id, payload_ciphertext, created_at)
     VALUES ($1, $2, $3, $4)`,
    [completion.id, completion.goalId, payload, completion.completedAt],
  );
}

export async function completeLocalGoal(id: string, increment = 1) {
  const goals = await listLocalGoals();
  const goal = goals.find((candidate) => candidate.id === id);
  if (!goal || goal.status !== "active") return goal ?? null;

  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  if (
    goal.type === "habit"
    && goal.completions.some((completion) => completion.completedAt.slice(0, 10) === today)
  ) {
    return goal;
  }

  const safeIncrement = Math.max(1, Math.round(increment));
  const nextCount = Math.min(goal.targetCount, goal.currentCount + safeIncrement);
  const actualIncrement = nextCount - goal.currentCount;
  if (actualIncrement <= 0) return goal;
  const completion: LocalGoalCompletion = {
    id: crypto.randomUUID(),
    goalId: id,
    completedAt: now,
    increment: actualIncrement,
  };
  const alreadyCheckedInToday = goal.completions.some(
    (completion) => completion.completedAt.slice(0, 10) === today,
  );
  const nextStreak = alreadyCheckedInToday ? goal.streak : goal.streak + 1;
  const updated: LocalGoal = {
    ...goal,
    currentCount: nextCount,
    status: goal.type !== "habit" && nextCount >= goal.targetCount ? "completed" : "active",
    streak: nextStreak,
    bestStreak: Math.max(goal.bestStreak, nextStreak),
    updatedAt: now,
    completions: [completion, ...goal.completions],
  };
  await Promise.all([saveLocalGoal(updated), saveGoalCompletion(completion)]);
  return updated;
}

async function updateGoal(id: string, update: (goal: LocalGoal) => LocalGoal) {
  const goals = await listLocalGoals();
  const goal = goals.find((candidate) => candidate.id === id);
  if (!goal) return null;
  return saveLocalGoal(update(goal));
}

export function setLocalGoalPaused(id: string, paused: boolean) {
  return updateGoal(id, (goal) => ({
    ...goal,
    status: paused ? "paused" : "active",
  }));
}

export function archiveLocalGoal(id: string) {
  return updateGoal(id, (goal) => ({ ...goal, status: "archived" }));
}

export async function getPersonalProgressSummary(): Promise<PersonalProgressSummary> {
  const goals = await listLocalGoals();
  return {
    activeGoals: goals.filter((goal) => goal.status === "active").length,
    completedGoals: goals.filter((goal) => goal.status === "completed").length,
    totalCheckIns: goals.reduce((total, goal) => total + goal.completions.length, 0),
    bestStreak: goals.reduce((best, goal) => Math.max(best, goal.bestStreak), 0),
  };
}

export async function getLocalVaultStatus(): Promise<LocalVaultStatus> {
  const quotaBytes = 5 * 1024 * 1024 * 1024;
  if (!inTauri()) {
    const usedBytes = new Blob([
      localStorage.getItem(FALLBACK_MESSAGES) ?? "",
      localStorage.getItem(FALLBACK_JOURNAL) ?? "",
      localStorage.getItem(FALLBACK_GOALS) ?? "",
      localStorage.getItem(FALLBACK_GOAL_COMPLETIONS) ?? "",
    ]).size;
    const pendingEventCount = readFallback<LocalMessage>(FALLBACK_MESSAGES)
      .filter((message) => message.deliveryState === "queued").length;
    return {
      quotaBytes,
      usedBytes,
      backupEnabled: false,
      pendingEventCount,
      lastSuccessfulSyncAt: null,
      online: navigator.onLine,
    };
  }

  const db = await loadDatabase();
  const [pending, messageBytes, journalBytes, goalBytes] = await Promise.all([
    db.select<Array<{ count: number }>>(
      `SELECT COUNT(*) as count FROM local_messages WHERE delivery_state = 'queued'`,
    ),
    db.select<Array<{ bytes: number }>>(
      `SELECT COALESCE(SUM(LENGTH(body_ciphertext)), 0) as bytes FROM local_messages`,
    ),
    db.select<Array<{ bytes: number }>>(
      `SELECT COALESCE(SUM(LENGTH(title_ciphertext) + LENGTH(body_ciphertext)), 0) as bytes FROM local_journal`,
    ),
    db.select<Array<{ bytes: number }>>(
      `SELECT COALESCE(SUM(LENGTH(title_ciphertext) + LENGTH(notes_ciphertext)), 0) as bytes FROM local_goals`,
    ),
  ]);
  return {
    quotaBytes,
    usedBytes: Number(messageBytes[0]?.bytes ?? 0)
      + Number(journalBytes[0]?.bytes ?? 0)
      + Number(goalBytes[0]?.bytes ?? 0),
    backupEnabled: false,
    pendingEventCount: Number(pending[0]?.count ?? 0),
    lastSuccessfulSyncAt: null,
    online: navigator.onLine,
  };
}
