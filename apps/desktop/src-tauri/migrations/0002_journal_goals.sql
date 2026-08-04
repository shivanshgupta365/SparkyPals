ALTER TABLE local_journal ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE local_journal ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE local_journal ADD COLUMN deleted_at TEXT;

UPDATE local_journal
SET created_at = updated_at
WHERE created_at = '';

CREATE INDEX IF NOT EXISTS local_journal_visible_updated_idx
ON local_journal (deleted_at, favorite, updated_at);

CREATE TABLE IF NOT EXISTS local_goals (
  id TEXT PRIMARY KEY,
  title_ciphertext TEXT NOT NULL,
  notes_ciphertext TEXT NOT NULL,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('habit', 'count', 'milestone')),
  cadence TEXT NOT NULL CHECK (cadence IN ('daily', 'weekdays')),
  weekdays_json TEXT NOT NULL,
  target_count INTEGER NOT NULL CHECK (target_count > 0),
  current_count INTEGER NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  due_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS local_goals_status_updated_idx
ON local_goals (status, updated_at);

CREATE TABLE IF NOT EXISTS local_goal_completions (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL,
  payload_ciphertext TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (goal_id) REFERENCES local_goals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS local_goal_completions_goal_created_idx
ON local_goal_completions (goal_id, created_at);
