"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookHeart,
  CloudOff,
  Download,
  HardDrive,
  Lightbulb,
  LockKeyhole,
  MonitorUp,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { NexMascot } from "@/components/social/brand";
import { Eyebrow, Panel } from "@/components/social/primitives";
import type { AuthUser } from "@/types/dashboard";

const reflectionPrompts = [
  "What felt a little easier today?",
  "What do you want to remember tomorrow?",
  "Who helped you feel welcome?",
];

export function JournalSurface({ user }: { user: AuthUser }) {
  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden border-[#ded5fa] bg-[#f7f3ff] p-0">
        <div className="grid min-h-[330px] lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
          <div className="flex flex-col justify-center px-6 py-8 sm:px-9">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#dcd3f8] bg-white px-3 py-2 text-xs font-bold text-[#6c4fba]">
              <LockKeyhole className="h-4 w-4" />
              Private on this device
            </div>
            <h2 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.02] tracking-[-0.05em] text-[#17214b] sm:text-5xl">
              Your thoughts belong to you.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#65708f]">
              @{user.handle}&apos;s journal is available inside the SparkyPals desktop app, where entries are
              encrypted and saved locally. This web page never downloads or displays your writing.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="sparkypals://journal"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#7757d8] px-6 text-sm font-bold text-white shadow-[0_12px_28px_rgba(119,87,216,0.24)]"
              >
                <MonitorUp className="h-4 w-4" />
                Open Journal
              </a>
              <Link
                href="/download"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#d9d1ef] bg-white px-6 text-sm font-bold text-[#4a397c]"
              >
                <Download className="h-4 w-4" />
                Get the desktop app
              </Link>
            </div>
          </div>
          <div className="relative flex min-h-[285px] items-end overflow-hidden bg-[#ede7ff] px-6 pt-6">
            <div className="absolute left-5 top-5 rounded-[18px] border border-white/80 bg-white/90 px-4 py-3 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-bold text-[#4c3d7d]">
                <CloudOff className="h-4 w-4 text-[#7757d8]" />
                No cloud journal
              </p>
              <p className="mt-1 max-w-52 text-xs leading-5 text-[#756a91]">
                Guardians and leaderboards cannot read or score entries.
              </p>
            </div>
            <NexMascot pose="idle" compact className="-mb-14 ml-auto max-w-[255px]" />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow className="text-[#7659c0]">Inside the desktop Journal</Eyebrow>
              <h3 className="mt-2 text-2xl font-bold text-[#17214b]">A calmer place to write</h3>
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#eef9f5] px-4 text-sm font-bold text-[#1c7a61]">
              <ShieldCheck className="h-4 w-4" />
              Local vault ready
            </span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: BookHeart,
                title: "Write without distractions",
                detail: "A focused canvas, moods, favorites, and drafts that recover after a restart.",
                tone: "bg-[#f2edff] text-[#7152c2]",
              },
              {
                icon: HardDrive,
                title: "Saved on your computer",
                detail: "Encrypted entries stay in your local vault and work even when you are offline.",
                tone: "bg-[#eaf8f5] text-[#19745e]",
              },
              {
                icon: Sparkles,
                title: "Nex prompts, not judgment",
                detail: "Optional offline prompts support your own voice. Nothing is uploaded for reflection.",
                tone: "bg-[#fff6dd] text-[#936b12]",
              },
            ].map(({ icon: Icon, title, detail, tone }) => (
              <article key={title} className="rounded-[22px] border border-[#e5e3ed] bg-[#fbfbfe] p-4">
                <div className={`grid h-11 w-11 place-items-center rounded-[15px] ${tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h4 className="mt-4 text-base font-bold text-[#26315c]">{title}</h4>
                <p className="mt-2 text-sm leading-6 text-[#727b98]">{detail}</p>
              </article>
            ))}
          </div>
        </Panel>

        <Panel className="border-[#eadff7] bg-[#fffdfd]">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-[15px] bg-[#f2edff] text-[#7659c0]">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <Eyebrow className="text-[#7659c0]">A gentle starting point</Eyebrow>
              <h3 className="mt-1 text-lg font-bold text-[#26315c]">Try a private prompt</h3>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {reflectionPrompts.map((prompt) => (
              <div key={prompt} className="rounded-[16px] border border-[#e8e2f2] bg-[#faf8ff] px-4 py-3 text-sm font-semibold leading-6 text-[#5f5774]">
                {prompt}
              </div>
            ))}
          </div>
          <a href="sparkypals://journal" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#6647bd]">
            Continue privately in the app
            <ArrowRight className="h-4 w-4" />
          </a>
        </Panel>
      </div>

      <div role="status" className="rounded-[20px] border border-[#dfe5f0] bg-white px-5 py-4 text-sm leading-6 text-[#66708e]">
        <strong className="text-[#2d385f]">Web privacy boundary:</strong> this page does not request journal
        entries, entry bodies, reflections, or draft content from any SparkyPals API.
      </div>
    </div>
  );
}
