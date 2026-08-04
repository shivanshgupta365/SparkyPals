"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Laptop,
  LockKeyhole,
  MessageCircleMore,
  MoreHorizontal,
  Palette,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  UsersRound,
} from "lucide-react";

import { NexMascot } from "@/components/social/brand";
import { AvatarBadge } from "@/components/social/primitives";
import type { HomeDashboardViewModel } from "@/types/dashboard";

function CircleAvatar({
  name,
  initials,
  color,
  online,
  href,
}: {
  name: string;
  initials: string;
  color: string;
  online: boolean;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group grid min-w-14 justify-items-center gap-1.5 text-center"
      aria-label={`${name}, ${online ? "online" : "offline"}`}
    >
      <span className="relative">
        <AvatarBadge initials={initials} color={color} size="lg" />
        {online ? <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#36bd92]" /> : null}
      </span>
      <span className="max-w-16 truncate text-[11px] font-semibold text-[#65708f]">{name}</span>
    </Link>
  );
}

export function HomeSurface({ model }: { model: HomeDashboardViewModel }) {
  const [joined, setJoined] = useState(false);
  const [liked, setLiked] = useState<string[]>([]);
  const [clubTab, setClubTab] = useState<"Chat" | "Files" | "Activities">("Chat");
  const friends = model.friends.slice(0, 5);
  const leadFriend = friends[0];
  const chatHref = model.continuationItems[0]?.href ?? "/friends";

  const feed = [
    {
      id: "feed-mission",
      name: friends[0]?.name ?? "Mia",
      initials: friends[0]?.avatarInitials ?? "M",
      color: friends[0]?.avatarColor ?? "linear-gradient(135deg,#f1ac86,#f6cab2)",
      time: "2m ago",
      body: model.continuationItems[0]?.detail ?? "Working on a tiny robot that tells jokes when you need a smile.",
    },
    {
      id: "feed-club",
      name: friends[1]?.name ?? model.greeting.name,
      initials: friends[1]?.avatarInitials ?? model.greeting.name.slice(0, 1),
      color: friends[1]?.avatarColor ?? "linear-gradient(135deg,#6d82ef,#91a2ff)",
      time: "1m ago",
      body: "I’m sketching a floating library for this week’s club prompt.",
    },
    {
      id: "feed-journal",
      name: friends[2]?.name ?? "Zoe",
      initials: friends[2]?.avatarInitials ?? "Z",
      color: friends[2]?.avatarColor ?? "linear-gradient(135deg,#efb4ce,#f5d4e4)",
      time: "Just now",
      body: "I’ll build a mood playlist machine and share the controls with the group.",
    },
  ];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        <section className="rounded-[24px] border border-[#e8dfcd] bg-[#fffaf0] px-5 py-4 shadow-[0_12px_34px_rgba(42,58,110,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#667293]">
              My circle <LockKeyhole className="h-3.5 w-3.5" />
            </p>
            <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-[#dfe5f3] bg-white px-3 text-[10px] font-bold text-[#4d587a]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2aa37f]" /> Guardian-approved
            </span>
          </div>
          <div className="mt-4 flex items-end gap-4 overflow-x-auto pb-1">
            {friends.map((friend) => (
              <CircleAvatar
                key={friend.userId}
                name={friend.name}
                initials={friend.avatarInitials}
                color={friend.avatarColor}
                online={friend.presence !== "idle"}
                href={friend.hrefs.chat}
              />
            ))}
            <div className="grid min-w-14 justify-items-center gap-1.5">
              <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 border-white bg-white shadow-[0_5px_14px_rgba(37,47,94,0.14)]">
                <span className="w-20 translate-y-2"><NexMascot compact pose="idle" /></span>
              </span>
              <span className="text-[11px] font-semibold text-[#65708f]">Nex</span>
            </div>
            <Link href="/friends" className="ml-auto flex min-h-16 min-w-[180px] items-center gap-3 rounded-[17px] border border-[#e3dbea] bg-white/85 px-4 text-left text-[#4653b6]">
              <UserPlus className="h-5 w-5" />
              <span>
                <span className="block text-sm font-bold">Add a friend</span>
                <span className="block text-[10px] text-[#8188a0]">Invite someone you know</span>
              </span>
            </Link>
          </div>
        </section>

        <section className="overflow-hidden rounded-[24px] border border-[#dfe5f3] bg-white shadow-[0_14px_40px_rgba(42,58,110,0.07)]">
          <div className="border-b border-[#e6eaf3] px-5 py-4">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#667293]">
              <Sparkles className="h-4 w-4 text-[#ff7c74]" /> Club happening now
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 px-5 py-4">
            <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#f1ebff] text-[#7653c4]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-bold text-[#17214b]">
                Galaxy Giggles
                <span className="ml-2 rounded-full border border-[#e2e5ed] bg-[#f5f6f9] px-2.5 py-1 align-middle font-sans text-[10px] font-semibold tracking-normal text-[#68728f]"># plaza</span>
              </h2>
              <p className="mt-1 text-[11px] font-semibold text-[#4d9d83]">● Active now · You and 4 others</p>
            </div>
            <button type="button" onClick={() => setJoined((value) => !value)} className={joined ? "inline-flex min-h-11 items-center gap-2 rounded-full border border-[#ccece2] bg-[#effbf7] px-5 text-xs font-bold text-[#277963]" : "inline-flex min-h-11 items-center gap-2 rounded-full bg-[#5865f2] px-5 text-xs font-bold text-white shadow-[0_10px_24px_rgba(88,101,242,0.22)]"}>
              {joined ? <Check className="h-4 w-4" /> : null}{joined ? "Activity joined" : "Join activity"}
            </button>
            <Link href={chatHref} className="grid h-11 w-11 place-items-center rounded-full border border-[#dfe5f3] bg-white text-[#65708f]" aria-label="Open Galaxy Giggles club actions"><MoreHorizontal className="h-5 w-5" /></Link>
          </div>

          <article className="mx-5 grid min-h-[132px] grid-cols-[136px_minmax(0,1fr)_auto] items-center gap-5 overflow-hidden rounded-[20px] border border-[#ded6f3] bg-[#f6f2ff] pr-5">
            <div className="h-[132px] overflow-hidden">
              <NexMascot pose="welcome" className="w-[150px] translate-y-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[#777f9c]">Weekly prompt</p>
              <h3 className="mt-2 max-w-md text-xl font-bold leading-[1.25] text-[#17214b]">What would you build to make people smile?</h3>
            </div>
            <Link href={chatHref} className="inline-flex min-h-11 items-center rounded-full border border-[#aeb7de] bg-white px-5 text-xs font-bold text-[#4a56ad]">Share idea</Link>
          </article>

          <div className="space-y-5 px-5 py-5">
            {feed.map((update) => {
              const reacted = liked.includes(update.id);
              return (
                <article key={update.id} className="flex gap-3">
                  <AvatarBadge initials={update.initials} color={update.color} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs text-[#2c365d]"><strong>{update.name}</strong><span className="ml-2 text-[9px] text-[#969db2]">{update.time}</span></p>
                    <p className="mt-1 text-sm leading-6 text-[#384264]">{update.body}</p>
                    <button
                      type="button"
                      aria-pressed={reacted}
                      aria-label={`${reacted ? "Remove" : "Add"} heart reaction to ${update.name}'s update`}
                      onClick={() => setLiked((current) => reacted ? current.filter((id) => id !== update.id) : [...current, update.id])}
                      className={reacted ? "mt-1.5 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full bg-[#8d6deb] px-3 text-xs font-bold text-white" : "mt-1.5 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-[#e1ddef] bg-white px-3 text-xs font-bold text-[#7658c4]"}
                    >
                      <Heart className="h-3 w-3" /> {reacted ? 2 : 1}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <Link href={model.continuationItems[1]?.href ?? "/chat"} className="flex min-h-12 items-center justify-center gap-2 border-t border-[#e6eaf3] bg-[#fbfbff] text-xs font-bold text-[#5865f2]">
            See all club updates <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        <section className="rounded-[24px] border border-[#d8ebea] bg-[#f7fcfc] p-5 shadow-[0_12px_34px_rgba(42,58,110,0.05)]">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#57878a]"><UsersRound className="h-4 w-4" /> Around you</p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {[
              { name: "Study Squad", room: "# homework-boost", note: "Ava shared a note", icon: BookOpen, href: model.launches[0]?.href ?? "/chat", tone: "bg-[#e5f5ee] text-[#24725f]" },
              { name: "Art Lab", room: "# meme-lab", note: "Rio shared a sketch", icon: Palette, href: model.launches[1]?.href ?? "/friends", tone: "bg-[#eee7ff] text-[#6d4bb8]" },
              { name: "Code Crew", room: "# code-corner", note: "Max needs feedback", icon: Laptop, href: model.launches[0]?.href ?? "/chat", tone: "bg-[#e7edff] text-[#3859bc]" },
            ].map(({ name, room, note, icon: Icon, href, tone }) => (
              <Link key={name} href={href} className="grid min-h-[78px] grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 rounded-[16px] bg-white/90 p-3">
                <span className={`grid h-12 w-12 place-items-center rounded-[14px] ${tone}`}><Icon className="h-5 w-5" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-[#27315a]">{name}</span>
                  <span className="mt-0.5 block truncate text-[9px] text-[#7c85a0]">{room}</span>
                  <span className="mt-1 block truncate text-[9px] text-[#7c85a0]">{note}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-[#9ca4ba]" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <aside className="h-fit overflow-hidden rounded-[24px] border border-[#dfe5f3] bg-white shadow-[0_18px_46px_rgba(42,58,110,0.08)] xl:sticky xl:top-[94px]">
        <div className="flex items-center gap-3 border-b border-[#e6eaf3] px-4 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[#f1ebff] text-[#7653c4]"><Sparkles className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold text-[#17214b]">Galaxy Giggles</h2><p className="mt-0.5 text-[10px] text-[#74809d]"># plaza · 4 online</p></div>
          <Link href={chatHref} className="grid h-11 w-11 place-items-center rounded-full text-[#7c86a2] hover:bg-[#f1f4fa]" aria-label="Open Galaxy Giggles club">
            <MoreHorizontal className="h-5 w-5" />
          </Link>
        </div>
        <div className="grid grid-cols-3 border-b border-[#e6eaf3]" role="group" aria-label="Galaxy Giggles preview">
          {(["Chat", "Files", "Activities"] as const).map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={clubTab === label}
              onClick={() => setClubTab(label)}
              className={clubTab === label ? "min-h-11 border-b-2 border-[#5865f2] text-xs font-bold text-[#5865f2]" : "min-h-11 text-xs font-semibold text-[#8b93aa]"}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="m-4 flex gap-2 rounded-[15px] border border-[#d7def7] bg-[#f7f9ff] p-3 text-[10px] leading-5 text-[#3f4a72]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5865f2]" />
          <span><span className="block text-[#8792b5]">Pinned by Ava</span>Club rules: be kind, include others, and keep it safe.</span>
        </div>
        {clubTab === "Chat" ? (
          <>
            <div className="space-y-4 px-4">
              {[leadFriend, friends[1], friends[2]].filter(Boolean).map((friend, index) => (
                <div className="flex gap-2.5" key={friend!.userId}>
                  <AvatarBadge initials={friend!.avatarInitials} color={friend!.avatarColor} size="sm" />
                  <div>
                    <p className="text-xs font-bold text-[#313b62]">{friend!.name}<span className="ml-2 font-normal text-[#9ba2b5]">10:{15 + index}</span></p>
                    <p className={index === 1 ? "mt-1 max-w-[250px] rounded-[6px_13px_13px] border border-[#d8e6e6] bg-[#eff9f8] px-3 py-2 text-xs leading-5 text-[#465172]" : "mt-1 max-w-[250px] rounded-[6px_13px_13px] border border-[#e1d8f1] bg-[#f6f2ff] px-3 py-2 text-xs leading-5 text-[#465172]"}>
                      {index === 0 ? "Welcome to #plaza! Share your ideas and cheer each other on." : index === 1 ? "That’s amazing! I can help with the build plan if you want." : "I’ll design the sound space for it."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center gap-2 px-4 text-xs text-[#8992a9]"><ShieldCheck className="h-3.5 w-3.5 text-[#5865f2]" /> Nex checks for personal info on this device</div>
            <div className="m-4 rounded-[16px] border border-[#9ba7d8] p-3">
              <p className="min-h-10 text-xs text-[#8a93aa]">Reply in #plaza</p>
              <div className="flex items-center gap-2 text-[#6f7a98]">
                <Plus className="h-4 w-4" />
                <MessageCircleMore className="h-4 w-4" />
                <Link href={chatHref} className="ml-auto grid h-11 w-11 place-items-center rounded-full bg-[#5865f2] text-white" aria-label="Open Galaxy Giggles chat"><Send className="h-4 w-4" /></Link>
              </div>
            </div>
          </>
        ) : clubTab === "Files" ? (
          <div className="space-y-3 px-4 pb-5" role="status">
            {["Robot-jokes-plan.pdf", "Floating-library-sketch.png"].map((file) => (
              <div key={file} className="flex min-h-14 items-center gap-3 rounded-[14px] border border-[#e3e7f0] bg-[#fafbfe] px-3 text-xs font-bold text-[#465172]">
                <MessageCircleMore className="h-4 w-4 text-[#7653c4]" />
                {file}
              </div>
            ))}
            <Link href={chatHref} className="inline-flex min-h-11 items-center text-xs font-bold text-[#5865f2]">Open club to view files</Link>
          </div>
        ) : (
          <div className="space-y-3 px-4 pb-5" role="status">
            <div className="rounded-[14px] border border-[#d9eae5] bg-[#f2fbf8] p-4">
              <p className="text-xs font-bold text-[#287762]">Smile Machine Challenge</p>
              <p className="mt-1 text-xs leading-5 text-[#66788a]">4 club members are building together.</p>
            </div>
            <Link href={chatHref} className="inline-flex min-h-11 items-center text-xs font-bold text-[#5865f2]">Open club activities</Link>
          </div>
        )}
        <div className="grid grid-cols-3 border-t border-[#e6eaf3] text-xs text-[#7c86a2]">
          <Link href="/safety" className="flex min-h-11 items-center justify-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Report</Link>
          <Link href="/safety" className="flex min-h-11 items-center justify-center gap-1.5"><LockKeyhole className="h-3.5 w-3.5" /> Block</Link>
          <Link href={chatHref} className="flex min-h-11 items-center justify-center gap-1.5"><MoreHorizontal className="h-3.5 w-3.5" /> More</Link>
        </div>
      </aside>
    </div>
  );
}
