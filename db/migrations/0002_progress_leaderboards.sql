CREATE TABLE IF NOT EXISTS leaderboard_seasons (
  id text PRIMARY KEY,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  finalized_at timestamptz,
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS leaderboard_profiles (
  user_id text PRIMARY KEY,
  approved_alias text NOT NULL,
  avatar_initials text NOT NULL,
  avatar_color text NOT NULL,
  opted_in boolean NOT NULL DEFAULT false,
  guardian_approval text NOT NULL DEFAULT 'pending',
  updated_at timestamptz NOT NULL,
  CHECK (guardian_approval IN ('not_required', 'pending', 'approved', 'denied'))
);

CREATE TABLE IF NOT EXISTS leaderboard_events (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  season_id text NOT NULL REFERENCES leaderboard_seasons(id),
  source text NOT NULL,
  points integer NOT NULL,
  club_id text,
  idempotency_key text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL,
  CHECK (source IN ('activity.completed', 'club.quest.completed', 'kindness.acknowledged')),
  CHECK (points BETWEEN 1 AND 100)
);
CREATE INDEX IF NOT EXISTS leaderboard_events_season_user_idx
  ON leaderboard_events (season_id, user_id, issued_at);

CREATE TABLE IF NOT EXISTS leaderboard_season_results (
  season_id text NOT NULL REFERENCES leaderboard_seasons(id),
  user_id text NOT NULL,
  rank integer NOT NULL,
  score integer NOT NULL,
  level text NOT NULL,
  badges jsonb NOT NULL DEFAULT '[]'::jsonb,
  finalized_at timestamptz NOT NULL,
  PRIMARY KEY (season_id, user_id),
  CHECK (rank > 0),
  CHECK (score >= 0),
  CHECK (level IN ('Seed', 'Spark', 'Comet', 'Nova'))
);
CREATE INDEX IF NOT EXISTS leaderboard_results_season_rank_idx
  ON leaderboard_season_results (season_id, rank);
