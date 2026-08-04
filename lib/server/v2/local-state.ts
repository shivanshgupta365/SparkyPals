import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import type {
  ConsentGrant,
  DeviceIdentity,
  Entitlement,
  LeaderboardEvent,
  LeaderboardProfile,
  LeaderboardSeason,
  RelayObject,
  SafetyReportBundle,
  SyncEvent,
} from "@sparkypals/contracts";

export interface TrustedRelationship {
  id: string;
  requesterId: string;
  recipientId: string;
  status: "pending" | "approved" | "rejected" | "blocked";
  inviteCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrivateClub {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  channelNames: string[];
  memberIds: string[];
  approvalState: "pending" | "approved" | "archived";
  createdAt: string;
}

export interface PublishedKeyPackage {
  id: string;
  userId: string;
  deviceId: string;
  cipherSuite: string;
  encodedPackage: string;
  createdAt: string;
  consumedAt: string | null;
}

export interface GuardianSettings {
  guardianId: string;
  childId: string;
  friendApprovalRequired: boolean;
  clubApprovalRequired: boolean;
  newDeviceApprovalRequired: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  privateLockScreenNotifications: boolean;
  storageQuotaBytes: number;
  updatedAt: string;
}

export interface ModerationAction {
  id: string;
  caseId: string;
  actorId: string;
  action: "warning" | "contact_separation" | "temporary_restriction" | "club_removal" | "suspension" | "escalation";
  reason: string;
  scope: string;
  reversible: boolean;
  createdAt: string;
}

export interface StoredRelayObject extends RelayObject {
  ownerUserId: string;
  uploaderDeviceId: string;
  streamId: string;
  createdAt: string;
}

export interface DeviceActivationRecord {
  id: string;
  userCode: string;
  pollSecretHash: string;
  platform: DeviceIdentity["platform"];
  label: string;
  publicKeyPackage: string;
  status: "pending" | "approved" | "denied" | "redeemed";
  childUserId: string | null;
  approvedByUserId: string | null;
  deviceId: string | null;
  createdAt: string;
  expiresAt: string;
  approvedAt: string | null;
  redeemedAt: string | null;
}

export interface DeviceAccessGrant {
  id: string;
  userId: string;
  deviceId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  createdAt: string;
  lastUsedAt: string;
  revokedAt: string | null;
}

export interface ProfileInviteCode {
  userId: string;
  code: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface V2State {
  version: 1;
  devices: DeviceIdentity[];
  deviceActivations: DeviceActivationRecord[];
  deviceAccessGrants: DeviceAccessGrant[];
  profileInviteCodes: ProfileInviteCode[];
  consents: ConsentGrant[];
  syncEvents: SyncEvent[];
  reports: Array<SafetyReportBundle & { status: "received" | "reviewing" | "closed"; createdAt: string }>;
  entitlements: Entitlement[];
  relationships: TrustedRelationship[];
  clubs: PrivateClub[];
  keyPackages: PublishedKeyPackage[];
  relayObjects: StoredRelayObject[];
  guardianSettings: GuardianSettings[];
  moderationActions: ModerationAction[];
  leaderboardSeasons: LeaderboardSeason[];
  leaderboardProfiles: LeaderboardProfile[];
  leaderboardEvents: LeaderboardEvent[];
}

const V2_DATA_DIRECTORY = path.join(process.cwd(), "data");
const V2_DATABASE_PATH = path.join(V2_DATA_DIRECTORY, "v2-app-db.json");
let mutationQueue = Promise.resolve();

function emptyState(): V2State {
  return {
    version: 1,
    devices: [],
    deviceActivations: [],
    deviceAccessGrants: [],
    profileInviteCodes: [],
    consents: [],
    syncEvents: [],
    reports: [],
    entitlements: [],
    relationships: [],
    clubs: [],
    keyPackages: [],
    relayObjects: [],
    guardianSettings: [],
    moderationActions: [],
    leaderboardSeasons: [],
    leaderboardProfiles: [],
    leaderboardEvents: [],
  };
}

async function readState(): Promise<V2State> {
  try {
    const raw = await readFile(V2_DATABASE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<V2State>;
    if (parsed.version !== 1) {
      throw new Error(`Unsupported v2 state version: ${String(parsed.version)}`);
    }
    return {
      ...emptyState(),
      ...parsed,
      devices: parsed.devices ?? [],
      deviceActivations: parsed.deviceActivations ?? [],
      deviceAccessGrants: parsed.deviceAccessGrants ?? [],
      profileInviteCodes: parsed.profileInviteCodes ?? [],
      consents: parsed.consents ?? [],
      syncEvents: parsed.syncEvents ?? [],
      reports: parsed.reports ?? [],
      entitlements: parsed.entitlements ?? [],
      relationships: parsed.relationships ?? [],
      clubs: parsed.clubs ?? [],
      keyPackages: parsed.keyPackages ?? [],
      relayObjects: parsed.relayObjects ?? [],
      guardianSettings: parsed.guardianSettings ?? [],
      moderationActions: parsed.moderationActions ?? [],
      leaderboardSeasons: parsed.leaderboardSeasons ?? [],
      leaderboardProfiles: parsed.leaderboardProfiles ?? [],
      leaderboardEvents: parsed.leaderboardEvents ?? [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyState();
    throw error;
  }
}

async function writeState(state: V2State) {
  await mkdir(V2_DATA_DIRECTORY, { recursive: true });
  const temporaryPath = `${V2_DATABASE_PATH}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(temporaryPath, V2_DATABASE_PATH);
}

export async function readV2State() {
  await mutationQueue;
  return readState();
}

export async function updateV2State<T>(mutator: (state: V2State) => T | Promise<T>): Promise<T> {
  const run = mutationQueue.catch(() => undefined).then(async () => {
    const state = await readState();
    const result = await mutator(state);
    await writeState(state);
    return result;
  });
  mutationQueue = run.then(() => undefined, () => undefined);
  return run;
}
