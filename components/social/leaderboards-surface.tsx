"use client";

import { useEffect, useMemo, useState } from "react";

import {
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  Eye,
  EyeOff,
  HelpCircle,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Trophy,
  UsersRound,
} from "lucide-react";

import { AvatarBadge, Eyebrow, Meter, Panel } from "@/components/social/primitives";
import { cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/types/dashboard";

type LeaderboardScope = "all" | "friends" | "clubs";
type SeasonKey = "current" | "previous";

type SafeLeaderboardEntry = {
  rank: number;
  alias: string;
  avatarInitials: string;
  avatarColor: string;
  score: number;
  level: "Seed" | "Spark" | "Comet" | "Nova";
  badges: string[];
};

type SeasonSummary = {
  id?: string;
  label?: string;
  startsAt?: string;
  endsAt?: string;
};

type ClubOption = {
  id: string;
  name: string;
};

type LeaderboardPayload = {
  entries?: SafeLeaderboardEntry[];
  season?: SeasonSummary;
  currentUserEntry?: SafeLeaderboardEntry | null;
  clubs?: ClubOption[];
  error?: string;
};

type LeaderboardProfileSummary = {
  alias: string;
  optedIn: boolean;
  guardianApproval: "not_required" | "pending" | "approved" | "denied";
};

const scopes: Array<{ id: LeaderboardScope; label: string; detail: string }> = [
  { id: "all", label: "All Players", detail: "Opt-in SparkyPals members" },
  { id: "friends", label: "Friends", detail: "Your trusted circle" },
  { id: "clubs", label: "Clubs", detail: "One private club" },
];

const levelMeta = {
  Seed: { floor: 0, ceiling: 100, color: "#53cda8", tone: "bg-[#e8f8f2] text-[#18735c]" },
  Spark: { floor: 100, ceiling: 250, color: "#35c7ee", tone: "bg-[#e9f8fc] text-[#17748d]" },
  Comet: { floor: 250, ceiling: 500, color: "#8d6deb", tone: "bg-[#f1edff] text-[#684bb2]" },
  Nova: { floor: 500, ceiling: 600, color: "#f6c955", tone: "bg-[#fff5d9] text-[#8b6818]" },
} as const;

const fallbackClubs: ClubOption[] = [
  { id: "club-galaxy-giggles", name: "Galaxy Giggles" },
  { id: "club-study-squad", name: "Study Squad" },
];

const quests = [
  { title: "Creative Relay", detail: "Finish one approved activity with your club.", sparks: 25, color: "bg-[#f0ecff] text-[#6849b8]" },
  { title: "Kindness Loop", detail: "Receive a validated kindness acknowledgement.", sparks: 15, color: "bg-[#e8f8f2] text-[#17745d]" },
  { title: "Team Explorer", detail: "Help complete a cooperative club quest.", sparks: 30, color: "bg-[#fff3d6] text-[#8b6615]" },
];

function levelForScore(score: number): SafeLeaderboardEntry["level"] {
  if (score >= 500) return "Nova";
  if (score >= 250) return "Comet";
  if (score >= 100) return "Spark";
  return "Seed";
}

function legacyToSafe(entries: LeaderboardEntry[]): SafeLeaderboardEntry[] {
  return entries.slice(0, 25).map((entry, index) => ({
    rank: index + 1,
    alias: entry.handle,
    avatarInitials: entry.avatarInitials,
    avatarColor: entry.avatarColor,
    score: Math.max(0, Math.round(entry.overall * 5)),
    level: levelForScore(Math.round(entry.overall * 5)),
    badges: entry.badge ? [entry.badge] : [],
  }));
}

function scoreToNext(entry: SafeLeaderboardEntry) {
  const meta = levelMeta[entry.level];
  if (entry.level === "Nova") return { value: 100, max: 100, label: "Nova level" };
  return {
    value: Math.max(0, entry.score - meta.floor),
    max: meta.ceiling - meta.floor,
    label: `${Math.max(0, meta.ceiling - entry.score)} Sparks to the next level`,
  };
}

function formatSeason(season?: SeasonSummary, selected: SeasonKey = "current") {
  if (season?.label) return season.label;
  if (season?.startsAt && season.endsAt) {
    const formatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
    return `${formatter.format(new Date(season.startsAt))}–${formatter.format(new Date(season.endsAt))}`;
  }
  return selected === "current" ? "This week" : "Previous week";
}

function PodiumCard({ entry, place }: { entry: SafeLeaderboardEntry; place: number }) {
  const placeTone =
    place === 1
      ? "border-[#f0d280] bg-[#fff8df]"
      : place === 2
        ? "border-[#d7def1] bg-[#f7f9ff]"
        : "border-[#efd5cc] bg-[#fff5f1]";
  const iconTone = place === 1 ? "text-[#a8760d]" : place === 2 ? "text-[#65739d]" : "text-[#a8614e]";

  return (
    <article className={cn("relative overflow-hidden rounded-[24px] border p-5", placeTone)}>
      <div className="flex items-start justify-between gap-3">
        <AvatarBadge initials={entry.avatarInitials} color={entry.avatarColor} size="lg" />
        <div className={cn("flex h-10 min-w-10 items-center justify-center gap-1 rounded-full bg-white px-3 text-sm font-black shadow-sm", iconTone)}>
          {place === 1 ? <Crown className="h-4 w-4" /> : null}
          #{place}
        </div>
      </div>
      <p className="mt-4 truncate text-lg font-bold text-[#27315b]">@{entry.alias}</p>
      <div className="mt-3 flex items-end gap-2">
        <strong className="text-3xl tracking-[-0.04em] text-[#17214b]">{entry.score}</strong>
        <span className="pb-1 text-xs font-bold uppercase tracking-[0.14em] text-[#7a8299]">Sparks</span>
      </div>
      <span className={cn("mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold", levelMeta[entry.level].tone)}>
        {entry.level}
      </span>
    </article>
  );
}

export function LeaderboardsSurface({
  initialEntries,
  currentAlias,
}: {
  initialEntries: LeaderboardEntry[];
  currentAlias: string;
}) {
  const fallbackEntries = useMemo(() => legacyToSafe(initialEntries), [initialEntries]);
  const [scope, setScope] = useState<LeaderboardScope>("all");
  const [seasonKey, setSeasonKey] = useState<SeasonKey>("current");
  const [entries, setEntries] = useState<SafeLeaderboardEntry[]>(fallbackEntries);
  const [currentUserEntry, setCurrentUserEntry] = useState<SafeLeaderboardEntry | null>(
    fallbackEntries.find((entry) => entry.alias === currentAlias) ?? null,
  );
  const [season, setSeason] = useState<SeasonSummary | undefined>();
  const [clubs, setClubs] = useState<ClubOption[]>(fallbackClubs);
  const [clubId, setClubId] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("Scores reward approved activities and cooperative kindness—not time online.");
  const [profile, setProfile] = useState<LeaderboardProfileSummary | null>(null);
  const [aliasDraft, setAliasDraft] = useState(currentAlias);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState("Choose whether your approved alias appears on shared boards.");
  const selectedClubId = scope === "clubs" ? clubId || clubs[0]?.id : undefined;

  useEffect(() => {
    const controller = new AbortController();
    async function loadProfile() {
      try {
        const response = await fetch("/api/v2/leaderboards/me", { cache: "no-store", signal: controller.signal });
        const payload = (await response.json().catch(() => ({}))) as { profile?: LeaderboardProfileSummary };
        if (!response.ok || !payload.profile) return;
        setProfile(payload.profile);
        setAliasDraft(payload.profile.alias);
      } catch {
        // The board remains readable when the participation profile is unavailable.
      }
    }
    void loadProfile();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ scope, season: seasonKey });
    if (selectedClubId) query.set("clubId", selectedClubId);

    async function loadBoard() {
      setLoading(true);
      try {
        const response = await fetch(`/api/v2/leaderboards?${query.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => ({}))) as LeaderboardPayload;
        if (!response.ok) throw new Error(payload.error ?? "This board is not available yet.");

        setEntries(payload.entries ?? []);
        setCurrentUserEntry(payload.currentUserEntry ?? null);
        setSeason(payload.season);
        if (payload.clubs?.length) {
          setClubs(payload.clubs);
          if (!clubId) setClubId(payload.clubs[0].id);
        }
        setNotice(
          seasonKey === "current"
            ? "Scores reward approved activities and cooperative kindness—not time online."
            : "Previous weeks stay visible as a celebration. Nothing is taken away.",
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        if (scope === "all" && seasonKey === "current") {
          setEntries(fallbackEntries);
          setCurrentUserEntry(fallbackEntries.find((entry) => entry.alias === currentAlias) ?? null);
        } else {
          setEntries([]);
          setCurrentUserEntry(null);
        }
        setNotice(error instanceof Error ? error.message : "This board is not available yet.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadBoard();
    return () => controller.abort();
  }, [clubId, currentAlias, fallbackEntries, scope, seasonKey, selectedClubId]);

  async function saveParticipation(nextOptedIn = profile?.optedIn ?? false) {
    if (!profile || profileBusy) return;
    setProfileBusy(true);
    setProfileNotice("Saving your board choice…");
    try {
      const response = await fetch("/api/v2/leaderboards/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alias: aliasDraft.trim(), optedIn: nextOptedIn }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        profile?: LeaderboardProfileSummary;
        error?: string;
        message?: string;
      };
      if (!response.ok || !payload.profile) {
        throw new Error(payload.message ?? payload.error ?? "Could not update board participation.");
      }
      setProfile(payload.profile);
      setAliasDraft(payload.profile.alias);
      setProfileNotice(
        nextOptedIn && payload.profile.guardianApproval === "pending"
          ? "Saved. Your alias will appear after guardian approval."
          : nextOptedIn
            ? "You are sharing your approved alias on eligible boards."
            : "You are hidden from shared leaderboards.",
      );
    } catch (error) {
      setProfileNotice(error instanceof Error ? error.message : "Could not update board participation.");
    } finally {
      setProfileBusy(false);
    }
  }

  const podium = entries.slice(0, 3);
  const tableEntries = entries.slice(0, 25);

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden border-[#e3dff1] bg-[#fffdf8]">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#fff3cd] px-3 py-2 text-xs font-bold text-[#8a6516]">
              <Trophy className="h-4 w-4" />
              Weekly Sparks season
            </div>
            <h2 className="mt-4 text-4xl font-bold leading-[1.02] tracking-[-0.05em] text-[#17214b] sm:text-5xl">
              Shine together, without the pressure.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#68728e]">
              Celebrate approved activities, teamwork, and kindness. Your journal, private goals, messages, and
              time online never count.
            </p>
          </div>
          <div className="rounded-[22px] border border-[#dfe5f2] bg-white p-4 shadow-sm">
            <Eyebrow>Season</Eyebrow>
            <div className="mt-3 flex rounded-full bg-[#f1f4fa] p-1" role="group" aria-label="Leaderboard season">
              {(["current", "previous"] as SeasonKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSeasonKey(key)}
                  className={cn(
                    "min-h-11 rounded-full px-4 text-sm font-bold",
                    seasonKey === key ? "bg-white text-[#27315c] shadow-sm" : "text-[#737d98]",
                  )}
                  aria-pressed={seasonKey === key}
                >
                  {key === "current" ? "This week" : "Previous"}
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#737d98]">
              <CalendarDays className="h-4 w-4" />
              {formatSeason(season, seasonKey)} · UTC
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Leaderboard scope">
            {scopes.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={scope === item.id}
                onClick={() => setScope(item.id)}
                className={cn(
                  "min-h-12 rounded-full border px-5 text-sm font-bold",
                  scope === item.id
                    ? "border-[#7b69e8] bg-[#7360df] text-white shadow-[0_10px_22px_rgba(115,96,223,0.22)]"
                    : "border-[#dfe4ee] bg-white text-[#59637f]",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          {scope === "clubs" ? (
            <label className="relative block min-w-[220px]">
              <span className="sr-only">Choose a private club</span>
              <select
                value={clubId || clubs[0]?.id || ""}
                onChange={(event) => setClubId(event.target.value)}
                className="min-h-12 w-full appearance-none rounded-full border border-[#dfe4ee] bg-white px-4 pr-10 text-sm font-bold text-[#3e496c] outline-none"
              >
                {clubs.map((club) => (
                  <option key={club.id} value={club.id}>{club.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-3.5 h-5 w-5 text-[#7a849d]" />
            </label>
          ) : null}
        </div>
      </Panel>

      <div role="status" aria-live="polite" aria-busy={loading} className="rounded-[18px] border border-[#dce5f1] bg-white px-4 py-3 text-sm text-[#64708f]">
        {loading ? "Updating this board…" : notice}
      </div>

      {podium.length ? (
        <div className="grid gap-3 md:grid-cols-3">
          {podium.map((entry, index) => <PodiumCard key={`${entry.rank}-${entry.alias}`} entry={entry} place={index + 1} />)}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_340px]">
        <Panel>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Eyebrow>{scopes.find((item) => item.id === scope)?.label}</Eyebrow>
              <h3 className="mt-2 text-2xl font-bold text-[#17214b]">
                {loading ? "Gathering the board…" : `${tableEntries.length} bright spots`}
              </h3>
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#eef9f5] px-4 text-xs font-bold text-[#1d775f]">
              <ShieldCheck className="h-4 w-4" />
              Alias only
            </span>
          </div>

          {tableEntries.length ? (
            <ol className="mt-5 space-y-2" aria-label={`${scope} leaderboard`}>
              {tableEntries.map((entry) => {
                const progress = scoreToNext(entry);
                const isCurrent = entry.alias === currentAlias;
                return (
                  <li
                    key={`${entry.rank}-${entry.alias}`}
                    className={cn(
                      "grid min-h-[78px] items-center gap-3 rounded-[20px] border px-4 py-3 sm:grid-cols-[48px_minmax(0,1fr)_150px_96px]",
                      isCurrent ? "border-[#9b8cec] bg-[#f5f2ff]" : "border-[#e4e8f1] bg-[#fbfcfe]",
                    )}
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-white text-sm font-black text-[#59637d] shadow-sm">
                      {entry.rank}
                    </span>
                    <div className="flex min-w-0 items-center gap-3">
                      <AvatarBadge initials={entry.avatarInitials} color={entry.avatarColor} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#27315b]">
                          @{entry.alias} {isCurrent ? <span className="text-[#7659db]">(you)</span> : null}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {entry.badges.slice(0, 2).map((badge) => (
                            <span key={badge} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#6f7892]">{badge}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="hidden sm:block">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[#7c859c]">
                        <span>{entry.level}</span>
                        <span>{progress.label}</span>
                      </div>
                      <Meter
                        value={progress.value}
                        max={progress.max}
                        ariaLabel={`${entry.alias} level progress`}
                        className="mt-2"
                        fillClassName="bg-[#7461df]"
                      />
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-black text-[#17214b]">{entry.score}</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7c859c]">Sparks</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="mt-5 rounded-[22px] border border-dashed border-[#d8dfed] bg-[#f8fafe] px-6 py-10 text-center">
              <UsersRound className="mx-auto h-8 w-8 text-[#8b95ad]" />
              <h4 className="mt-3 text-lg font-bold text-[#344064]">No one is on this board yet</h4>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#76809b]">
                When eligible members opt in, their approved alias and Sparks will appear here.
              </p>
            </div>
          )}

          {currentUserEntry && !tableEntries.some((entry) => entry.alias === currentUserEntry.alias) ? (
            <div className="mt-4 rounded-[20px] border border-[#9b8cec] bg-[#f5f2ff] px-4 py-4">
              <Eyebrow className="text-[#7659c0]">Your place</Eyebrow>
              <div className="mt-2 flex items-center justify-between gap-4">
                <p className="font-bold text-[#352b63]">#{currentUserEntry.rank} · @{currentUserEntry.alias}</p>
                <p className="text-lg font-black text-[#352b63]">{currentUserEntry.score} Sparks</p>
              </div>
            </div>
          ) : null}
        </Panel>

        <div className="space-y-4">
          <Panel className="border-[#ded7f1] bg-[#f8f5ff]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Eyebrow className="text-[#7056b4]">My board visibility</Eyebrow>
                <h3 className="mt-2 text-xl font-bold text-[#332b59]">
                  {profile?.optedIn ? "Sharing an alias" : "Hidden by default"}
                </h3>
              </div>
              <div className="grid h-11 w-11 place-items-center rounded-[15px] bg-white text-[#7659c0]">
                {profile?.optedIn ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
              </div>
            </div>
            {profile ? (
              <>
                <label className="mt-4 block">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#746c89]">Approved alias</span>
                  <input
                    value={aliasDraft}
                    onChange={(event) => setAliasDraft(event.target.value)}
                    minLength={3}
                    maxLength={24}
                    className="min-h-12 w-full rounded-[16px] border border-[#ddd7ea] bg-white px-4 text-sm font-bold text-[#342d55] outline-none"
                    aria-describedby="leaderboard-profile-status"
                  />
                </label>
                {profile.guardianApproval === "pending" ? (
                  <p className="mt-3 rounded-[14px] border border-[#eadbb4] bg-[#fff8e5] px-3 py-2 text-xs font-semibold leading-5 text-[#7f6425]">
                    Guardian approval is required before this alias can appear.
                  </p>
                ) : null}
                {profile.guardianApproval === "denied" ? (
                  <p className="mt-3 rounded-[14px] border border-[#eccfca] bg-[#fff4f1] px-3 py-2 text-xs font-semibold leading-5 text-[#8c4f46]">
                    Shared-board participation is not approved for this profile.
                  </p>
                ) : null}
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
                  <button
                    type="button"
                    disabled={profileBusy || profile.guardianApproval === "denied"}
                    onClick={() => void saveParticipation(!profile.optedIn)}
                    className={cn(
                      "min-h-11 rounded-full px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-55",
                      profile.optedIn ? "border border-[#d9d2ea] bg-white text-[#5d527a]" : "bg-[#7360df] text-white",
                    )}
                  >
                    {profileBusy ? "Saving…" : profile.optedIn ? "Hide my alias" : "Join the board"}
                  </button>
                  <button
                    type="button"
                    disabled={profileBusy || aliasDraft.trim() === profile.alias}
                    onClick={() => void saveParticipation()}
                    className="min-h-11 rounded-full border border-[#d9d2ea] bg-white px-4 text-sm font-bold text-[#5d527a] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Save alias
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm leading-6 text-[#736b88]" role="status">Participation settings are loading. Your profile stays hidden unless you choose to opt in.</p>
            )}
            <p id="leaderboard-profile-status" role="status" className="mt-3 text-xs leading-5 text-[#756d89]">{profileNotice}</p>
          </Panel>

          <Panel className="border-[#e8dfc9] bg-[#fffaf0]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Eyebrow className="text-[#896717]">Weekly quests</Eyebrow>
                <h3 className="mt-2 text-xl font-bold text-[#3b3550]">Earn Sparks together</h3>
              </div>
              <Sparkles className="h-6 w-6 text-[#b58416]" />
            </div>
            <div className="mt-4 space-y-3">
              {quests.map((quest, index) => (
                <article key={quest.title} className="rounded-[18px] border border-[#e9e1d1] bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className={cn("grid h-10 w-10 place-items-center rounded-[14px]", quest.color)}>
                      {index === 0 ? <Sparkles className="h-5 w-5" /> : index === 1 ? <Check className="h-5 w-5" /> : <UsersRound className="h-5 w-5" />}
                    </div>
                    <span className="rounded-full bg-[#fff5d9] px-2.5 py-1 text-xs font-black text-[#896717]">+{quest.sparks}</span>
                  </div>
                  <h4 className="mt-3 text-sm font-bold text-[#3d3a50]">{quest.title}</h4>
                  <p className="mt-1 text-xs leading-5 text-[#7c7584]">{quest.detail}</p>
                </article>
              ))}
            </div>
          </Panel>

          <Panel className="border-[#dbe5f5] bg-[#f7f9ff]">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-[#4770c7]" />
              <h3 className="font-bold text-[#2e3a66]">How scoring works</h3>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-[#687390]">
              <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2a987b]" /> Approved activities and team quests use daily caps.</li>
              <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2a987b]" /> Kindness Sparks require a validated acknowledgement.</li>
              <li className="flex gap-2"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#7659c0]" /> No messages, time online, journals, or goals are scored.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
