"use client";

import { useState } from "react";

import { Clock3, MessageSquare, Shield, ShieldBan } from "lucide-react";

import { AvatarBadge, Eyebrow, Panel } from "@/components/social/primitives";
import { formatRelativeTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { BlockedAccountView, SafetySettings } from "@/types/dashboard";

const DM_SCOPE_LABEL: Record<SafetySettings["dmScope"], string> = {
  friends_only: "Friends Only",
  friends_and_mutuals: "Friends + Mutuals",
  everyone: "Everyone",
};

function Toggle({
  checked,
  onClick,
  disabled,
  label,
}: {
  checked: boolean;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cn(
        "relative inline-flex h-8 w-14 items-center rounded-full border transition",
        checked
          ? "border-emerald-300/35 bg-emerald-400/20"
          : "border-white/12 bg-white/[0.06]",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span
        className={cn(
          "absolute h-6 w-6 rounded-full bg-white transition",
          checked ? "left-[30px]" : "left-[3px]",
        )}
      />
    </button>
  );
}

export function SafetySurface({
  initialSettings,
  initialBlockedAccounts,
}: {
  initialSettings: SafetySettings;
  initialBlockedAccounts: BlockedAccountView[];
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [blockedAccounts, setBlockedAccounts] = useState(initialBlockedAccounts);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function updateSettings(partial: Partial<SafetySettings>) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/safety/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        settings?: SafetySettings;
        blockedAccounts?: BlockedAccountView[];
        error?: string;
      };

      if (!response.ok || !payload.settings) {
        throw new Error(payload.error ?? "Unable to update safety settings.");
      }

      setSettings(payload.settings);
      if (Array.isArray(payload.blockedAccounts)) {
        setBlockedAccounts(payload.blockedAccounts);
      }
      setFeedback("Safety settings updated.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to update safety settings.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock(userId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/safety/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId, blocked: false }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to update block list.");
      }

      const refreshed = await fetch("/api/safety/settings");
      const refreshedPayload = (await refreshed.json().catch(() => ({}))) as {
        blockedAccounts?: BlockedAccountView[];
      };
      if (Array.isArray(refreshedPayload.blockedAccounts)) {
        setBlockedAccounts(refreshedPayload.blockedAccounts);
      }
      setFeedback("Blocked accounts updated. You can manage them below anytime.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to update block list.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="border-emerald-300/25 bg-[radial-gradient(circle_at_12%_18%,rgba(54,221,163,0.16),transparent_35%),linear-gradient(180deg,rgba(7,46,40,0.9),rgba(5,28,33,0.92))]">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-[20px] border border-emerald-300/30 bg-emerald-300/10 text-emerald-200">
            <Shield className="h-8 w-8" />
          </div>
          <div>
            <Eyebrow className="text-emerald-200">Safety Center</Eyebrow>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-white">
              Your Digital Boundaries
            </h2>
            <p className="mt-2 text-lg text-slate-200">
              Control who can talk to you, what content you see, and review your reports.
            </p>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-cyan-300" />
            <h3 className="text-2xl font-semibold tracking-[-0.04em] text-white">Direct messages</h3>
          </div>
          <div className="mt-5 space-y-3">
            <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-white">Who can send you a DM?</p>
                  <p className="mt-1 text-base text-slate-300">
                    Control who starts new private chats with you.
                  </p>
                </div>
                <select
                  aria-label="Who can send you a direct message"
                  value={settings.dmScope}
                  onChange={(event) =>
                    void updateSettings({
                      dmScope: event.target.value as SafetySettings["dmScope"],
                    })
                  }
                  disabled={busy}
                  className="rounded-[12px] border border-white/12 bg-[#1a2347] px-3 py-2 text-lg font-semibold text-white"
                >
                  {Object.entries(DM_SCOPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-white">Safe content filter</p>
                  <p className="mt-1 text-base text-slate-300">
                    AI automatically blurs mean or explicit messages.
                  </p>
                </div>
                <Toggle
                  checked={settings.safeContentFilter}
                  disabled={busy}
                  label="Safe content filter"
                  onClick={() =>
                    void updateSettings({ safeContentFilter: !settings.safeContentFilter })
                  }
                />
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-cyan-300" />
            <h3 className="text-2xl font-semibold tracking-[-0.04em] text-white">Time & focus</h3>
          </div>
          <div className="mt-5 space-y-3">
            <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-white">Daily time limit</p>
                  <p className="mt-1 text-base text-slate-300">
                    Receive a gentle nudge when time is up.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-[10px] bg-emerald-400/20 px-3 py-2 text-lg font-semibold text-emerald-200">
                    {settings.dailyTimeLimitHours} Hours
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void updateSettings({
                        dailyTimeLimitHours:
                          settings.dailyTimeLimitHours >= 4
                            ? 2
                            : settings.dailyTimeLimitHours + 1,
                      })
                    }
                    disabled={busy}
                    className="rounded-[10px] border border-white/12 bg-[#1a2347] px-3 py-2 text-lg font-semibold text-white"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-white">Quiet hours</p>
                  <p className="mt-1 text-base text-slate-300">Pause all notifications during sleep schedule.</p>
                </div>
                <Toggle
                  checked={settings.quietHoursEnabled}
                  disabled={busy}
                  label="Quiet hours"
                  onClick={() =>
                    void updateSettings({ quietHoursEnabled: !settings.quietHoursEnabled })
                  }
                />
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldBan className="h-4 w-4 text-slate-300" />
            <h3 className="text-2xl font-semibold tracking-[-0.04em] text-white">Blocked accounts</h3>
          </div>
          <span className="rounded-full border border-white/12 bg-white/[0.05] px-4 py-1.5 text-sm font-semibold text-slate-200">
            {blockedAccounts.length} user{blockedAccounts.length === 1 ? "" : "s"} blocked
          </span>
        </div>
        <div className="mt-5 space-y-3">
          {blockedAccounts.length ? (
            blockedAccounts.map((entry) => (
              <div
                key={entry.userId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-white/10 bg-white/[0.04] p-4"
              >
                <div className="flex items-center gap-3">
                  <AvatarBadge initials={entry.avatarInitials} color={entry.avatarColor} />
                  <div>
                    <p className="text-lg font-semibold text-white">{entry.name}</p>
                    <p className="text-base text-slate-300">
                      Blocked {formatRelativeTime(entry.blockedAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void toggleBlock(entry.userId)}
                  className="rounded-[12px] border border-white/12 bg-[#243356] px-5 py-2 text-sm font-semibold text-slate-100"
                >
                  Unblock
                </button>
              </div>
            ))
          ) : (
            <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-4 text-base text-slate-300">
              No blocked accounts right now.
            </div>
          )}
        </div>
        {feedback ? (
          <p role="status" className="mt-4 rounded-[12px] border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
            {feedback}
          </p>
        ) : null}
      </Panel>
    </div>
  );
}
