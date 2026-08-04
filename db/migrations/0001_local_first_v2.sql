CREATE TABLE IF NOT EXISTS guardianships (
  id text PRIMARY KEY,
  guardian_user_id text NOT NULL,
  child_user_id text NOT NULL,
  status text NOT NULL,
  relationship_label text NOT NULL,
  created_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS guardianships_guardian_child_uidx ON guardianships (guardian_user_id, child_user_id);

CREATE TABLE IF NOT EXISTS consent_grants (
  id text PRIMARY KEY,
  guardian_user_id text NOT NULL,
  child_user_id text NOT NULL,
  purpose text NOT NULL,
  policy_version text NOT NULL,
  assurance_reference text NOT NULL,
  issued_at timestamptz NOT NULL,
  withdrawn_at timestamptz
);

CREATE TABLE IF NOT EXISTS device_identities (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  label text NOT NULL,
  platform text NOT NULL,
  public_key_package text NOT NULL,
  approval_state text NOT NULL,
  last_sync_cursor text,
  created_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS device_identities_user_approval_idx ON device_identities (user_id, approval_state);

CREATE TABLE IF NOT EXISTS trusted_relationships (
  id text PRIMARY KEY,
  user_a_id text NOT NULL,
  user_b_id text NOT NULL,
  status text NOT NULL,
  guardian_approved_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS trusted_relationships_users_uidx ON trusted_relationships (user_a_id, user_b_id);

CREATE TABLE IF NOT EXISTS clubs (
  id text PRIMARY KEY,
  owner_user_id text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  privacy text NOT NULL DEFAULT 'private',
  created_at timestamptz NOT NULL,
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS club_channels (
  id text PRIMARY KEY,
  club_id text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL,
  topic text NOT NULL,
  created_at timestamptz NOT NULL,
  archived_at timestamptz
);

CREATE TABLE IF NOT EXISTS club_memberships (
  club_id text NOT NULL,
  user_id text NOT NULL,
  role text NOT NULL,
  approval_state text NOT NULL,
  joined_at timestamptz NOT NULL,
  removed_at timestamptz,
  PRIMARY KEY (club_id, user_id)
);

CREATE TABLE IF NOT EXISTS encrypted_envelopes (
  id text PRIMARY KEY,
  conversation_id text NOT NULL,
  epoch integer NOT NULL,
  sender_device_id text NOT NULL,
  ciphertext text NOT NULL,
  attachment_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS encrypted_envelopes_conversation_created_idx ON encrypted_envelopes (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS delivery_receipts (
  envelope_id text NOT NULL,
  device_id text NOT NULL,
  acknowledged_at timestamptz NOT NULL,
  PRIMARY KEY (envelope_id, device_id)
);

CREATE TABLE IF NOT EXISTS relay_objects (
  id text PRIMARY KEY,
  content_hash text NOT NULL,
  encrypted_size integer NOT NULL,
  mime_class text NOT NULL,
  intended_device_ids jsonb NOT NULL,
  acknowledged_device_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  deletion_deadline timestamptz NOT NULL,
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS moderation_cases (
  id text PRIMARY KEY,
  reporter_user_id text NOT NULL,
  target_user_id text,
  category text NOT NULL,
  moderation_ciphertext text NOT NULL,
  status text NOT NULL,
  assigned_moderator_id text,
  child_confirmed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  closed_at timestamptz,
  retention_deadline timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY,
  actor_user_id text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  scope_type text NOT NULL,
  scope_id text NOT NULL,
  reason text NOT NULL,
  reversible boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_scope_created_idx ON audit_logs (scope_type, scope_id, created_at);

CREATE TABLE IF NOT EXISTS entitlements (
  family_id text PRIMARY KEY,
  plan text NOT NULL,
  capabilities jsonb NOT NULL,
  child_device_limit integer NOT NULL,
  room_participant_limit integer NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  purchase_owner_id text
);
