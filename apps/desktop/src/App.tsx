import {
  Activity,
  Archive,
  ArrowRight,
  Bell,
  BookHeart,
  CalendarDays,
  Check,
  CirclePlus,
  CloudOff,
  ExternalLink,
  Flame,
  Goal,
  Heart,
  Home,
  KeyRound,
  Laptop,
  Library,
  LockKeyhole,
  Medal,
  MessageCircle,
  MoreHorizontal,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trophy,
  Users,
  Video,
  Wifi,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type NetworkCallInvite,
  type NetworkCallMode,
  type LeaderboardProfile,
  type LeaderboardResponse,
  type LocalVaultStatus,
} from "@sparkypals/contracts";

import { Avatar } from "./components/Avatar";
import { StatusPill } from "./components/StatusPill";
import { CallStage } from "./components/CallStage";
import { NetworkConversationDrawer } from "./components/NetworkConversationDrawer";
import {
  archiveLocalGoal,
  completeLocalGoal,
  consumeLocalStoreRecoveryNotice,
  getLocalVaultStatus,
  getPersonalProgressSummary,
  listLocalGoals,
  listLocalJournalEntries,
  permanentlyDeleteLocalJournal,
  restoreLocalJournal,
  saveLocalGoal,
  saveLocalJournal,
  setLocalGoalPaused,
  softDeleteLocalJournal,
  type JournalMood,
  type LocalGoal,
  type LocalGoalType,
  type LocalJournalEntry,
  type PersonalProgressSummary,
} from "./lib/local-store";
import { initializeLocalCrypto } from "./lib/local-crypto";
import {
  disconnectDevice,
  loadConnectedAccount,
  registerOnlineAccount,
  signInOnlineAccount,
  type ConnectedAccount,
} from "./lib/device-auth";
import {
  loadOnlineLeaderboard,
  loadOnlineLeaderboardProfile,
  updateOnlineLeaderboardProfile,
} from "./lib/leaderboard-online";
import {
  isSupportedVaultUnlockPin,
  validateNewVaultPin,
} from "./lib/pin-policy";
import { resolveGuardianPortalUrl } from "./lib/runtime-config";
import {
  createNetworkClub,
  loadNetworkClubs,
  loadNetworkRelationships,
  sendNetworkInvite,
  updateNetworkRelationship,
  type PrivateClub,
  type TrustedRelationship,
} from "./lib/network-social";
import type { NetworkConversationTarget } from "./lib/network-types";
import { connectDesktopRealtime, sendNetworkCallInvite, type RealtimeConnectionState } from "./lib/realtime-client";

type Surface = "home" | "circle" | "clubs" | "create" | "journal" | "progress" | "leaderboard" | "safety";

const navItems: Array<{ id: Surface; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "circle", label: "Friends", icon: Users },
  { id: "clubs", label: "Clubs", icon: Sparkles },
  { id: "journal", label: "Journal", icon: BookHeart },
  { id: "progress", label: "Progress", icon: Activity },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
];

const initialVaultStatus: LocalVaultStatus = {
  quotaBytes: 5 * 1024 * 1024 * 1024,
  usedBytes: 0,
  backupEnabled: false,
  pendingEventCount: 0,
  lastSuccessfulSyncAt: null,
  online: true,
};

