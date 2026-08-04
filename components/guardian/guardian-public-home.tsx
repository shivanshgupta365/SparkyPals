import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Download,
  FileDown,
  HeartHandshake,
  KeyRound,
  Laptop,
  LockKeyhole,
  MessagesSquare,
  ShieldCheck,
  UserCheck,
  UsersRound,
} from "lucide-react";

import { NexMascot, SparkyPalsLogo } from "@/components/social/brand";

const guardianControls = [
  { icon: UserCheck, title: "Consent and setup", detail: "Approve the child profile and the policies that apply to their age and region." },
  { icon: UsersRound, title: "Contacts and clubs", detail: "Choose whether new friends and private clubs need guardian approval." },
  { icon: Laptop, title: "Trusted devices", detail: "Review active computers, approve a new device, and revoke one that is lost." },
  { icon: Clock3, title: "Quiet hours", detail: "Set calmer times for notifications and social features without erasing local work." },
  { icon: KeyRound, title: "Recovery", detail: "Help restore access without sharing a child password or reading private content." },
  { icon: FileDown, title: "Export and deletion", detail: "Request account data, manage retention, or begin a clear deletion process." },
];

const privateSpaces = [
  "Routine chat and club conversations",
  "Private Journal entries and drafts",
  "Personal goals, notes, and completion history",
  "Voice and video content",
];

const faqs = [
  {
    question: "Can I read my child’s messages?",
    answer:
      "No. Guardians receive event-level safety information, not routine conversation transcripts. A moderator can see only evidence a child deliberately selects and confirms in a report.",
  },
  {
    question: "Where is private content stored?",
    answer:
      "The desktop app stores journals, personal goals, and cached social history in an encrypted local vault. Cloud services relay encrypted objects and account metadata needed for consent, devices, and safety.",
  },
  {
    question: "How do younger children join?",
    answer:
      "Ages 8–12 require verified guardian setup and consent. Ages 13–16 follow the applicable regional policy, which can also require guardian involvement.",
  },
  {
    question: "Is the beta really free?",
    answer:
      "Yes. Approved beta families receive the complete feature set without payment, advertising, sponsored suggestions, or paywalled safety tools.",
  },
];

