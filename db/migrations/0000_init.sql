CREATE TABLE IF NOT EXISTS app_state (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  email_verified_at timestamptz,
  handle text NOT NULL UNIQUE,
  name text NOT NULL,
  age_band text NOT NULL,
  avatar_initials text NOT NULL,
  avatar_color text NOT NULL,
  presence text NOT NULL,
  current_status text NOT NULL,
  streak_days integer NOT NULL,
  kindness_score integer NOT NULL,
  funny_score integer NOT NULL,
  activity_score integer NOT NULL,
  joined_at timestamptz NOT NULL,
  is_admin boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  user_agent text,
  ip_address text
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS friends (
  user_id text NOT NULL,
  friend_user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, friend_user_id)
);

CREATE TABLE IF NOT EXISTS friend_requests (
  id text PRIMARY KEY,
  from_user_id text NOT NULL,
  to_user_id text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL,
  responded_at timestamptz
);

CREATE TABLE IF NOT EXISTS groups (
  id text PRIMARY KEY,
  owner_user_id text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id text NOT NULL,
  user_id text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS threads (
  id text PRIMARY KEY,
  kind text NOT NULL,
  key text NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_threads_key ON threads(key);

CREATE TABLE IF NOT EXISTS messages (
  id text PRIMARY KEY,
  thread_id text NOT NULL,
  sender_user_id text NOT NULL,
  body text NOT NULL,
  reply_to_message_id text,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_thread_id ON messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id text NOT NULL,
  emoji text NOT NULL,
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, emoji, user_id)
);

CREATE TABLE IF NOT EXISTS safety_blocks (
  id text PRIMARY KEY,
  source_user_id text NOT NULL,
  target_user_id text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS safety_mutes (
  id text PRIMARY KEY,
  source_user_id text NOT NULL,
  target_user_id text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS safety_reports (
  id text PRIMARY KEY,
  reporter_id text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  reason text NOT NULL,
  details text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  mood text NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_journal_entries_user_id ON journal_entries(user_id);

CREATE TABLE IF NOT EXISTS journal_reflections (
  id text PRIMARY KEY,
  entry_id text NOT NULL,
  user_id text NOT NULL,
  tone text NOT NULL,
  summary text NOT NULL,
  prompt text NOT NULL,
  created_at timestamptz NOT NULL,
  model text,
  provider text,
  latency_ms integer,
  token_usage integer,
  is_fallback boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS jobs (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  type text NOT NULL,
  status text NOT NULL,
  payload jsonb NOT NULL,
  result jsonb,
  error text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_type_status ON jobs(type, status);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  email text NOT NULL,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user_id ON email_verification_tokens(user_id);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  email text NOT NULL,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
