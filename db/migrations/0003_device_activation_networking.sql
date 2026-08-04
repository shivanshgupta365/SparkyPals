ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'child';

CREATE TABLE IF NOT EXISTS device_activations (
  id text PRIMARY KEY,
  user_code text NOT NULL,
  poll_secret_hash text NOT NULL,
  platform text NOT NULL,
  label text NOT NULL,
  public_key_package text NOT NULL,
  status text NOT NULL,
  child_user_id text,
  approved_by_user_id text,
  device_id text,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  approved_at timestamptz,
  redeemed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS device_activations_user_code_uidx ON device_activations (user_code);
CREATE INDEX IF NOT EXISTS device_activations_expiry_idx ON device_activations (expires_at);

CREATE TABLE IF NOT EXISTS device_access_grants (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  device_id text NOT NULL,
  access_token_hash text NOT NULL,
  refresh_token_hash text NOT NULL,
  access_expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  last_used_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS device_access_grants_access_token_uidx ON device_access_grants (access_token_hash);
CREATE UNIQUE INDEX IF NOT EXISTS device_access_grants_refresh_token_uidx ON device_access_grants (refresh_token_hash);
CREATE INDEX IF NOT EXISTS device_access_grants_device_active_idx ON device_access_grants (device_id, revoked_at);

CREATE TABLE IF NOT EXISTS profile_invite_codes (
  code text PRIMARY KEY,
  user_id text NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS profile_invite_codes_user_expiry_idx ON profile_invite_codes (user_id, expires_at);