export function GuardianPublicHome() {
  return (
    <>
      <a href="#guardian-main" className="skip-link">Skip to main content</a>
      <main id="guardian-main" className="min-h-screen bg-[#f7f5ff] text-[#17214b]" tabIndex={-1}>
      <div className="mx-auto max-w-[1320px] px-4 pb-8 pt-4 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 rounded-[22px] border border-[#e1dff0] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(42,58,110,0.07)] sm:px-6">
          <Link href="/" aria-label="SparkyPals home">
            <SparkyPalsLogo />
          </Link>
          <nav className="flex items-center gap-2" aria-label="Guardian page">
            <Link href="/login?next=/guardian" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold text-[#394469]">
              Guardian sign in
            </Link>
            <Link href="/signup?intent=guardian" className="hidden min-h-11 items-center rounded-full bg-[#2968f2] px-5 text-sm font-bold text-white shadow-[0_10px_22px_rgba(41,104,242,0.22)] sm:inline-flex">
              Set up a family
            </Link>
          </nav>
        </header>

        <section className="mt-5 grid min-h-[590px] overflow-hidden rounded-[34px] border border-[#dedcf0] bg-[#fffaf0] shadow-[0_18px_54px_rgba(42,58,110,0.09)] lg:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)]">
          <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#cfe7de] bg-[#edf9f5] px-3 py-2 text-xs font-bold text-[#1f765e]">
              <ShieldCheck className="h-4 w-4" />
              Built for family trust
            </div>
            <h1 className="mt-7 max-w-3xl text-[3.1rem] font-bold leading-[0.98] tracking-[-0.06em] text-[#17214b] sm:text-[4.5rem]">
              Guardrails without reading over their shoulder.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-[#65708f] sm:text-lg">
              SparkyPals helps ages 8–16 build an approved circle, use safer social tools, and keep private spaces
              private. Guardians manage consent, boundaries, devices, and recovery—not everyday conversations.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup?intent=guardian" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#2968f2] px-6 text-sm font-bold text-white shadow-[0_12px_26px_rgba(41,104,242,0.24)]">
                Start family setup
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login?next=/guardian" className="inline-flex min-h-12 items-center rounded-full border border-[#d6d8e8] bg-white px-6 text-sm font-bold text-[#354064]">
                Open guardian dashboard
              </Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-[#687492]">
              <HeartHandshake className="h-4 w-4 text-[#8d6deb]" />
              Free family beta · no ads · no sale of personal data
            </p>
          </div>
          <div className="relative flex min-h-[430px] items-end justify-center overflow-hidden bg-[#eee9ff] px-6 pt-8">
            <div className="absolute left-6 top-7 z-10 rounded-[20px] border border-white/80 bg-white/90 px-4 py-3 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b5ca4]">Meet Nex</p>
              <p className="mt-1 max-w-52 text-sm font-semibold leading-5 text-[#3b3561]">
                A local safety guide—not an emotional companion or private-journal reader.
              </p>
            </div>
            <NexMascot pose="welcome" className="-mb-24 max-w-[430px]" />
          </div>
        </section>

        <section className="mt-5 rounded-[30px] border border-[#e0e4ef] bg-white p-5 shadow-[0_14px_40px_rgba(42,58,110,0.06)] sm:p-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5e6ea3]">Family controls</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Clear decisions, all in one place.</h2>
            <p className="mt-3 text-base leading-7 text-[#697392]">
              Important actions show who changed what, why, and when. Destructive choices stay restrained and
              reversible where possible.
            </p>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {guardianControls.map(({ icon: Icon, title, detail }) => (
              <article key={title} className="rounded-[22px] border border-[#e3e7f0] bg-[#fafbfe] p-5">
                <div className="grid h-11 w-11 place-items-center rounded-[15px] bg-[#edf2ff] text-[#3565c2]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#2b365e]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#707a96]">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <article className="rounded-[28px] border border-[#d7e8e2] bg-[#f0faf6] p-6 sm:p-8">
            <div className="grid h-12 w-12 place-items-center rounded-[16px] bg-white text-[#248069] shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#2c7b67]">Guardians can control</p>
            <h2 className="mt-2 text-3xl font-bold text-[#25483f]">The safety boundaries.</h2>
            <ul className="mt-5 space-y-3">
              {["Consent and age-policy status", "Friend and club approval rules", "Trusted devices and quiet hours", "Purchases, recovery, export, and deletion"].map((item) => (
                <li key={item} className="flex gap-3 text-sm font-semibold leading-6 text-[#4e7168]">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2a987b]" />
                  {item}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-[28px] border border-[#e2d9f3] bg-[#f7f3ff] p-6 sm:p-8">
            <div className="grid h-12 w-12 place-items-center rounded-[16px] bg-white text-[#7659c0] shadow-sm">
              <LockKeyhole className="h-6 w-6" />
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#7458b8]">What remains private</p>
            <h2 className="mt-2 text-3xl font-bold text-[#453665]">Their everyday voice.</h2>
            <ul className="mt-5 space-y-3">
              {privateSpaces.map((item) => (
                <li key={item} className="flex gap-3 text-sm font-semibold leading-6 text-[#6c5e84]">
                  <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-[#8a6ad1]" />
                  {item}
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="mt-5 grid overflow-hidden rounded-[30px] bg-[#20265d] text-white lg:grid-cols-[1.08fr_0.92fr]">
          <div className="px-6 py-8 sm:px-8 sm:py-10">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9ee7fa]">Ages and consent</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">The family path changes with age and region.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#cbd3f5]">
              Ages 8–12 always require verified guardian setup. Ages 13–16 can self-register only where the approved
              regional policy permits it; otherwise guardian consent is required.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[20px] border border-white/12 bg-white/[0.07] p-4">
                <p className="font-bold">Ages 8–12</p>
                <p className="mt-2 text-sm leading-6 text-[#cbd3f5]">Guardian verification, consent, and initial child-profile approval.</p>
              </div>
              <div className="rounded-[20px] border border-white/12 bg-white/[0.07] p-4">
                <p className="font-bold">Ages 13–16</p>
                <p className="mt-2 text-sm leading-6 text-[#cbd3f5]">Regional policy decides whether guardian consent is required.</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-center border-t border-white/10 bg-[#29316d] px-6 py-8 sm:px-8 lg:border-l lg:border-t-0">
            <MessagesSquare className="h-9 w-9 text-[#9ee7fa]" />
            <h3 className="mt-4 text-2xl font-bold">Safety signals, not surveillance.</h3>
            <p className="mt-3 text-sm leading-7 text-[#cbd3f5]">
              Guardians can receive event-level safety notices. They do not receive chat transcripts unless a child
              deliberately submits selected evidence or a valid emergency process applies.
            </p>
          </div>
        </section>

        <section className="mt-5 rounded-[30px] border border-[#e0e4ef] bg-white p-6 shadow-[0_14px_40px_rgba(42,58,110,0.06)] sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5e6ea3]">Questions from families</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">The short, honest answers.</h2>
              <p className="mt-4 text-sm leading-7 text-[#697392]">
                SparkyPals is being prepared as a free global-English beta. Availability is enabled region by region
                after legal, security, and moderation readiness checks.
              </p>
            </div>
            <div className="space-y-3">
              {faqs.map((faq) => (
                <details key={faq.question} className="group rounded-[20px] border border-[#e1e6f0] bg-[#fafbfe] px-5 py-4">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-bold text-[#344064]">
                    {faq.question}
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-[#5a6ca9] group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-2 pr-10 pt-3 text-sm leading-7 text-[#6c7692]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-5 flex flex-col gap-5 rounded-[28px] bg-[#fff0ed] px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a35651]">Free family beta</p>
            <h2 className="mt-2 text-2xl font-bold text-[#543c4c]">Explore the complete experience before paid plans exist.</h2>
            <p className="mt-2 text-sm leading-6 text-[#78606d]">Safety, blocking, reporting, privacy controls, and guardian essentials will never be paywalled.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/download" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#20265d] px-5 text-sm font-bold text-white">
              <Download className="h-4 w-4" />
              Download details
            </Link>
            <Link href="/signup?intent=guardian" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#e5c9c5] bg-white px-5 text-sm font-bold text-[#704843]">
              Set up a family
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <footer className="mt-5 flex flex-col gap-4 border-t border-[#dfe3ef] px-1 py-6 text-sm text-[#697392] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/" className="inline-flex min-h-11 items-center font-bold text-[#344064]">SparkyPals home</Link>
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
