PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS local_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  age_band TEXT NOT NULL,
  guardian_policy_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  author TEXT NOT NULL,
  body_ciphertext TEXT NOT NULL,
  created_at TEXT NOT NULL,
  delivery_state TEXT NOT NULL CHECK (delivery_state IN ('local', 'queued', 'synced', 'failed'))
);

CREATE INDEX IF NOT EXISTS local_messages_conversation_created_idx
ON local_messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS local_journal (
  id TEXT PRIMARY KEY,
  title_ciphertext TEXT NOT NULL,
  body_ciphertext TEXT NOT NULL,
  mood TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_outbox (
  id TEXT PRIMARY KEY,
  stream_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  ciphertext TEXT,
  public_payload_json TEXT,
  signature TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sync_outbox_retry_idx
ON sync_outbox (next_retry_at, created_at);

CREATE TABLE IF NOT EXISTS sync_cursors (
  stream_id TEXT PRIMARY KEY,
  cursor TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_media (
  content_hash TEXT PRIMARY KEY,
  relative_path TEXT NOT NULL,
  encrypted_size INTEGER NOT NULL,
  mime_class TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_accessed_at TEXT NOT NULL,
  orphaned_at TEXT
);

CREATE TABLE IF NOT EXISTS cached_reports (
  id TEXT PRIMARY KEY,
  moderation_ciphertext TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  submitted_at TEXT
);
