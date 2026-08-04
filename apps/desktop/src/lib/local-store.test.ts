import assert from "node:assert/strict";
import test from "node:test";

import { initializeLocalCrypto } from "./local-crypto";
import {
  MAX_ACTIVE_GOALS,
  completeLocalGoal,
  consumeLocalStoreRecoveryNotice,
  listLocalMessages,
  listLocalJournalEntries,
  listLocalGoals,
  queueLocalMessage,
  saveLocalGoal,
  setLocalGoalPaused,
  type LocalGoal,
} from "./local-store";

class MemoryStorage {
  private values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, "window", {
  value: {},
  configurable: true,
});
Object.defineProperty(globalThis, "localStorage", {
  value: storage,
  configurable: true,
});
Object.defineProperty(globalThis, "sessionStorage", {
  value: new MemoryStorage(),
  configurable: true,
});

function goal(index: number, overrides: Partial<LocalGoal> = {}): LocalGoal {
  const now = "2026-07-30T08:00:00.000Z";
  return {
    id: `goal-${index.toString().padStart(4, "0")}`,
    title: `Goal ${index}`,
    notes: "",
    type: "count",
    cadence: "daily",
    weekdays: [1, 2, 3, 4, 5],
    targetCount: 3,
    currentCount: 0,
    dueDate: null,
    status: "active",
    streak: 0,
    bestStreak: 0,
    createdAt: now,
    updatedAt: now,
    completions: [],
    ...overrides,
  };
}

test.beforeEach(async () => {
  storage.clear();
  (globalThis.sessionStorage as unknown as MemoryStorage).clear();
  await initializeLocalCrypto("browser-preview-only");
  consumeLocalStoreRecoveryNotice();
});

test("the local store enforces the five-active-goal invariant including resume", async () => {
  for (let index = 0; index < MAX_ACTIVE_GOALS; index += 1) {
    await saveLocalGoal(goal(index));
  }
  await assert.rejects(saveLocalGoal(goal(99)), /Only 5 goals can be active/);

  await setLocalGoalPaused("goal-0000", true);
  await saveLocalGoal(goal(99));
  await assert.rejects(setLocalGoalPaused("goal-0000", false), /Only 5 goals can be active/);
  assert.equal((await listLocalGoals()).filter((candidate) => candidate.status === "active").length, 5);
});

test("goal completions record only the applied increment and do not inflate same-day streaks", async () => {
  await saveLocalGoal(goal(1, { currentCount: 2, streak: 4, bestStreak: 4 }));
  const completed = await completeLocalGoal("goal-0001", 50);
  assert.equal(completed?.currentCount, 3);
  assert.equal(completed?.completions[0]?.increment, 1);
  assert.equal(completed?.streak, 5);
});

test("multiple target-count updates on one day count as one streak day", async () => {
  await saveLocalGoal(goal(2, { targetCount: 4 }));
  const first = await completeLocalGoal("goal-0002", 1);
  const second = await completeLocalGoal("goal-0002", 1);
  assert.equal(first?.streak, 1);
  assert.equal(second?.streak, 1);
  assert.equal(second?.completions.length, 2);
});

test("invalid selected-day goals fail before persistence", async () => {
  await assert.rejects(
    saveLocalGoal(goal(1, { cadence: "weekdays", weekdays: [] })),
    /Selected-day goals/,
  );
  assert.deepEqual(await listLocalGoals(), []);
});

test("a corrupt fallback list is quarantined instead of being silently discarded", async () => {
  localStorage.setItem("sparkypals.local.journal", "{broken-json");
  assert.deepEqual(await listLocalJournalEntries(), []);
  const recoveryKeys = Array.from(
    { length: localStorage.length },
    (_, index) => localStorage.key(index),
  ).filter((key): key is string => Boolean(key?.startsWith("sparkypals.local.journal.recovery.")));
  assert.equal(recoveryKeys.length, 1);
  assert.equal(localStorage.getItem(recoveryKeys[0]), "{broken-json");
  assert.match(consumeLocalStoreRecoveryNotice() ?? "", /recovery copy/);
});

test("local conversation history is encrypted, scoped, and idempotent", async () => {
  const message = {
    id: "00000000-0000-4000-8000-000000000001",
    conversationId: "direct:relationship-a",
    author: "Ava",
    body: "A peer-only hello",
    createdAt: "2026-08-02T01:00:00.000Z",
    deliveryState: "synced" as const,
  };
  await queueLocalMessage(message);
  await queueLocalMessage(message);
  await queueLocalMessage({ ...message, id: "00000000-0000-4000-8000-000000000002", conversationId: "direct:relationship-b" });
  assert.deepEqual(await listLocalMessages(message.conversationId), [message]);
  assert.doesNotMatch(localStorage.getItem("sparkypals.local.messages") ?? "", /A peer-only hello/);
});
