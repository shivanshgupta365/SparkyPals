import Link from "next/link";

import { Flag, Lock, ShieldBan, ShieldCheck, VolumeX } from "lucide-react";

import { SparkyPalsLogo } from "@/components/social/brand";
import { Panel } from "@/components/social/primitives";

const safeguards = [
  {
    title: "In-context reports",
    detail: "Every chat message and every live room surface leaves report actions visible instead of hiding them in overflow menus.",
    icon: Flag,
  },
  {
    title: "Mute + block immediately",
    detail: "Children can reduce noise or remove a user from view without leaving the conversation they were using.",
    icon: VolumeX,
  },
  {
    title: "Rules tied to servers",
    detail: "Every server carries readable rules in the same shell used for messaging, voice, and video.",
    icon: ShieldCheck,
  },
  {
    title: "Private journal by default",
    detail: "AI Journal entries stay inside the journal and never spill into public rooms or rankings.",
    icon: Lock,
  },
  {
    title: "Future guardian hooks ready",
    detail: "Guardian flows are deferred, but the route/API structure leaves room for them cleanly.",
    icon: ShieldBan,
  },
];

export function SafetyPage() {
  return (
    <main className="relative overflow-hidden px-4 pb-12 pt-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-white/65 bg-white/80 px-5 py-4 shadow-[0_20px_60px_rgba(89,116,177,0.14)] backdrop-blur-xl">
          <div>
            <SparkyPalsLogo theme="light" className="mb-3" />
            <h1 className="mt-1 text-xl font-semibold text-slate-950">Trust and moderation designed into the shell</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/" className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700">
              Back to landing
            </Link>
            <Link href="/signup" className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white">
              Create account
            </Link>
          </div>
        </div>

        <Panel tone="light" className="rounded-[36px] px-7 py-8">
          <p className="text-sm font-semibold uppercase tracking-[0.32em] text-indigo-500">Safety at the surface</p>
          <h2 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-slate-950">
            We are not pretending safety can be “added later.”
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
            SparkyPals keeps moderation pathways where children can actually reach them: report, mute,
            block, server rules, and private journaling all live inside the same product flow.
          </p>
        </Panel>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {safeguards.map(({ title, detail, icon: Icon }) => (
            <div
              key={title}
              className="rounded-[30px] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(243,247,255,0.84))] p-5 shadow-[0_20px_60px_rgba(87,99,140,0.12)]"
            >
              <div className="inline-flex rounded-2xl bg-[linear-gradient(135deg,rgba(79,70,229,0.12),rgba(34,211,238,0.18))] p-3 text-slate-900">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-xl font-semibold text-slate-950">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
