"use client";

import { useState } from "react";

import { AlertTriangle, PenLine, Trophy, UserRound } from "lucide-react";

import { Eyebrow, Panel } from "@/components/social/primitives";
import { cn } from "@/lib/utils";
import type { ProfileViewModel } from "@/types/dashboard";

export function ProfileSurface({ initialProfile }: { initialProfile: ProfileViewModel }) {
  const [profile, setProfile] = useState(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.user.name);
  const [statusText, setStatusText] = useState(initialProfile.user.currentStatus);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveProfile() {
    if (!displayName.trim()) {
      setFeedback("Display name cannot be empty.");
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          currentStatus: statusText.trim(),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        user?: ProfileViewModel["user"];
        error?: string;
      };

      if (!response.ok || !payload.user) {
        throw new Error(payload.error ?? "Unable to update profile.");
      }

      setProfile((current) => ({ ...current, user: payload.user! }));
      setDisplayName(payload.user.name);
      setStatusText(payload.user.currentStatus);
      setFeedback("Profile updated.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden p-0">
        <div className="relative h-36 bg-[linear-gradient(115deg,#3272ff_0%,#6b5bff_52%,#b14dff_100%)]">
          <button
            type="button"
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-2xl border border-white/20 bg-slate-900/40 text-white"
          >
            <PenLine className="h-4 w-4" />
          </button>
        </div>
        <div className="grid gap-4 border-t border-white/10 px-5 pb-5 pt-4 sm:grid-cols-[1fr_auto]">
          <div className="flex items-center gap-4">
            <div
              className="grid h-20 w-20 shrink-0 place-items-center rounded-full text-4xl font-semibold text-white"
              style={{ backgroundImage: profile.user.avatarColor }}
            >
              {profile.user.avatarInitials}
            </div>
            <div>
              <h2 className="text-3xl font-semibold tracking-[-0.05em] text-white">{profile.user.name}</h2>
              <p className="mt-1 text-base font-semibold text-slate-300">@{profile.user.handle}</p>
            </div>
          </div>
          <div className="grid gap-0 overflow-hidden rounded-[20px] border border-white/12 bg-white/[0.03] sm:grid-cols-2">
            <div className="px-6 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                Sparky Score
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-white">
                {profile.sparkyScore}
              </p>
            </div>
            <div className="border-l border-white/10 px-6 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Joined</p>
              <p className="mt-2 text-xl font-semibold tracking-[-0.03em] text-white">
                {profile.joinedLabel}
              </p>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel>
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-300" />
              <Eyebrow>My badges</Eyebrow>
            </div>
            <div className="mt-5 space-y-3">
              {profile.badges.map((badge) => (
                <div key={badge.id} className="rounded-[22px] border border-white/8 bg-white/[0.04] p-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "h-12 w-12 rounded-full",
                        badge.tone === "blue" && "bg-blue-500/30",
                        badge.tone === "green" && "bg-emerald-500/30",
                        badge.tone === "purple" && "bg-purple-500/30",
                      )}
                    />
                    <div>
                      <p className="text-xl font-semibold text-white">{badge.title}</p>
                      <p className="mt-1 text-sm text-slate-300">{badge.detail}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-cyan-300" />
              <Eyebrow>Social stats</Eyebrow>
            </div>
            <div className="mt-4 divide-y divide-white/8 rounded-[22px] border border-white/8 bg-white/[0.04] px-4">
              {[
                { label: "Friends", value: profile.stats.friends },
                { label: "Servers", value: profile.stats.servers },
                { label: "Journal entries", value: profile.stats.journalEntries },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between py-4">
                  <p className="text-sm font-semibold text-slate-300">
                    {item.label}
                  </p>
                  <p className="text-2xl font-semibold text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <h3 className="text-2xl font-semibold tracking-[-0.04em] text-white">Account details</h3>
            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Display name
                </span>
                <div className="flex gap-3">
                  <input
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="w-full rounded-[16px] border border-white/10 bg-[#111d3c] px-4 py-3 text-base font-semibold text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void saveProfile()}
                    disabled={saving}
                    className="rounded-[16px] border border-white/10 bg-[#2968f2] px-6 py-3 text-sm font-semibold text-white"
                  >
                    {saving ? "Saving..." : "Update"}
                  </button>
                </div>
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Username (Handle)
                </span>
                <input
                  value={`@ ${profile.user.handle}`}
                  readOnly
                  className="w-full rounded-[16px] border border-white/10 bg-[#0f1a38] px-4 py-3 text-base font-semibold text-slate-400 outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Connected email
                </span>
                <input
                  value={profile.user.email}
                  readOnly
                  className="w-full rounded-[16px] border border-white/10 bg-[#0f1a38] px-4 py-3 text-base font-semibold text-slate-400 outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  Current status
                </span>
                <input
                  value={statusText}
                  onChange={(event) => setStatusText(event.target.value)}
                  className="w-full rounded-[16px] border border-white/10 bg-[#111d3c] px-4 py-3 text-base font-medium text-white outline-none"
                />
              </label>
              {feedback ? (
                <p className="rounded-[12px] border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
                  {feedback}
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel className="border-rose-500/30 bg-[radial-gradient(circle_at_top,rgba(208,43,89,0.16),transparent_35%),linear-gradient(180deg,rgba(54,8,21,0.9),rgba(26,8,15,0.94))]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-300" />
              <Eyebrow className="text-rose-300">Account removal</Eyebrow>
            </div>
            <p className="mt-4 text-base leading-7 text-rose-100">
              If you want to leave SparkyPals, you can permanently delete your account. This will
              erase all your messages, journal entries, and progress scores. This action is intentionally kept separate from everyday profile controls.
            </p>
            <button
              type="button"
              className="mt-5 rounded-[16px] border border-rose-400/40 bg-transparent px-4 py-2 text-sm font-semibold text-rose-700"
            >
              Delete Account
            </button>
          </Panel>
        </div>
      </div>
    </div>
  );
}
