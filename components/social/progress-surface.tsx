"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  CheckCircle2,
  CloudOff,
  Download,
  Flame,
  Footprints,
  LockKeyhole,
  MonitorUp,
  PauseCircle,
  Target,
} from "lucide-react";

import { NexMascot } from "@/components/social/brand";
import { Eyebrow, Meter, Panel } from "@/components/social/primitives";
import type { AuthUser } from "@/types/dashboard";

const goalTemplates = [
  { title: "Read for 20 minutes", cadence: "Daily habit", progress: 68, icon: CalendarCheck2, tone: "bg-[#e8f8f3] text-[#19745e]" },
  { title: "Finish my art project", cadence: "One-time milestone", progress: 42, icon: Target, tone: "bg-[#edf2ff] text-[#2e62cc]" },
  { title: "Practice 5 sessions", cadence: "Target count", progress: 80, icon: Footprints, tone: "bg-[#fff5df] text-[#936713]" },
];

export function ProgressSurface({ user }: { user: AuthUser }) {
  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden border-[#d9ede8] bg-[#f0fbf7] p-0">
        <div className="grid min-h-[330px] lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <div className="flex flex-col justify-center px-6 py-8 sm:px-9">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#cde8df] bg-white px-3 py-2 text-xs font-bold text-[#22745f]">
              <LockKeyhole className="h-4 w-4" />
              Only you can see your goals
            </div>
            <h2 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.02] tracking-[-0.05em] text-[#17214b] sm:text-5xl">
              Grow at your own pace.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#65708f]">
              Set habits, count small steps, and celebrate milestones without comparing yourself to anyone else.
              @{user.handle}&apos;s goals live in the encrypted desktop vault.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="sparkypals://progress"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#248f75] px-6 text-sm font-bold text-white shadow-[0_12px_28px_rgba(36,143,117,0.22)]"
              >
                <MonitorUp className="h-4 w-4" />
                Open my goals
              </a>
              <Link
                href="/download"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#cfe5de] bg-white px-6 text-sm font-bold text-[#286653]"
              >
                <Download className="h-4 w-4" />
                Get the desktop app
              </Link>
            </div>
          </div>
          <div className="relative flex min-h-[280px] items-end overflow-hidden bg-[#e3f6ef] px-5 pt-5">
            <div className="absolute left-5 top-5 z-10 rounded-[18px] border border-white/80 bg-white/90 px-4 py-3 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-bold text-[#276b5a]">
                <CloudOff className="h-4 w-4 text-[#2a9b7e]" />
                Private, even offline
              </p>
              <p className="mt-1 max-w-52 text-xs leading-5 text-[#668078]">Goals never add points to public boards.</p>
            </div>
            <NexMascot pose="success" compact className="-mb-14 ml-auto max-w-[255px]" />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_320px]">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow className="text-[#247b65]">Desktop goal preview</Eyebrow>
              <h3 className="mt-2 text-2xl font-bold text-[#17214b]">Three ways to make progress</h3>
              <p className="mt-2 text-sm leading-6 text-[#6c7693]">Your real goal names and history never load on the web.</p>
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#eef4ff] px-4 text-sm font-bold text-[#3860aa]">
              <PauseCircle className="h-4 w-4" />
              Missed days pause
            </span>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {goalTemplates.map(({ title, cadence, progress, icon: Icon, tone }) => (
              <article key={title} className="rounded-[22px] border border-[#e1e8e6] bg-[#fbfefd] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className={`grid h-11 w-11 place-items-center rounded-[15px] ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold text-[#6b7590]">{progress}%</span>
                </div>
                <h4 className="mt-4 text-base font-bold text-[#27315b]">{title}</h4>
                <p className="mt-1 text-xs font-semibold text-[#7a849f]">{cadence}</p>
                <Meter
                  value={progress}
                  ariaLabel={`${title} preview progress`}
                  className="mt-4 bg-[#e1eee9]"
                  fillClassName="bg-[#3db595]"
                />
              </article>
            ))}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="border-[#e7decb] bg-[#fffaf0]">
            <Eyebrow className="text-[#8a671d]">Your rhythm, not a race</Eyebrow>
            <div className="mt-4 flex items-center gap-4">
              <div className="grid h-14 w-14 place-items-center rounded-[18px] bg-[#fff0c8] text-[#9d7110]">
                <Flame className="h-7 w-7" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#373354]">Gentle streaks</p>
                <p className="mt-1 text-sm text-[#776f81]">Keep what you earned. Restart when ready.</p>
              </div>
            </div>
          </Panel>
          <Panel className="border-[#dce6fb] bg-[#f5f8ff]">
            <Eyebrow>Private Growth Badges</Eyebrow>
            <div className="mt-4 space-y-3">
              {["Steady Starter", "Comeback Spark", "Goal Explorer"].map((badge) => (
                <div key={badge} className="flex min-h-12 items-center gap-3 rounded-[16px] border border-[#dce4f3] bg-white px-3 text-sm font-bold text-[#3d496e]">
                  <BadgeCheck className="h-5 w-5 text-[#3b72db]" />
                  {badge}
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Panel className="flex flex-col gap-4 border-[#dce8e4] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2a987b]" />
          <div>
            <p className="font-bold text-[#2e385f]">Personal goals and public Sparks stay separate.</p>
            <p className="mt-1 text-sm leading-6 text-[#6f7894]">
              Journal entries, goal titles, notes, completion history, and private badges never become leaderboard events.
            </p>
          </div>
        </div>
        <Link href="/leaderboards" className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-bold text-[#2c61c4]">
          See the community board
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Panel>
    </div>
  );
}
