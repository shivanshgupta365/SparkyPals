import Link from "next/link";
import { ArrowRight, BookHeart, ShieldCheck, Sparkles, UsersRound } from "lucide-react";

import { NexMascot, SparkyPalsLogo } from "@/components/social/brand";

const features = [
  { title: "Clubs that feel welcoming", detail: "Chat, voice, and video live together so it is easy to find your people without getting lost.", icon: Sparkles, tone: "bg-[#eef4ff] text-[#285fc5]" },
  { title: "Friends, with clear boundaries", detail: "Friend requests, private messages, reports, mute, and block controls stay understandable and close by.", icon: UsersRound, tone: "bg-[#fff1ef] text-[#aa4d48]" },
  { title: "A private place to reflect", detail: "Your journal stays personal. Nex offers optional offline prompts designed to support your own voice.", icon: BookHeart, tone: "bg-[#f5f0ff] text-[#6849ae]" },
];

export function PublicHome() {
  return (
    <>
      <a href="#public-main" className="skip-link">Skip to main content</a>
      <main id="public-main" className="min-h-screen bg-[#f4f7ff] text-[#17214b]" tabIndex={-1}>
      <div className="mx-auto max-w-[1320px] px-4 pb-14 pt-4 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 rounded-[22px] border border-[#e0e6f1] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(42,58,110,0.07)] sm:px-6">
          <Link href="/" aria-label="SparkyPals home">
            <SparkyPalsLogo compact className="sm:hidden" />
            <SparkyPalsLogo className="hidden sm:flex" />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/guardians" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[#5c4a8d]">Guardians</Link>
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[#394469]">Sign in</Link>
            <Link href="/signup" className="hidden min-h-11 items-center rounded-full bg-[#2968f2] px-5 text-sm font-bold text-white shadow-[0_10px_22px_rgba(41,104,242,0.22)] md:inline-flex">Join SparkyPals</Link>
          </div>
        </header>

        <section className="mt-5 grid min-h-[570px] overflow-hidden rounded-[32px] border border-[#dce5f4] bg-[#eef4ff] shadow-[0_18px_54px_rgba(42,58,110,0.09)] lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
          <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#cfddf7] bg-white/80 px-3 py-2 text-xs font-bold text-[#47639f]">
              <ShieldCheck className="h-4 w-4 text-[#2aa37f]" /> Built for ages 8–16
            </div>
            <h1 className="mt-7 max-w-3xl text-[3.15rem] font-bold leading-[0.98] tracking-[-0.065em] text-[#17214b] sm:text-[4.5rem]">
              Your digital clubhouse, with room to be you.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-[#63708f] sm:text-lg">
              Hang out with friends, join a club, write in your private journal, and build progress without pressure—all with safety controls you can actually understand.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#2968f2] px-6 text-sm font-bold text-white shadow-[0_12px_26px_rgba(41,104,242,0.24)]">Create your account <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/login" className="inline-flex min-h-12 items-center rounded-full border border-[#cfd8ea] bg-white px-6 text-sm font-bold text-[#354064]">I already have one</Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-[#687492]"><ShieldCheck className="h-4 w-4 text-[#2aa37f]" /> Visible reporting, mute, block, and privacy controls.</p>
          </div>
          <div className="relative flex min-h-[420px] items-end justify-center overflow-hidden bg-[#e7efff] px-6 pt-8">
            <div className="absolute left-6 top-7 rounded-[20px] border border-white/80 bg-white/85 px-4 py-3 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b77a0]">Meet Nex</p>
              <p className="mt-1 max-w-48 text-sm font-semibold leading-5 text-[#25305a]">A friendly guide for safer choices and calmer discovery.</p>
            </div>
            <NexMascot pose="welcome" className="-mb-24 max-w-[430px]" />
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-3">
          {features.map(({ title, detail, icon: Icon, tone }) => (
            <article key={title} className="rounded-[26px] border border-[#e1e6f1] bg-white p-6 shadow-[0_12px_34px_rgba(42,58,110,0.06)]">
              <div className={`grid h-12 w-12 place-items-center rounded-[16px] ${tone}`}><Icon className="h-5 w-5" /></div>
              <h2 className="mt-5 text-xl font-bold">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-[#697392]">{detail}</p>
            </article>
          ))}
        </section>

        <section className="mt-5 flex flex-col gap-5 rounded-[28px] bg-[#20265d] px-6 py-7 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9ee7fa]">Safe by design</p>
            <h2 className="mt-2 text-2xl font-bold">Clear controls for kids. Reassurance for families.</h2>
          </div>
          <Link href="/safety" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#20265d]">See how safety works <ArrowRight className="h-4 w-4" /></Link>
        </section>

        <footer className="mt-5 flex flex-col gap-4 border-t border-[#dfe4ef] px-1 py-6 text-sm text-[#697392] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/guardians" className="inline-flex min-h-11 items-center font-bold text-[#344064]">For Guardians</Link>
            <Link href="/safety" className="inline-flex min-h-11 items-center font-semibold">Safety</Link>
            <Link href="/download" className="inline-flex min-h-11 items-center font-semibold">Download</Link>
          </div>
          <p>Local-first social spaces for ages 8–16.</p>
        </footer>
      </div>
      </main>
    </>
  );
}