function Onboarding({ onComplete }: { onComplete: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function completeOnboarding() {
    const validationError = validateNewVaultPin(pin);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (pin !== confirmation) {
      setError("The two PIN entries do not match. Try them again before creating the vault.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onComplete(pin);
    } catch {
      setError("The local vault could not be created. Nothing was saved; please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="onboarding">
      <section className="onboarding__card">
        <img className="onboarding__mascot" src="/illustrations/nex-welcome.png" alt="Nex, the friendly SparkyPals robot, waving" />
        <div className="onboarding__copy">
          <img className="onboarding__logo" src="/sparkypals-logo.png" alt="" />
          <p className="eyebrow">WELCOME TO SPARKYPALS</p>
          <h1>Your clubhouse lives with you.</h1>
          <p className="lede">Chat, create, call, and journal with people you trust. Your private content stays on this device first.</p>
          <div className="onboarding__promises">
            <p><LockKeyhole aria-hidden="true" /> Private content is encrypted inside this device’s local vault.</p>
            <p><Users aria-hidden="true" /> Friends and clubs are invitation-only.</p>
            <p><ShieldCheck aria-hidden="true" /> You choose what evidence is included in a report.</p>
          </div>
          <label className="pin-field">Create a local PIN
            <input autoComplete="new-password" inputMode="numeric" type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="6–8 digits" aria-describedby="pin-guidance" />
          </label>
          <label className="pin-field">Confirm local PIN
            <input autoComplete="new-password" inputMode="numeric" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="Enter the same PIN again" />
          </label>
          <p id="pin-guidance" className="pin-guidance">Use 6–8 digits that are not a birthday, repeated digit, or counting sequence. SparkyPals cannot recover a forgotten local PIN.</p>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="primary-button" type="button" disabled={saving} onClick={() => void completeOnboarding()}>
            {saving ? "Creating secure vault…" : "Enter my clubhouse"} <ArrowRight aria-hidden="true" />
          </button>
          <p className="onboarding__note">A guardian helps set up accounts for ages 8–12. They cannot routinely read private messages.</p>
        </div>
      </section>
    </main>
  );
}

function UnlockScreen({ onUnlock }: { onUnlock: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    if (!lockedUntil) return;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining === 0) setLockedUntil(0);
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  async function unlock() {
    if (lockedUntil > Date.now()) return;
    if (!isSupportedVaultUnlockPin(pin)) {
      setError("Enter your 4–8 digit local PIN. New vaults use at least 6 digits.");
      return;
    }
    setUnlocking(true);
    setError("");
    try {
      await onUnlock(pin);
      setFailedAttempts(0);
    } catch {
      const attempts = failedAttempts + 1;
      setFailedAttempts(attempts);
      setPin("");
      if (attempts >= 5) {
        setLockedUntil(Date.now() + 30_000);
        setFailedAttempts(0);
        setError("Too many incorrect attempts. Wait 30 seconds before trying again.");
      } else {
        setError(`That PIN could not unlock this device. ${5 - attempts} ${5 - attempts === 1 ? "try" : "tries"} before a short pause.`);
      }
    } finally {
      setUnlocking(false);
    }
  }

  return (
    <main className="unlock-screen">
      <section>
        <img src="/sparkypals-logo.png" alt="SparkyPals" />
        <p className="eyebrow">LOCAL VAULT</p>
        <h1>Welcome back.</h1>
        <p>Your messages and journal stay locked until you enter your local PIN.</p>
        <label className="pin-field">Local PIN
          <input autoFocus autoComplete="current-password" disabled={remainingSeconds > 0 || unlocking} inputMode="numeric" type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))} />
        </label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {remainingSeconds > 0 ? <p className="pin-lockout" role="status">Try again in {remainingSeconds} seconds.</p> : null}
        <button className="primary-button" disabled={remainingSeconds > 0 || unlocking} type="button" onClick={() => void unlock()}>
          <LockKeyhole aria-hidden="true" /> {unlocking ? "Unlocking…" : "Unlock clubhouse"}
        </button>
      </section>
    </main>
  );
}

function Rail({
  active,
  account,
  connectionState,
  online,
  onOpenConnection,
  onOpenGuardian,
  onSelect,
}: {
  active: Surface;
  account: ConnectedAccount | null;
  connectionState: "checking" | "connected" | "local" | "error";
  online: boolean;
  onOpenConnection: () => void;
  onOpenGuardian: () => void;
  onSelect: (surface: Surface) => void;
}) {
  return (
    <aside className="rail">
      <button className="rail__brand" type="button" onClick={() => onSelect("home")} aria-label="SparkyPals home">
        <img src="/sparkypals-logo.png" alt="" />
        <span>SparkyPals</span>
      </button>
      <nav className="rail__nav" aria-label="Primary navigation">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            className={active === id ? "rail__item rail__item--active" : "rail__item"}
            aria-current={active === id ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="rail__bottom">
        <button className="rail__item" type="button" onClick={() => onSelect("safety")}>
          <ShieldCheck aria-hidden="true" />
          <span>Safety Center</span>
        </button>
        <button className="rail__item rail__guardian" type="button" onClick={onOpenGuardian}>
          <ExternalLink aria-hidden="true" />
          <span>Guardian Zone</span>
        </button>
        <button className="rail__profile" type="button" onClick={onOpenConnection} aria-label={account ? "Manage online account" : "Sign in to SparkyPals"}>
          <Avatar initials={account?.avatarInitials ?? "N"} color={account?.avatarColor ?? "#7188ee"} size="md" online={Boolean(account)} />
          <span><strong>{account?.name ?? "Local profile"}</strong><small>{account ? `@${account.handle}` : "Connect account"}</small></span>
          <MoreHorizontal aria-hidden="true" />
        </button>
        <p className={connectionState === "connected" ? "rail__sync rail__sync--online" : "rail__sync"} role="status" aria-live="polite">
          {connectionState === "connected" ? <Check aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
          {connectionState === "checking" ? "Checking account…" : connectionState === "connected" ? "Online clubhouse · connected" : online ? "Local content · sign in for social" : "Offline · saved locally"}
        </p>
      </div>
    </aside>
  );
}

const surfaceCopy: Record<Surface, { title: string; subtitle: string; icon: typeof Home }> = {
  home: { title: "Nex Neighborhood", subtitle: "Your community, your clubs, your conversations.", icon: Users },
  circle: { title: "Friends", subtitle: "People in your approved trusted circle.", icon: Users },
  clubs: { title: "Clubs", subtitle: "Private spaces for making and learning together.", icon: Sparkles },
  create: { title: "Create a club", subtitle: "Start a safe new space with approved friends.", icon: CirclePlus },
  journal: { title: "Private Journal", subtitle: "Your thoughts stay encrypted on this device.", icon: BookHeart },
  progress: { title: "My Progress", subtitle: "Small personal goals, at your own pace.", icon: Goal },
  leaderboard: { title: "Leaderboard", subtitle: "A friendly weekly game for the whole clubhouse.", icon: Trophy },
  safety: { title: "Safety Center", subtitle: "Clear controls and support whenever you need them.", icon: ShieldCheck },
};

function TopBar({ account, connected, online, realtime, surface, onOpenConnection }: { account: ConnectedAccount | null; connected: boolean; online: boolean; realtime: RealtimeConnectionState; surface: Surface; onOpenConnection: () => void }) {
  const copy = surfaceCopy[surface];
  const Icon = copy.icon;
  return (
    <header className="topbar">
      <div className="topbar__title">
        <div className="topbar__mark"><Icon aria-hidden="true" /></div>
        <span><strong>{copy.title}</strong><small>{copy.subtitle}</small></span>
      </div>
      <div className="topbar__actions">
        <StatusPill tone={connected ? "success" : "warning"} icon={connected ? <Wifi aria-hidden="true" /> : <CloudOff aria-hidden="true" />}>
          {realtime === "connected" ? "Live clubhouse" : connected ? "Online account connected" : online ? "Local content only" : "Offline"}
        </StatusPill>
        <button className="status-pill status-pill--button" type="button" onClick={onOpenConnection}>
          <ShieldCheck aria-hidden="true" />{connected ? "Account online" : "Sign in"}
        </button>
        <button className="icon-button" type="button" disabled aria-label="Notifications are not available in this beta"><Bell aria-hidden="true" /></button>
        <Avatar initials={account?.avatarInitials ?? "N"} color={account?.avatarColor ?? "#d9def4"} size="md" online={connected} />
      </div>
    </header>
  );
}

function relationshipTarget(relationship: TrustedRelationship): NetworkConversationTarget | null {
  const peer = relationship.peer;
  if (!peer || relationship.status !== "approved") return null;
  return {
    descriptor: { kind: "direct", peerId: peer.id },
    conversationId: `direct:${relationship.id}`,
    title: peer.name,
    channelName: null,
    avatarInitials: peer.avatarInitials,
    avatarColor: peer.avatarColor,
    memberCount: 2,
    relationshipId: relationship.id,
  };
}

function clubTarget(club: PrivateClub): NetworkConversationTarget {
  const channelName = club.channelNames[0] ?? "plaza";
  return {
    descriptor: { kind: "club", clubId: club.id, channelName },
    conversationId: `club:${club.id}:${channelName}`,
    title: club.name,
    channelName,
    avatarInitials: club.name.slice(0, 2).toUpperCase(),
    avatarColor: "#d9d0f4",
    memberCount: club.memberIds.length,
  };
}

function TrustedCircle({ relationships, onAdd, onOpen }: { relationships: TrustedRelationship[]; onAdd: () => void; onOpen: (target: NetworkConversationTarget) => void }) {
  const approved = relationships.flatMap((relationship) => {
    const target = relationshipTarget(relationship);
    return target ? [{ relationship, target }] : [];
  });
  return (
    <section className="trusted-card">
      <p className="eyebrow">MY CIRCLE <LockKeyhole aria-hidden="true" /></p>
      <div className="trusted-card__people">
        {approved.map(({ relationship, target }) => (
          <button className="person-chip" type="button" key={relationship.id} onClick={() => onOpen(target)} aria-label={`Open conversation with ${target.title}`}>
            <Avatar initials={target.avatarInitials} color={target.avatarColor} online={["online", "in_chat", "in_audio", "in_video"].includes(relationship.peer?.presence ?? "idle")} size="lg" />
            <span>{target.title}</span>
          </button>
        ))}
        {!approved.length ? <div className="trusted-card__empty"><Users aria-hidden="true" /><span><strong>No trusted contacts yet</strong><small>Use a private invite code to add somebody you know.</small></span></div> : null}
        <button className="add-friend" type="button" onClick={onAdd}>
          <CirclePlus aria-hidden="true" />
          <span><strong>Add a friend</strong><small>Private invite code</small></span>
        </button>
      </div>
    </section>
  );
}

function ClubFeed({ club, onOpen }: { club: PrivateClub | null; onOpen: (target: NetworkConversationTarget) => void }) {
  if (!club) {
    return <section className="club-feed club-feed--empty"><Sparkles aria-hidden="true" /><div><p className="eyebrow">PRIVATE CLUBS</p><h2>No active club yet</h2><p>Create a club and invite approved friends to start a group conversation.</p></div></section>;
  }
  const target = clubTarget(club);
  return (
    <section className="club-feed">
      <div className="section-heading"><p className="eyebrow"><Sparkles aria-hidden="true" /> READY TO CONNECT</p></div>
      <div className="club-feed__header">
        <span className="club-icon"><Sparkles aria-hidden="true" /></span>
        <div><h2>{club.name} <small># {target.channelName}</small></h2><p>{club.memberIds.length} approved member{club.memberIds.length === 1 ? "" : "s"} · {club.approvalState}</p></div>
        <button className="primary-button" type="button" onClick={() => onOpen(target)}><MessageCircle aria-hidden="true" /> Open live room</button>
      </div>
      <div className="club-capabilities">
        <article><MessageCircle aria-hidden="true" /><strong>Live chat</strong><span>Private relay delivery with encrypted local-only history</span></article>
        <article><Wifi aria-hidden="true" /><strong>Voice</strong><span>Bounded SFU rooms with a small peer fallback</span></article>
        <article><Video aria-hidden="true" /><strong>Video</strong><span>Transport encrypted, non-recording group rooms</span></article>
      </div>
    </section>
  );
}

function AroundYou({ clubs, onOpen }: { clubs: PrivateClub[]; onOpen: (target: NetworkConversationTarget) => void }) {
  return (
    <section className="around-card">
      <p className="eyebrow"><Users aria-hidden="true" /> YOUR PRIVATE SPACES</p>
      <div className="around-card__grid">
        {clubs.map((club) => {
          const target = clubTarget(club);
          return <button key={club.id} className="mini-club" type="button" onClick={() => onOpen(target)}><span className="mini-club__generated"><Sparkles aria-hidden="true" /></span><span><strong>{club.name}</strong><small># {target.channelName}</small><small>{club.memberIds.length} members</small></span><ArrowRight aria-hidden="true" /></button>;
        })}
        {!clubs.length ? <p className="around-card__empty">Only clubs created by you or your approved contacts will appear here.</p> : null}
      </div>
    </section>
  );
}

function HomeView({ connected, relationships, clubs, onAddFriend, onConnect, onOpenConversation }: { connected: boolean; relationships: TrustedRelationship[]; clubs: PrivateClub[]; onAddFriend: () => void; onConnect: () => void; onOpenConversation: (target: NetworkConversationTarget) => void }) {
  return (
    <div className="home-view">
      {!connected ? <section className="home-connect"><div><p className="eyebrow">CONNECT YOUR PRIVATE NETWORK</p><h1>Bring your real clubhouse into this app.</h1><p>Sign in here, then exchange private invite codes with somebody you know. Friends, clubs, presence, and call setup work online while chat history stays on each device.</p><div className="home-connect__steps"><span><b>1</b> Sign in securely</span><span><b>2</b> Exchange private invite codes</span><span><b>3</b> Open chat, voice, or video together</span></div><button className="primary-button" type="button" onClick={onConnect}><Wifi aria-hidden="true" /> Sign in to SparkyPals</button></div><img src="/illustrations/nex-welcome.png" alt="Nex welcoming you to your private clubhouse" /></section> : null}
      <TrustedCircle relationships={relationships} onAdd={onAddFriend} onOpen={onOpenConversation} />
      <ClubFeed club={clubs.find((club) => club.approvalState === "approved") ?? null} onOpen={onOpenConversation} />
      <AroundYou clubs={clubs.filter((club) => club.approvalState === "approved")} onOpen={onOpenConversation} />
    </div>
  );
}

function CircleView({ connected, relationships, inviteCode, status, onChanged, onConnect, onMessage }: { connected: boolean; relationships: TrustedRelationship[]; inviteCode: string; status: string; onChanged: () => Promise<void>; onConnect: () => void; onMessage: (target: NetworkConversationTarget) => void }) {
  async function act(id: string, action: "approve" | "reject" | "block" | "unlink") {
    try {
      await updateNetworkRelationship(id, action);
      await onChanged();
    } catch { /* The shared status is refreshed by the parent. */ }
  }

  const visibleRelationships = connected ? relationships : [];
  return (
    <div className="surface-view">
      <div className="surface-view__heading"><p className="eyebrow">TRUSTED CONNECTIONS</p><h1>My Circle</h1><p>Only people you know and approve can connect with you.</p></div>
      <section className="network-summary" aria-live="polite">
        <div><strong>{connected ? "Connected trusted circle" : "Local content mode"}</strong><p>{status}</p></div>
        {connected && inviteCode ? <button className="outline-button" type="button" onClick={() => void navigator.clipboard?.writeText(inviteCode)}><KeyRound aria-hidden="true" /> Your code: {inviteCode}</button> : <button className="primary-button" type="button" onClick={onConnect}><Wifi aria-hidden="true" /> Sign in</button>}
      </section>
      <div className="people-grid">
        {visibleRelationships.map((relationship) => {
          const peer = relationship.peer;
          const incoming = relationship.requesterId === peer?.id;
          return (
            <article className="person-card" key={relationship.id}>
              <Avatar initials={peer?.avatarInitials ?? "?"} color={peer?.avatarColor ?? "#d9def4"} online={peer?.presence === "online" || peer?.presence === "in_chat"} size="lg" />
              <div><h2>{peer?.name ?? "Private member"}</h2><p>{relationship.status === "approved" ? `@${peer?.handle ?? "member"} · trusted` : relationship.status === "pending" ? incoming ? "Waiting for your approval" : "Invitation pending" : relationship.status}</p></div>
              {relationship.status === "approved" && relationshipTarget(relationship) ? <button className="outline-button" type="button" onClick={() => onMessage(relationshipTarget(relationship)!)}><MessageCircle aria-hidden="true" /> Message or call</button> : incoming && relationship.status === "pending" ? <div className="person-card__actions"><button className="outline-button" type="button" onClick={() => void act(relationship.id, "reject")}>Decline</button><button className="primary-button" type="button" onClick={() => void act(relationship.id, "approve")}>Approve</button></div> : <StatusPill tone="warning">Pending</StatusPill>}
              <button className="icon-button" type="button" disabled={relationship.status !== "approved"} onClick={() => void act(relationship.id, "block")} aria-label={`Block ${peer?.name ?? "member"}`}><MoreHorizontal aria-hidden="true" /></button>
            </article>
          );
        })}
        {connected && !visibleRelationships.length ? <div className="network-empty"><Users aria-hidden="true" /><h2>No connections yet</h2><p>Share your private code with somebody you know, or enter their code from Add a friend.</p></div> : null}
      </div>
    </div>
  );
}

function ClubsView({ connected, clubs, status, onConnect, onOpen, onCreate }: { connected: boolean; clubs: PrivateClub[]; status: string; onConnect: () => void; onOpen: (target: NetworkConversationTarget) => void; onCreate: () => void }) {
  return (
    <div className="surface-view">
      <div className="surface-view__heading surface-view__heading--action">
        <div><p className="eyebrow">PRIVATE CLUBS</p><h1>Your clubs</h1><p>Create together with people from your trusted circle.</p></div>
        <button className="primary-button" type="button" onClick={connected ? onCreate : onConnect}><CirclePlus aria-hidden="true" /> {connected ? "New club" : "Connect to create"}</button>
      </div>
      <p className="network-inline-status" role="status">{status}</p>
      <div className="club-grid">
        {clubs.map((club) => (
          <button className="club-card" type="button" key={club.id} onClick={() => onOpen(clubTarget(club))} disabled={club.approvalState !== "approved"}>
            <span><Sparkles aria-hidden="true" /></span><h2>{club.name}</h2><p>{club.description || `# ${club.channelNames[0]}`}</p><small>{club.memberIds.length} {club.approvalState === "pending" ? "members · guardian approval pending" : "approved members"}</small>
          </button>
        ))}
        {connected && !clubs.length ? <div className="network-empty"><Sparkles aria-hidden="true" /><h2>No clubs yet</h2><p>Create a private space and add approved friends during setup.</p></div> : null}
        {!connected ? <div className="network-empty"><Wifi aria-hidden="true" /><h2>Sign in to your clubhouse</h2><p>Private clubs are loaded only after your online account is authenticated.</p></div> : null}
      </div>
    </div>
  );
}

const journalMoods: JournalMood[] = ["Curious", "Calm", "Happy", "Proud", "Thoughtful"];
const reflectionPrompts = [
  "What felt easier today than it did last week?",
  "What is one small thing you want to remember?",
  "Who helped you feel included today?",
  "What would you try differently next time?",
];

function journalFingerprint(entry: LocalJournalEntry) {
  return JSON.stringify({
    id: entry.id,
    title: entry.title,
    body: entry.body,
    mood: entry.mood,
    favorite: entry.favorite,
    deletedAt: entry.deletedAt,
  });
}

function freshJournalEntry(): LocalJournalEntry {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "",
    body: "",
    mood: "Curious",
    favorite: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function formatJournalDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function JournalView() {
  const [entries, setEntries] = useState<LocalJournalEntry[]>([]);
  const [selected, setSelected] = useState<LocalJournalEntry | null>(null);
  const [query, setQuery] = useState("");
  const [showTrash, setShowTrash] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(true);
  const [activePrompt, setActivePrompt] = useState(reflectionPrompts[0]);
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [saveState, setSaveState] = useState<"loading" | "recovered" | "dirty" | "saving" | "saved" | "error" | "locked">("loading");
  const lastSaved = useRef("");
  const currentFingerprint = useRef("");

  useEffect(() => {
    currentFingerprint.current = selected ? journalFingerprint(selected) : "";
  }, [selected]);

  async function refreshEntries(preferredId?: string) {
    try {
      if (!("__TAURI_INTERNALS__" in window)) await initializeLocalCrypto("browser-preview-only");
      const loaded = await listLocalJournalEntries({ includeDeleted: true });
      setRecoveryNotice(consumeLocalStoreRecoveryNotice() ?? "");
      setEntries(loaded);
      const next = loaded.find((entry) => entry.id === preferredId)
        ?? loaded.find((entry) => !entry.deletedAt)
        ?? null;
      setSelected(next);
      lastSaved.current = next ? journalFingerprint(next) : "";
      setSaveState(loaded.length ? "recovered" : "saved");
    } catch {
      setSaveState("locked");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshEntries(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!selected || selected.deletedAt) return;
    const fingerprint = journalFingerprint(selected);
    if (fingerprint === lastSaved.current) return;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      void saveLocalJournal(selected)
        .then((saved) => {
          const isLatestDraft = currentFingerprint.current === fingerprint;
          lastSaved.current = journalFingerprint(saved);
          setSelected((current) => {
            if (current?.id !== saved.id) return current;
            return journalFingerprint(current) === fingerprint
              ? { ...current, ...saved }
              : { ...saved, ...current, updatedAt: saved.updatedAt };
          });
          setEntries((current) => [
            saved,
            ...current.filter((entry) => entry.id !== saved.id),
          ]);
          setSaveState(isLatestDraft ? "saved" : "dirty");
        })
        .catch(() => setSaveState("error"));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [selected]);

  async function createEntry() {
    const entry = freshJournalEntry();
    setShowTrash(false);
    setSelected(entry);
    setEntries((current) => [entry, ...current]);
    lastSaved.current = "";
    setSaveState("dirty");
  }

  async function saveNow() {
    if (!selected) return;
    const fingerprint = journalFingerprint(selected);
    setSaveState("saving");
    try {
      const saved = await saveLocalJournal(selected);
      const isLatestDraft = currentFingerprint.current === fingerprint;
      lastSaved.current = journalFingerprint(saved);
      setSelected((current) => {
        if (current?.id !== saved.id) return current;
        return journalFingerprint(current) === fingerprint
          ? saved
          : { ...saved, ...current, updatedAt: saved.updatedAt };
      });
      setEntries((current) => [saved, ...current.filter((entry) => entry.id !== saved.id)]);
      setSaveState(isLatestDraft ? "saved" : "dirty");
    } catch {
      setSaveState("error");
    }
  }

  async function moveToTrash() {
    if (!selected) return;
    const id = selected.id;
    await saveNow();
    await softDeleteLocalJournal(id);
    await refreshEntries();
  }

  async function deleteForever() {
    if (!selected) return;
    const confirmed = window.confirm(
      `Delete “${selected.title || "Untitled thought"}” forever? This cannot be undone.`,
    );
    if (!confirmed) return;
    try {
      await permanentlyDeleteLocalJournal(selected.id);
      await refreshEntries();
    } catch {
      setSaveState("error");
    }
  }

  const visibleEntries = entries
    .filter((entry) => showTrash ? Boolean(entry.deletedAt) : !entry.deletedAt)
    .filter((entry) => `${entry.title} ${entry.body}`.toLowerCase().includes(query.toLowerCase()));
  const wordCount = selected?.body.trim() ? selected.body.trim().split(/\s+/).length : 0;
  const saveCopy = {
    loading: "Opening your local vault…",
    recovered: "Recovered from your local vault",
    dirty: "Changes waiting to save",
    saving: "Saving on this device…",
    saved: "Saved on this device",
    error: "Could not save — your text is still here",
    locked: "Local vault is locked",
  }[saveState];

  return (
    <div className={reflectionOpen ? "journal-workspace" : "journal-workspace journal-workspace--reflection-closed"}>
      <aside className="journal-library" aria-label="Journal entries">
        <div className="journal-library__top">
          <div>
            <p className="eyebrow"><LockKeyhole aria-hidden="true" /> LOCAL ONLY</p>
            <h1>My Journal</h1>
          </div>
          <button className="journal-new" type="button" onClick={() => void createEntry()}><Plus aria-hidden="true" /> New entry</button>
        </div>
        <label className="journal-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search journal entries</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search my thoughts" />
        </label>
        <div className="journal-library__filters" role="group" aria-label="Journal entry filters">
          <button className={!showTrash ? "active" : ""} type="button" onClick={() => setShowTrash(false)}>Entries</button>
          <button className={showTrash ? "active" : ""} type="button" onClick={() => setShowTrash(true)}><Trash2 aria-hidden="true" /> Trash</button>
        </div>
        {recoveryNotice ? <p className="journal-recovered" role="status"><RotateCcw aria-hidden="true" /> {recoveryNotice}</p> : null}
        <div className="journal-entry-list">
          {visibleEntries.length ? visibleEntries.map((entry) => (
            <button
              className={selected?.id === entry.id ? "journal-entry-card journal-entry-card--active" : "journal-entry-card"}
              type="button"
              key={entry.id}
              onClick={() => {
                setSelected(entry);
                lastSaved.current = journalFingerprint(entry);
                setSaveState("saved");
              }}
            >
              <span><strong>{entry.title || "Untitled thought"}</strong>{entry.favorite ? <Star aria-label="Favorite" /> : null}</span>
              <small>{entry.body || "A quiet space for whatever is on your mind."}</small>
              <b>{entry.mood} · {formatJournalDate(entry.updatedAt)}</b>
            </button>
          )) : (
            <div className="journal-list-empty">
              <BookHeart aria-hidden="true" />
              <strong>{showTrash ? "Trash is empty" : "Your journal is ready"}</strong>
              <p>{showTrash ? "Deleted entries stay here for 30 days." : "Start with one small thought from today."}</p>
            </div>
          )}
        </div>
        <p className="journal-library__privacy"><ShieldCheck aria-hidden="true" /> Encrypted on this device. Never used for scores.</p>
      </aside>

      <section className="journal-editor" aria-label="Journal editor">
        {saveState === "locked" ? (
          <div className="journal-editor__empty">
            <LockKeyhole aria-hidden="true" />
            <h2>Your journal is locked</h2>
            <p>Unlock the local vault to read and write private entries.</p>
          </div>
        ) : selected && !selected.deletedAt ? (
          <>
            <header className="journal-editor__toolbar">
              <label>Mood
                <select value={selected.mood} onChange={(event) => {
                  setSaveState("dirty");
                  setSelected({ ...selected, mood: event.target.value as JournalMood });
                }}>
                  {journalMoods.map((mood) => <option key={mood}>{mood}</option>)}
                </select>
              </label>
              <button
                className={selected.favorite ? "icon-button icon-button--favorite" : "icon-button"}
                type="button"
                onClick={() => {
                  setSaveState("dirty");
                  setSelected({ ...selected, favorite: !selected.favorite });
                }}
                aria-label={selected.favorite ? "Remove from favorites" : "Add to favorites"}
              >
                <Star aria-hidden="true" />
              </button>
              <button className="icon-button" type="button" onClick={() => void moveToTrash()} aria-label="Move entry to trash"><Trash2 aria-hidden="true" /></button>
            </header>
            {saveState === "recovered" ? <p className="journal-recovered"><RotateCcw aria-hidden="true" /> Your last draft was recovered from this device.</p> : null}
            {activePrompt ? <button className="journal-prompt" type="button" onClick={() => setActivePrompt("")}><Sparkles aria-hidden="true" /><span><small>Optional reflection</small>{activePrompt}</span><X aria-hidden="true" /></button> : null}
            <input
              className="journal-title"
              value={selected.title}
              onChange={(event) => {
                setSaveState("dirty");
                setSelected({ ...selected, title: event.target.value });
              }}
              aria-label="Journal title"
              placeholder="Give this thought a title"
            />
            <textarea
              className="journal-body"
              value={selected.body}
              onChange={(event) => {
                setSaveState("dirty");
                setSelected({ ...selected, body: event.target.value });
              }}
              placeholder="Write what is on your mind. This stays between you and your device."
              aria-label="Journal entry"
            />
            <footer className="journal-editor__footer">
              <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
              <span className={`journal-save-state journal-save-state--${saveState}`} role="status" aria-live="polite">{saveCopy}</span>
              <button className="primary-button" type="button" onClick={() => void saveNow()}><Check aria-hidden="true" /> Save now</button>
            </footer>
          </>
        ) : selected && selected.deletedAt ? (
          <div className="journal-editor__empty">
            <Trash2 aria-hidden="true" />
            <h2>{selected.title || "Untitled thought"}</h2>
            <p>Restore this entry or permanently delete it. Trash is cleared after 30 days.</p>
            <div>
              <button className="primary-button" type="button" onClick={() => void restoreLocalJournal(selected.id).then(() => refreshEntries(selected.id))}><RotateCcw aria-hidden="true" /> Restore</button>
              <button className="danger-button" type="button" onClick={() => void deleteForever()}><Trash2 aria-hidden="true" /> Delete forever</button>
            </div>
          </div>
        ) : (
          <div className="journal-editor__empty">
            <BookHeart aria-hidden="true" />
            <h2>A quiet page is waiting</h2>
            <p>Choose an entry from your library or begin a new one.</p>
            <button className="primary-button" type="button" onClick={() => void createEntry()}><Plus aria-hidden="true" /> New entry</button>
          </div>
        )}
      </section>

      <aside className="reflection-drawer" aria-label="Nex reflection prompts">
        <button className="reflection-drawer__toggle" type="button" onClick={() => setReflectionOpen((value) => !value)} aria-expanded={reflectionOpen}>
          <Sparkles aria-hidden="true" />
          <span>{reflectionOpen ? "Hide Nex prompts" : "Show prompts"}</span>
        </button>
        {reflectionOpen ? (
          <>
            <img src="/illustrations/nex-idle.png" alt="Nex sitting nearby" />
            <p className="eyebrow">OPTIONAL REFLECTION</p>
            <h2>A little nudge, only when you want one.</h2>
            <p>Nex offers these prompts offline. It does not read your entry.</p>
            <div className="reflection-prompts">
              {reflectionPrompts.map((prompt) => (
                <button type="button" key={prompt} onClick={() => setActivePrompt(prompt)}>{prompt}<ArrowRight aria-hidden="true" /></button>
              ))}
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}

const weekdays = [
  { value: 1, label: "M", name: "Monday" },
  { value: 2, label: "T", name: "Tuesday" },
  { value: 3, label: "W", name: "Wednesday" },
  { value: 4, label: "T", name: "Thursday" },
  { value: 5, label: "F", name: "Friday" },
  { value: 6, label: "S", name: "Saturday" },
  { value: 0, label: "S", name: "Sunday" },
] as const;

const goalTemplates: Array<{ title: string; notes: string; type: LocalGoalType; target: number }> = [
  { title: "Read for twenty minutes", notes: "Choose any book, comic, or article.", type: "habit", target: 1 },
  { title: "Move and stretch", notes: "A gentle break counts.", type: "habit", target: 1 },
  { title: "Practice something I enjoy", notes: "Music, drawing, sport, coding, or anything else.", type: "habit", target: 1 },
  { title: "Create three small things", notes: "Ideas can be tiny and still count.", type: "count", target: 3 },
  { title: "Do one kind thing", notes: "Keep the details private — this is for you.", type: "milestone", target: 1 },
];

function freshGoal(template?: (typeof goalTemplates)[number]): LocalGoal {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: template?.title ?? "",
    notes: template?.notes ?? "",
    type: template?.type ?? "habit",
    cadence: "daily",
    weekdays: [1, 2, 3, 4, 5],
    targetCount: template?.target ?? 1,
    currentCount: 0,
    dueDate: null,
    status: "active",
    streak: 0,
    bestStreak: 0,
    createdAt: now,
    updatedAt: now,
    completions: [],
  };
}

function ProgressView() {
  const [goals, setGoals] = useState<LocalGoal[]>([]);
  const [summary, setSummary] = useState<PersonalProgressSummary>({ activeGoals: 0, completedGoals: 0, totalCheckIns: 0, bestStreak: 0 });
  const [composer, setComposer] = useState<LocalGoal | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState("");

  async function refreshGoals() {
    if (!("__TAURI_INTERNALS__" in window)) await initializeLocalCrypto("browser-preview-only");
    const [loaded, nextSummary] = await Promise.all([listLocalGoals(), getPersonalProgressSummary()]);
    setGoals(loaded);
    setSummary(nextSummary);
    const recovery = consumeLocalStoreRecoveryNotice();
    if (recovery) setNotice(recovery);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshGoals(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const currentGoals = goals.filter((goal) => goal.status === "active" || goal.status === "paused");
  const history = goals.filter((goal) => goal.status === "completed" || goal.status === "archived");
  const activeGoalCount = goals.filter((goal) => goal.status === "active").length;
  const activeLimitReached = activeGoalCount >= 5;

  async function addGoal(goal: LocalGoal) {
    if (activeLimitReached) {
      setNotice("You can have five active goals. Pause or archive one before adding another.");
      return;
    }
    try {
      await saveLocalGoal(goal);
      setComposer(null);
      setNotice("Goal saved privately on this device.");
      await refreshGoals();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "This goal could not be saved.");
    }
  }

  async function checkIn(goal: LocalGoal) {
    try {
      await completeLocalGoal(goal.id, goal.type === "count" ? 1 : goal.targetCount);
      setNotice(goal.type === "habit" ? "Today’s check-in is saved. Your streak can always wait for you." : "Nice work. Your progress is saved locally.");
      await refreshGoals();
    } catch {
      setNotice("That check-in could not be saved. Your earlier progress is still safe.");
    }
  }

  async function togglePaused(goal: LocalGoal) {
    try {
      await setLocalGoalPaused(goal.id, goal.status !== "paused");
      await refreshGoals();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "This goal could not be resumed.");
    }
  }

  const badges = [
    { label: "First Step", earned: summary.totalCheckIns >= 1, detail: "Make your first private check-in.", icon: Target },
    { label: "Steady Spark", earned: summary.bestStreak >= 3, detail: "Build a three-check-in streak.", icon: Flame },
    { label: "Goal Gardener", earned: summary.completedGoals >= 2, detail: "Complete two goals at your pace.", icon: Sparkles },
  ];

  return (
    <div className="progress-view">
      <section className="progress-hero">
        <div>
          <p className="eyebrow"><LockKeyhole aria-hidden="true" /> PRIVATE TO YOU</p>
          <h1>Grow at your own pace.</h1>
          <p>Set small goals, notice what is working, and take breaks without losing what you have earned.</p>
          <button className="primary-button" type="button" disabled={activeLimitReached} onClick={() => setComposer(freshGoal())}><Plus aria-hidden="true" /> New personal goal</button>
        </div>
        <img src="/illustrations/nex-success.png" alt="Nex celebrating a small win" />
      </section>

      {notice ? <div className="progress-notice" role="status"><ShieldCheck aria-hidden="true" /> {notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss"><X aria-hidden="true" /></button></div> : null}

      <section className="progress-overview" aria-label="Personal progress summary">
        <article><Target aria-hidden="true" /><div><strong>{summary.activeGoals}<small>/ 5</small></strong><span>Goals in focus</span></div></article>
        <article><Check aria-hidden="true" /><div><strong>{summary.totalCheckIns}</strong><span>Private check-ins</span></div></article>
        <article><Flame aria-hidden="true" /><div><strong>{summary.bestStreak}</strong><span>Personal best streak</span></div></article>
      </section>

      <div className="progress-columns">
        <section className="goal-panel">
          <header><div><p className="eyebrow">IN FOCUS</p><h2>My goals</h2></div><span>{activeGoalCount} of 5 active</span></header>
          <div className="goal-list">
            {currentGoals.length ? currentGoals.map((goal) => {
              const percent = Math.min(100, Math.round((goal.currentCount / goal.targetCount) * 100));
              const checkedToday = goal.completions.some((completion) => completion.completedAt.slice(0, 10) === new Date().toISOString().slice(0, 10));
              return (
                <article className={goal.status === "paused" ? "goal-card goal-card--paused" : "goal-card"} key={goal.id}>
                  <div className={`goal-card__icon goal-card__icon--${goal.type}`}>
                    {goal.type === "habit" ? <Flame aria-hidden="true" /> : goal.type === "count" ? <Activity aria-hidden="true" /> : <Target aria-hidden="true" />}
                  </div>
                  <div className="goal-card__body">
                    <div><span>{goal.type === "habit" ? "Habit" : goal.type === "count" ? "Count goal" : "Milestone"}</span>{goal.cadence === "weekdays" ? <small>{goal.weekdays.map((day) => weekdays.find((item) => item.value === day)?.label).join(" ")}</small> : <small>Every day</small>}</div>
                    <h3>{goal.title}</h3>
                    {goal.notes ? <p>{goal.notes}</p> : null}
                    <div
                      className="goal-meter"
                      role="progressbar"
                      aria-label={`${goal.title} progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <span style={{ width: `${percent}%` }} />
                    </div>
                    <footer><span>{goal.type === "habit" ? (checkedToday ? "Checked in today" : `${goal.streak} check-ins in your streak`) : `${goal.currentCount} of ${goal.targetCount}`}</span>{goal.dueDate ? <span><CalendarDays aria-hidden="true" /> {new Date(`${goal.dueDate}T12:00:00`).toLocaleDateString()}</span> : null}</footer>
                  </div>
                  <div className="goal-card__actions">
                    <button className="goal-check" type="button" disabled={goal.status === "paused" || checkedToday} onClick={() => void checkIn(goal)}>{checkedToday ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}<span>{goal.type === "habit" ? (checkedToday ? "Done today" : "Check in") : "Add one"}</span></button>
                    <button className="icon-button" type="button" onClick={() => void togglePaused(goal)} aria-label={goal.status === "paused" ? `Resume ${goal.title}` : `Pause ${goal.title}`}>{goal.status === "paused" ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>
                    <button className="icon-button" type="button" onClick={() => void archiveLocalGoal(goal.id).then(refreshGoals)} aria-label={`Archive ${goal.title}`}><Archive aria-hidden="true" /></button>
                  </div>
                </article>
              );
            }) : (
              <div className="goal-empty"><Target aria-hidden="true" /><h3>Choose one small next step</h3><p>Your goals stay on this device and never affect the leaderboard.</p><button className="primary-button" type="button" onClick={() => setComposer(freshGoal())}><Plus aria-hidden="true" /> Create a goal</button></div>
            )}
          </div>
        </section>

        <aside className="progress-side">
          <section className="goal-templates">
            <p className="eyebrow">GENTLE STARTERS</p>
            <h2>Try a template</h2>
            <div>{goalTemplates.map((template) => (
              <button type="button" key={template.title} disabled={activeLimitReached} onClick={() => void addGoal(freshGoal(template))}><span>{template.title}<small>{template.type === "count" ? `${template.target} steps` : template.type}</small></span><Plus aria-hidden="true" /></button>
            ))}</div>
          </section>
          <section className="growth-badges">
            <p className="eyebrow">GROWTH BADGES</p>
            <h2>Quiet wins</h2>
            <div>{badges.map(({ label, earned, detail, icon: Icon }) => (
              <article className={earned ? "growth-badge growth-badge--earned" : "growth-badge"} key={label}><Icon aria-hidden="true" /><span><strong>{label}</strong><small>{earned ? "Earned privately" : detail}</small></span></article>
            ))}</div>
          </section>
        </aside>
      </div>

      <section className="goal-history">
        <button type="button" onClick={() => setShowHistory((value) => !value)} aria-expanded={showHistory}><Archive aria-hidden="true" /><span><strong>Completed and archived goals</strong><small>{history.length} goals in your private history</small></span><ArrowRight aria-hidden="true" /></button>
        {showHistory ? <div>{history.length ? history.map((goal) => <article key={goal.id}><Check aria-hidden="true" /><span><strong>{goal.title}</strong><small>{goal.status === "completed" ? "Completed" : "Archived"} · {formatJournalDate(goal.updatedAt)}</small></span></article>) : <p>No completed goals yet. There is no rush.</p>}</div> : null}
      </section>

      {composer ? (
        <Modal title="Create a private goal" onClose={() => setComposer(null)}>
          <div className="goal-composer">
            <label>Goal name<input value={composer.title} onChange={(event) => setComposer({ ...composer, title: event.target.value })} placeholder="A small next step" autoFocus /></label>
            <label>Goal type<select value={composer.type} onChange={(event) => {
              const type = event.target.value as LocalGoalType;
              setComposer({ ...composer, type, targetCount: type === "count" ? Math.max(2, composer.targetCount) : 1 });
            }}><option value="habit">Habit</option><option value="count">Target count</option><option value="milestone">One-time milestone</option></select></label>
            {composer.type === "count" ? <label>Target count<input type="number" min="2" max="100" value={composer.targetCount} onChange={(event) => setComposer({ ...composer, targetCount: Math.max(2, Number(event.target.value)) })} /></label> : null}
            <label>Notes<textarea value={composer.notes} onChange={(event) => setComposer({ ...composer, notes: event.target.value })} placeholder="Optional reminder for yourself" /></label>
            <fieldset>
              <legend>Schedule</legend>
              <div className="segmented" role="group" aria-label="Goal schedule">
                <button className={composer.cadence === "daily" ? "active" : ""} type="button" aria-pressed={composer.cadence === "daily"} onClick={() => setComposer({ ...composer, cadence: "daily" })}>Daily</button>
                <button className={composer.cadence === "weekdays" ? "active" : ""} type="button" aria-pressed={composer.cadence === "weekdays"} onClick={() => setComposer({ ...composer, cadence: "weekdays" })}>Selected days</button>
              </div>
              {composer.cadence === "weekdays" ? (
                <div className="weekday-picker" role="group" aria-label="Selected weekdays">
                  {weekdays.map((day, index) => {
                    const selectedDay = composer.weekdays.includes(day.value);
                    return (
                      <button
                        className={selectedDay ? "active" : ""}
                        type="button"
                        key={`${day.value}-${index}`}
                        onClick={() => setComposer({ ...composer, weekdays: selectedDay ? composer.weekdays.filter((value) => value !== day.value) : [...composer.weekdays, day.value] })}
                        aria-label={day.name}
                        aria-pressed={selectedDay}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </fieldset>
            <label>Optional due date<input type="date" value={composer.dueDate ?? ""} onChange={(event) => setComposer({ ...composer, dueDate: event.target.value || null })} /></label>
            <p><LockKeyhole aria-hidden="true" /> This goal is encrypted locally and never earns leaderboard Sparks.</p>
            <button className="primary-button" type="button" disabled={!composer.title.trim() || (composer.cadence === "weekdays" && !composer.weekdays.length)} onClick={() => void addGoal(composer)}><Check aria-hidden="true" /> Save private goal</button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

type BoardScope = "all" | "friends" | "clubs";
type BoardSeason = "current" | "previous";
type LeaderboardSyncState = "loading" | "synced" | "saving" | "offline" | "error" | "sign-in";

interface LeaderboardPlayerView {
  key: string;
  name: string;
  initials: string;
  color: string;
  score: number;
  badges: number;
  rank: number;
  level: string;
  isMe: boolean;
}

function levelForScore(score: number) {
  if (score >= 500) return "Nova";
  if (score >= 250) return "Comet";
  if (score >= 100) return "Spark";
  return "Seed";
}

function LeaderboardView() {
  const [scope, setScope] = useState<BoardScope>("all");
  const [season, setSeason] = useState<BoardSeason>("current");
  const [clubId, setClubId] = useState("");
  const [visible, setVisible] = useState(true);
  const [remoteBoard, setRemoteBoard] = useState<LeaderboardResponse | null>(null);
  const [profile, setProfile] = useState<LeaderboardProfile | null>(null);
  const [syncState, setSyncState] = useState<LeaderboardSyncState>("loading");
  const [syncDetail, setSyncDetail] = useState("Connecting to the shared clubhouse board…");
  const [retryKey, setRetryKey] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      setSyncState("loading");
      setSyncDetail("Refreshing the shared clubhouse board…");
      void Promise.all([
        loadOnlineLeaderboard(scope, season, clubId || undefined),
        loadOnlineLeaderboardProfile(),
      ]).then(([board, loadedProfile]) => {
        if (!alive) return;
        setRemoteBoard(board);
        setProfile(loadedProfile);
        setVisible(loadedProfile.optedIn);
        if (!clubId && board.clubs[0]) setClubId(board.clubs[0].id);
        setLastSyncAt(new Date().toISOString());
        setSyncState("synced");
        setSyncDetail("Shared board synced securely.");
      }).catch((error: unknown) => {
        if (!alive) return;
        const message = error instanceof Error ? error.message : "";
        if (message === "ONLINE_SIGN_IN_REQUIRED") {
          setSyncState("sign-in");
          setSyncDetail("Sign in from Connect account to use the shared board.");
          return;
        }
        if (!navigator.onLine || error instanceof TypeError) {
          setSyncState("offline");
          setSyncDetail("You are offline. Shared boards need a verified connection.");
          return;
        }
        setSyncState("error");
        setSyncDetail("The shared board could not be verified. No player data was loaded.");
      });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      alive = false;
    };
  }, [scope, season, clubId, retryKey]);

  async function updateVisibility(nextVisible: boolean) {
    setVisible(nextVisible);
    if (!profile) {
      setSyncState(navigator.onLine ? "error" : "offline");
      setSyncDetail("Your choice is saved for this preview only until the shared board reconnects.");
      return;
    }
    setSyncState("saving");
    setSyncDetail("Saving your leaderboard choice…");
    try {
      const updated = await updateOnlineLeaderboardProfile(profile.alias, nextVisible);
      setProfile(updated);
      setVisible(updated.optedIn);
      setLastSyncAt(new Date().toISOString());
      setSyncState("synced");
      setSyncDetail(
        updated.guardianApproval === "pending" && updated.optedIn
          ? "Visibility requested. Guardian approval is still pending."
          : "Your shared-board choice is saved.",
      );
    } catch (error) {
      const authRequired = error instanceof Error && error.message === "ONLINE_SIGN_IN_REQUIRED";
      setSyncState(authRequired ? "sign-in" : navigator.onLine ? "error" : "offline");
      setSyncDetail(
        authRequired
          ? "This desktop profile is not linked to an authenticated cloud device, so this choice was not uploaded."
          : "This choice is local for now and will need to be saved again after reconnecting.",
      );
    }
  }

  const useRemote = Boolean(remoteBoard) && (syncState === "synced" || syncState === "saving" || syncState === "loading");
  const ranked: LeaderboardPlayerView[] = useRemote && remoteBoard
    ? remoteBoard.entries.map((entry) => ({
        key: `${entry.rank}-${entry.alias}`,
        name: entry.alias,
        initials: entry.avatarInitials,
        color: entry.avatarColor,
        score: entry.score,
        badges: entry.badges.length,
        rank: entry.rank,
        level: entry.level,
        isMe: Boolean(profile && entry.alias === profile.alias),
      }))
    : [];
  const podium = ranked.slice(0, 3);
  const remoteMe = useRemote && remoteBoard?.currentUserEntry
    ? {
        key: `me-${remoteBoard.currentUserEntry.alias}`,
        name: remoteBoard.currentUserEntry.alias,
        initials: remoteBoard.currentUserEntry.avatarInitials,
        color: remoteBoard.currentUserEntry.avatarColor,
        score: remoteBoard.currentUserEntry.score,
        badges: remoteBoard.currentUserEntry.badges.length,
        rank: remoteBoard.currentUserEntry.rank,
        level: remoteBoard.currentUserEntry.level,
        isMe: true,
      } satisfies LeaderboardPlayerView
    : null;
  const me = remoteMe ?? ranked.find((player) => player.isMe) ?? null;
  const profileName = profile?.alias ?? me?.name ?? "Not connected";
  const profileInitials = profile?.avatarInitials ?? me?.initials ?? "?";
  const profileColor = profile?.avatarColor ?? me?.color ?? "#d9def4";
  const profileScore = me?.score ?? 0;
  const boardClubs = remoteBoard?.clubs ?? [];
  const syncCopy = lastSyncAt && syncState === "synced"
    ? `${syncDetail} ${new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(lastSyncAt))}`
    : syncDetail;

  return (
    <div className="leaderboard-view">
      <section className="leaderboard-hero">
        <div>
          <p className="eyebrow"><Trophy aria-hidden="true" /> WEEKLY CLUBHOUSE GAME</p>
          <h1>Play, help, and grow together.</h1>
          <p>Earn capped Sparks from approved activities, club quests, and kindness acknowledgements. Chat volume, private goals, and journal writing never count.</p>
        </div>
        <div className="leaderboard-me">
          <Avatar initials={profileInitials} color={profileColor} size="lg" online />
          <span><small>Your friendly alias</small><strong>{profileName}</strong><b>{me?.level ?? levelForScore(profileScore)} · {profileScore} Sparks</b></span>
          <button
            className={visible ? "visibility-toggle visibility-toggle--on" : "visibility-toggle"}
            type="button"
            onClick={() => void updateVisibility(!visible)}
            aria-pressed={visible}
            disabled={syncState === "saving"}
          >
            {profile?.guardianApproval === "pending" && visible ? "Pending" : visible ? "Visible" : "Hidden"}
          </button>
        </div>
      </section>

      <section className="leaderboard-controls">
        <div className="leaderboard-tabs" role="group" aria-label="Leaderboard audience">
          <button aria-pressed={scope === "all"} className={scope === "all" ? "active" : ""} type="button" onClick={() => setScope("all")}><Trophy aria-hidden="true" /> All Players</button>
          <button aria-pressed={scope === "friends"} className={scope === "friends" ? "active" : ""} type="button" onClick={() => setScope("friends")}><Users aria-hidden="true" /> Friends</button>
          <button aria-pressed={scope === "clubs"} className={scope === "clubs" ? "active" : ""} type="button" onClick={() => setScope("clubs")}><Sparkles aria-hidden="true" /> Clubs</button>
        </div>
        {scope === "clubs" ? <label>Club<select value={clubId} onChange={(event) => setClubId(event.target.value)}>{boardClubs.map((club) => <option value={club.id} key={club.id}>{club.name}</option>)}</select></label> : null}
        <div className="season-switch" role="group" aria-label="Leaderboard season"><button className={season === "current" ? "active" : ""} aria-pressed={season === "current"} type="button" onClick={() => setSeason("current")}>This week</button><button className={season === "previous" ? "active" : ""} aria-pressed={season === "previous"} type="button" onClick={() => setSeason("previous")}>Last week</button></div>
      </section>

      <div className={`leaderboard-sync leaderboard-sync--${syncState}`} role="status" aria-live="polite">
        {syncState === "synced" ? <Wifi aria-hidden="true" /> : syncState === "loading" || syncState === "saving" ? <Activity aria-hidden="true" /> : <CloudOff aria-hidden="true" />}
        <span><strong>{syncState === "synced" ? "Live shared board" : syncState === "loading" ? "Refreshing board" : syncState === "saving" ? "Saving preference" : "Board unavailable"}</strong><small>{syncCopy}</small></span>
        {syncState === "offline" || syncState === "error" || syncState === "sign-in" ? <button type="button" onClick={() => setRetryKey((value) => value + 1)}><RotateCcw aria-hidden="true" /> Retry</button> : null}
      </div>

      {!visible ? (
        <section className="leaderboard-optout"><ShieldCheck aria-hidden="true" /><div><h2>You are hidden from shared boards</h2><p>You can still play activities and see how weekly quests work. Turning visibility on may require guardian approval for younger accounts.</p></div><button className="primary-button" type="button" onClick={() => void updateVisibility(true)}>Request visibility</button></section>
      ) : null}

      <div className="leaderboard-layout">
        <section className="leaderboard-board">
          <div className="podium" aria-label="Top three players">
            {podium.map((player, index) => (
              <article className={`podium-card podium-card--${index + 1}`} key={player.key}>
                <span className="podium-card__rank">{index === 0 ? <Trophy aria-hidden="true" /> : <Medal aria-hidden="true" />} #{player.rank}</span>
                <Avatar initials={player.initials} color={player.color} size="lg" />
                <h2>{player.name}</h2>
                <p>{player.level}</p>
                <strong>{player.score} <small>Sparks</small></strong>
              </article>
            ))}
          </div>
          <div className="leaderboard-table" role="table" aria-label={`${scope} leaderboard`}>
            <div className="leaderboard-table__head" role="row"><span>Rank</span><span>Player</span><span>Level</span><span>Badges</span><span>Sparks</span></div>
            {ranked.map((player) => (
              <div className={player.isMe ? "leaderboard-row leaderboard-row--me" : "leaderboard-row"} role="row" key={player.key}>
                <b>#{player.rank}</b>
                <span><Avatar initials={player.initials} color={player.color} size="sm" /><strong>{player.name}</strong>{player.isMe ? <small>You</small> : null}</span>
                <span>{player.level}</span>
                <span><Medal aria-hidden="true" /> {player.badges}</span>
                <strong>{player.score}</strong>
              </div>
            ))}
            {!ranked.length ? <div className="leaderboard-empty"><Users aria-hidden="true" /><span><strong>No eligible players yet</strong><small>Try another board or check back after the next approved activity.</small></span></div> : null}
          </div>
          {visible && me && me.rank > 25 ? <div className="leaderboard-pinned">Your place: #{me.rank} · {me.score} Sparks</div> : null}
        </section>

        <aside className="leaderboard-side">
          <section className="weekly-quests">
            <p className="eyebrow">WEEKLY QUESTS</p>
            <h2>Ways to earn Sparks</h2>
            <article><span><Rocket aria-hidden="true" /></span><div><strong>Creative launch</strong><p>Finish one approved activity</p><div className="quest-meter" role="progressbar" aria-label="Creative launch quest progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={60}><i style={{ width: "60%" }} /></div></div><b>30</b></article>
            <article><span><Users aria-hidden="true" /></span><div><strong>Club co-op</strong><p>Complete a team challenge</p><div className="quest-meter" role="progressbar" aria-label="Club co-op quest progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={35}><i style={{ width: "35%" }} /></div></div><b>50</b></article>
            <article><span><Heart aria-hidden="true" /></span><div><strong>Kindness boost</strong><p>Receive a validated acknowledgement</p><div className="quest-meter" role="progressbar" aria-label="Kindness boost quest progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={80}><i style={{ width: "80%" }} /></div></div><b>20</b></article>
          </section>
          <section className="spark-rules">
            <p className="eyebrow">FAIR PLAY</p>
            <h2>How scoring works</h2>
            <ul><li>Activity Sparks are capped each day.</li><li>Private writing and goals never count.</li><li>Taking a break never removes points.</li><li>No profile links or direct messages appear here.</li></ul>
            <p className="score-guide-note">Daily caps and eligible event details are shown above.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function SafetyView() {
  return (
    <div className="surface-view">
      <div className="surface-view__heading"><p className="eyebrow">PLAIN-LANGUAGE CONTROLS</p><h1>Safety Center</h1><p>Privacy and reporting tools stay free for every family.</p></div>
      <div className="safety-grid">
        <article><ShieldCheck aria-hidden="true" /><div><h2>On-device safety checks</h2><p>Nex warns before personal details or passwords leave your device.</p></div><StatusPill tone="success">On</StatusPill></article>
        <article><LockKeyhole aria-hidden="true" /><div><h2>Private evidence</h2><p>A report includes only the messages or profile details you select.</p></div><button className="outline-button" type="button">Review reports</button></article>
        <article><Users aria-hidden="true" /><div><h2>Guardian policy</h2><p>Your guardian can approve contacts and devices, not routinely read chats.</p></div><button className="outline-button" type="button">View policy</button></article>
      </div>
    </div>
  );
}

function CreateView({ relationships, onCreate }: { relationships: TrustedRelationship[]; onCreate: (name: string, category: string, channelName: string, memberIds: string[]) => Promise<void> }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Art and making");
  const [channelName, setChannelName] = useState("plaza");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const approvedFriends = relationships.filter((relationship) => relationship.status === "approved" && relationship.peer);

  async function create() {
    setBusy(true);
    setStatus("Creating your private club…");
    try {
      await onCreate(name.trim(), category, channelName.trim(), memberIds);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The club could not be created.");
      setBusy(false);
    }
  }
  return (
    <div className="surface-view create-view">
      <div className="surface-view__heading"><p className="eyebrow">MAKE A PRIVATE SPACE</p><h1>Create a club</h1><p>Invite approved friends and choose what the club is for.</p></div>
      <section className="create-card">
        <label>Club name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Example: Saturday Makers" /></label>
        <label>First channel<input value={channelName} maxLength={40} onChange={(event) => setChannelName(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="plaza" /></label>
        <div className="create-options" role="group" aria-label="Club category">
          {[
            { label: "Art and making", Icon: Palette },
            { label: "Coding", Icon: Laptop },
            { label: "Study", Icon: Library },
          ].map(({ label, Icon }) => (
            <button key={label} className={category === label ? "active" : ""} type="button" aria-pressed={category === label} onClick={() => setCategory(label)}>
              <Icon aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <fieldset className="club-member-picker">
          <legend>Invite approved friends</legend>
          {approvedFriends.map((relationship) => {
            const peer = relationship.peer!;
            const selected = memberIds.includes(peer.id);
            return <label key={relationship.id}><input type="checkbox" checked={selected} onChange={() => setMemberIds((current) => selected ? current.filter((id) => id !== peer.id) : [...current, peer.id])} /><Avatar initials={peer.avatarInitials} color={peer.avatarColor} size="sm" /><span><strong>{peer.name}</strong><small>@{peer.handle}</small></span></label>;
          })}
          {!approvedFriends.length ? <p>Add and approve a trusted friend before inviting members.</p> : null}
        </fieldset>
        {status ? <p className="network-inline-status" role="status">{status}</p> : null}
        <button className="primary-button" type="button" disabled={!name.trim() || !channelName.trim() || busy} onClick={() => void create()}><CirclePlus aria-hidden="true" /> {busy ? "Creating…" : "Create private club"}</button>
      </section>
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const modalRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = modalRef.current;
    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");
    const firstFocusable = modal?.querySelector<HTMLElement>(focusableSelector);
    (firstFocusable ?? modal)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !modal) return;
      const focusable = Array.from(modal.querySelectorAll<HTMLElement>(focusableSelector));
      if (!focusable.length) {
        event.preventDefault();
        modal.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section ref={modalRef} className="modal" onMouseDown={(event) => event.stopPropagation()} aria-modal="true" role="dialog" aria-label={title} tabIndex={-1}>
        <header><h2>{title}</h2><button className="icon-button" type="button" onClick={onClose} aria-label={`Close ${title}`}><X aria-hidden="true" /></button></header>
        {children}
      </section>
    </div>
  );
}

function DeviceConnectionPanel({
  account,
  onConnected,
  onDisconnected,
}: {
  account: ConnectedAccount | null;
  onConnected: (account: ConnectedAccount) => void;
  onDisconnected: () => void;
}) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState(account ? `Online as @${account.handle}.` : "Sign in to load approved friends, private clubs, calls, and shared boards.");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setStatus(mode === "sign-in" ? "Signing in securely…" : "Creating your private beta account…");
    try {
      if (mode === "sign-in") {
        const connected = await signInOnlineAccount({ email, password });
        setStatus(`Online securely as @${connected.handle}.`);
        onConnected(connected);
      } else {
        const result = await registerOnlineAccount({ displayName, handle, email, password });
        if (result.confirmationRequired) {
          setStatus("Account created. Open the confirmation email, then return here and sign in.");
          setMode("sign-in");
          setPassword("");
        } else if (result.account) {
          setStatus(`Online securely as @${result.account.handle}.`);
          onConnected(result.account);
        }
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "SparkyPals could not connect this account.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await disconnectDevice();
      onDisconnected();
      setStatus("Signed out. Private local data remains on this computer.");
    } catch {
      setStatus("The local session was cleared. If the server was unreachable, its short-lived access token will expire automatically; a guardian can revoke the device immediately.");
      onDisconnected();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="device-connect">
      <div className={account ? "device-connect__hero device-connect__hero--connected" : "device-connect__hero"}>
        {account ? <Check aria-hidden="true" /> : <Laptop aria-hidden="true" />}
        <div><strong>{account ? "Online account connected" : "Local content, online clubhouse"}</strong><p>{account ? `${account.name} · @${account.handle}` : "Chats and private writing stay on this device. Account and social coordination run online."}</p></div>
      </div>
      {!account ? (
        <form className="device-connect__auth" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="segmented" role="group" aria-label="Account action">
            <button className={mode === "sign-in" ? "active" : ""} type="button" aria-pressed={mode === "sign-in"} onClick={() => setMode("sign-in")}>Sign in</button>
            <button className={mode === "sign-up" ? "active" : ""} type="button" aria-pressed={mode === "sign-up"} onClick={() => setMode("sign-up")}>Create account</button>
          </div>
          {mode === "sign-up" ? <div className="device-connect__identity"><label>Display name<input value={displayName} maxLength={80} autoComplete="name" onChange={(event) => setDisplayName(event.target.value)} placeholder="How friends know you" /></label><label>Private handle<input value={handle} maxLength={24} autoComplete="username" onChange={(event) => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="spark_pal" /></label></div> : null}
          <label>Email<input type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input type="password" value={password} minLength={8} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="primary-button" type="submit" disabled={busy || !email.trim() || password.length < 8 || (mode === "sign-up" && (!displayName.trim() || !/^[a-z0-9_]{3,24}$/.test(handle)))}>{busy ? "Connecting…" : mode === "sign-in" ? "Sign in to SparkyPals" : "Create private beta account"}</button>
          <small className="device-connect__auth-note">Your password is sent only to Supabase Auth over HTTPS and is never stored with local chats, journals, or goals.</small>
        </form>
      ) : null}
      <p className="device-connect__status" role="status" aria-live="polite">{status}</p>
      <div className="device-connect__actions">
        {account ? <button className="danger-button" type="button" disabled={busy} onClick={() => void disconnect()}>{busy ? "Signing out…" : "Sign out on this device"}</button> : null}
      </div>
      <p className="device-connect__privacy"><LockKeyhole aria-hidden="true" /> Chat history, journal, and private goals remain encrypted locally and never enter shared scores.</p>
    </div>
  );
}

function FriendInvitePanel({ connected, onConnect, onSent }: { connected: boolean; onConnect: () => void; onSent: () => void }) {
  const [ownCode, setOwnCode] = useState("");
  const [friendCode, setFriendCode] = useState("");
  const [status, setStatus] = useState(connected ? "Loading your private invite code…" : "Sign in before sending invitations.");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!connected) return;
    let alive = true;
    void loadNetworkRelationships().then((result) => {
      if (!alive) return;
      setOwnCode(result.inviteCode.code);
      setStatus("Share your code in person, or enter a friend’s code below.");
    }).catch((error: unknown) => {
      if (alive) setStatus(error instanceof Error ? error.message : "Your invite code could not be loaded.");
    });
    return () => { alive = false; };
  }, [connected]);

  async function send() {
    setBusy(true);
    setStatus("Sending a private invitation…");
    try {
      await sendNetworkInvite(friendCode);
      setStatus("Invitation sent. The other person will see it in their trusted circle.");
      setFriendCode("");
      onSent();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The invitation could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  if (!connected) {
    return <div className="device-connect"><p className="modal__intro">Private invite codes require a signed-in account. No public child search is available.</p><button className="primary-button" type="button" onClick={onConnect}><Wifi aria-hidden="true" /> Sign in</button></div>;
  }

  return (
    <div className="friend-invite">
      <p className="modal__intro">Private codes expire automatically and do not reveal a searchable child profile.</p>
      <div className="friend-invite__own"><span>Your code</span><strong>{ownCode || "Loading…"}</strong><button className="outline-button" type="button" disabled={!ownCode} onClick={() => void navigator.clipboard?.writeText(ownCode)}>Copy code</button></div>
      <label>Friend’s invite code<input value={friendCode} onChange={(event) => setFriendCode(event.target.value.toUpperCase().slice(0, 15))} placeholder="SP-ABCD-2345" autoComplete="off" /></label>
      <p className="network-inline-status" role="status">{status}</p>
      <button className="primary-button" type="button" disabled={busy || friendCode.replace(/[^A-Z2-9]/g, "").length < 8} onClick={() => void send()}><Users aria-hidden="true" /> {busy ? "Sending…" : "Send private invite"}</button>
    </div>
  );
}

export function App() {
  const nativeDesktop = "__TAURI_INTERNALS__" in window;
  const [onboarded, setOnboarded] = useState(() => !nativeDesktop || localStorage.getItem("sparkypals.onboarded") === "1");
  const [unlocked, setUnlocked] = useState(() => !nativeDesktop);
  const [surface, setSurface] = useState<Surface>("home");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [vault, setVault] = useState<LocalVaultStatus>(initialVaultStatus);
  const [modal, setModal] = useState<"friend" | "club" | "connect" | null>(null);
  const [networkAccount, setNetworkAccount] = useState<ConnectedAccount | null>(null);
  const [connectionState, setConnectionState] = useState<"checking" | "connected" | "local" | "error">("checking");
  const [realtimeState, setRealtimeState] = useState<RealtimeConnectionState>("disconnected");
  const [relationships, setRelationships] = useState<TrustedRelationship[]>([]);
  const [networkClubs, setNetworkClubs] = useState<PrivateClub[]>([]);
  const [inviteCode, setInviteCode] = useState("");
  const [networkStatus, setNetworkStatus] = useState("Sign in to load your private network.");
  const [selectedConversation, setSelectedConversation] = useState<NetworkConversationTarget | null>(null);
  const [activeCall, setActiveCall] = useState<{ target: NetworkConversationTarget; mode: NetworkCallMode } | null>(null);
  const [incomingCall, setIncomingCall] = useState<NetworkCallInvite | null>(null);
  const [toast, setToast] = useState("");
  const mainContentRef = useRef<HTMLElement>(null);

  const refreshNetwork = useCallback(async () => {
    if (connectionState !== "connected") {
      setRelationships([]);
      setNetworkClubs([]);
      setInviteCode("");
      setNetworkStatus("Sign in to load your private network.");
      return;
    }
    setNetworkStatus("Refreshing your private network…");
    try {
      const [circle, clubs] = await Promise.all([loadNetworkRelationships(), loadNetworkClubs()]);
      setRelationships(circle.relationships);
      setNetworkClubs(clubs);
      setInviteCode(circle.inviteCode.code);
      setNetworkStatus(`${circle.relationships.filter((relationship) => relationship.status === "approved").length} trusted connections · ${clubs.length} private clubs`);
    } catch (error) {
      setNetworkStatus(error instanceof Error ? error.message : "Your private network could not be loaded.");
    }
  }, [connectionState]);

  useEffect(() => {
    let alive = true;
    const refresh = () => void getLocalVaultStatus().then((status) => alive && setVault(status));
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      alive = false;
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    let alive = true;
    const restore = async () => {
      try {
        if (!nativeDesktop) await initializeLocalCrypto("browser-preview-only");
        const account = await loadConnectedAccount();
        if (!alive) return;
        setNetworkAccount(account);
        setConnectionState(account ? "connected" : "local");
      } catch {
        if (alive) setConnectionState("error");
      }
    };
    void restore();
    return () => { alive = false; };
  }, [nativeDesktop, unlocked]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshNetwork(), 0);
    return () => window.clearTimeout(timer);
  }, [networkAccount?.id, refreshNetwork]);

  useEffect(() => {
    if (connectionState !== "connected" || !networkAccount) {
      setRealtimeState("disconnected");
      return;
    }
    let cleanup: (() => void) | undefined;
    let retryTimer: number | undefined;
    let alive = true;
    const connect = () => {
      if (!alive) return;
      void connectDesktopRealtime({
        onState: (state) => { if (alive) setRealtimeState(state); },
        onPresence: () => { if (alive) void refreshNetwork(); },
        onCallInvite: (invite) => { if (alive) setIncomingCall(invite); },
      }).then((dispose) => {
        if (!alive) dispose();
        else cleanup = dispose;
      }).catch(() => {
        if (!alive) return;
        setRealtimeState("error");
        retryTimer = window.setTimeout(connect, 3_000);
      });
    };
    connect();
    return () => {
      alive = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      cleanup?.();
    };
  }, [connectionState, networkAccount, refreshNetwork]);

  useEffect(() => {
    const adaptDrawerToWindow = () => {
      if (window.innerWidth < 1360) setDrawerOpen(false);
    };
    window.addEventListener("resize", adaptDrawerToWindow);
    return () => window.removeEventListener("resize", adaptDrawerToWindow);
  }, []);

  useEffect(() => {
    mainContentRef.current?.focus();
  }, [surface]);

  async function openGuardianZone() {
    const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env;
    const guardianUrl = resolveGuardianPortalUrl({
      development: viteEnv?.DEV === true,
      localTester: viteEnv?.VITE_DESKTOP_CHANNEL === "local-tester",
      configuredGuardianUrl:
        typeof viteEnv?.VITE_GUARDIAN_PORTAL_URL === "string"
          ? viteEnv.VITE_GUARDIAN_PORTAL_URL
          : undefined,
    });
    if (nativeDesktop) {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(guardianUrl);
      return;
    }
    window.open(guardianUrl, "_blank", "noopener,noreferrer");
  }

  function openConversation(target: NetworkConversationTarget) {
    setSelectedConversation(target);
    setDrawerOpen(true);
  }

  async function startCall(target: NetworkConversationTarget, mode: NetworkCallMode, sendInvite = true) {
    try {
      if (sendInvite) {
        await sendNetworkCallInvite({ callId: crypto.randomUUID(), mode, conversation: target.descriptor });
      }
      setIncomingCall(null);
      setDrawerOpen(false);
      setActiveCall({ target, mode });
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The call could not start.");
    }
  }

  const incomingTarget = useMemo(() => {
    if (!incomingCall) return null;
    if (incomingCall.conversation.kind === "direct") {
      const relationship = relationships.find((candidate) => candidate.status === "approved" && candidate.peer?.id === incomingCall.caller.userId);
      return relationship ? relationshipTarget(relationship) : null;
    }
    const clubId = incomingCall.conversation.kind === "club" ? incomingCall.conversation.clubId : null;
    const club = clubId ? networkClubs.find((candidate) => candidate.id === clubId) : null;
    return club ? clubTarget(club) : null;
  }, [incomingCall, networkClubs, relationships]);

  const content = (() => {
    if (surface === "home") return <HomeView connected={connectionState === "connected"} relationships={relationships} clubs={networkClubs} onAddFriend={() => setModal("friend")} onConnect={() => setModal("connect")} onOpenConversation={openConversation} />;
    if (surface === "circle") return <CircleView connected={connectionState === "connected"} relationships={relationships} inviteCode={inviteCode} status={networkStatus} onChanged={refreshNetwork} onConnect={() => setModal("connect")} onMessage={openConversation} />;
    if (surface === "clubs") return <ClubsView connected={connectionState === "connected"} clubs={networkClubs} status={networkStatus} onConnect={() => setModal("connect")} onOpen={openConversation} onCreate={() => setSurface("create")} />;
    if (surface === "create") return <CreateView relationships={relationships} onCreate={async (name, category, channelName, memberIds) => {
      const club = await createNetworkClub({ name, description: `${category} club`, channels: [channelName], memberIds });
      await refreshNetwork();
      setToast(`${club.name} was created securely`);
      setSurface("clubs");
      openConversation(clubTarget(club));
    }} />;
    if (surface === "journal") return <JournalView />;
    if (surface === "progress") return <ProgressView />;
    if (surface === "leaderboard") return <LeaderboardView key={networkAccount?.id ?? "local"} />;
    return <SafetyView />;
  })();

  if (!onboarded) {
    return <Onboarding onComplete={async (pin) => {
      await initializeLocalCrypto(pin);
      localStorage.setItem("sparkypals.onboarded", "1");
      setOnboarded(true);
      setUnlocked(true);
    }} />;
  }

  if (!unlocked) {
    return <UnlockScreen onUnlock={async (pin) => {
      await initializeLocalCrypto(pin);
      setUnlocked(true);
      if (pin.length < 6) {
        setToast("Your older PIN still works. Change it to 6–8 digits in Security when PIN updates become available.");
      }
    }} />;
  }

  return (
    <div className={drawerOpen && selectedConversation && networkAccount ? "app-shell app-shell--drawer" : "app-shell"}>
      <a className="skip-link" href="#desktop-main">Skip to main content</a>
      <Rail
        active={surface}
        account={networkAccount}
        connectionState={connectionState}
        online={vault.online}
        onOpenConnection={() => setModal("connect")}
        onOpenGuardian={() => void openGuardianZone()}
        onSelect={(next) => {
          setSurface(next);
          if (next === "journal" || next === "progress" || next === "leaderboard" || next === "safety") setDrawerOpen(false);
        }}
      />
      <div className="app-workspace">
        <TopBar account={networkAccount} connected={connectionState === "connected"} online={vault.online} realtime={realtimeState} surface={surface} onOpenConnection={() => setModal("connect")} />
        <main ref={mainContentRef} id="desktop-main" className="content-scroll" tabIndex={-1}>{content}</main>
      </div>
      {drawerOpen && selectedConversation && networkAccount ? <NetworkConversationDrawer account={networkAccount} target={selectedConversation} live={realtimeState === "connected"} onClose={() => setDrawerOpen(false)} onStartCall={(mode) => void startCall(selectedConversation, mode)} onBlock={async () => {
        if (!selectedConversation.relationshipId) return;
        await updateNetworkRelationship(selectedConversation.relationshipId, "block");
        setSelectedConversation(null);
        await refreshNetwork();
      }} /> : null}
      {!drawerOpen && selectedConversation && (surface === "home" || surface === "circle" || surface === "clubs") ? <button className="floating-chat" type="button" onClick={() => setDrawerOpen(true)}><MessageCircle aria-hidden="true" /> Reopen {selectedConversation.title}</button> : null}
      {modal === "friend" ? (
        <Modal title="Add a trusted friend" onClose={() => setModal(null)}>
          <FriendInvitePanel
            connected={connectionState === "connected"}
            onConnect={() => setModal("connect")}
            onSent={() => { setToast("Private invitation sent"); void refreshNetwork(); }}
          />
        </Modal>
      ) : null}
      {modal === "club" ? <Modal title="Club created" onClose={() => setModal(null)}><p>Your new club is ready on this device.</p></Modal> : null}
      {modal === "connect" ? (
        <Modal title="Connect SparkyPals" onClose={() => setModal(null)}>
          <DeviceConnectionPanel
            account={networkAccount}
            onConnected={(account) => { setNetworkAccount(account); setConnectionState("connected"); setToast("Your online clubhouse is connected"); }}
            onDisconnected={() => { setNetworkAccount(null); setConnectionState("local"); }}
          />
        </Modal>
      ) : null}
      {incomingCall ? <Modal title={`${incomingCall.mode === "video" ? "Video" : "Voice"} call from ${incomingCall.caller.name}`} onClose={() => setIncomingCall(null)}><div className="incoming-call"><Avatar initials={incomingCall.caller.avatarInitials} color={incomingCall.caller.avatarColor} size="lg" online /><p>{incomingCall.title}{incomingCall.channelName ? ` · #${incomingCall.channelName}` : ""}</p><div><button className="outline-button" type="button" onClick={() => setIncomingCall(null)}>Decline</button><button className="primary-button" type="button" disabled={!incomingTarget} onClick={() => incomingTarget && void startCall(incomingTarget, incomingCall.mode, false)}>Accept</button></div></div></Modal> : null}
      {activeCall && networkAccount ? <CallStage account={networkAccount} target={activeCall.target} mode={activeCall.mode} onLeave={() => setActiveCall(null)} /> : null}
      {toast ? <div className="toast" role="status" onAnimationEnd={() => setToast("")}><Check aria-hidden="true" /> {toast}</div> : null}
    </div>
  );
}
