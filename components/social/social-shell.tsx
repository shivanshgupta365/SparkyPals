"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState, useTransition } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookHeart,
  ChevronRight,
  Gauge,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  MessageCircleMore,
  Mic,
  MonitorPlay,
  MoreHorizontal,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

import { SparkyPalsMark } from "@/components/social/brand";
import { AvatarBadge } from "@/components/social/primitives";
import { cn } from "@/lib/utils";
import type { AppNavigationGroup, AppSurface, AuthUser, ChannelSummary, ServerSummary } from "@/types/dashboard";

const NAV_ITEMS: Array<{
  id: AppNavigationGroup;
  label: string;
  icon: typeof Home;
  hrefKey: AppSurface;
}> = [
  { id: "home", label: "Nex Neighborhood", icon: Home, hrefKey: "home" },
  { id: "friends", label: "My Circle", icon: UsersRound, hrefKey: "friends" },
  { id: "clubs", label: "Clubs", icon: Sparkles, hrefKey: "chat" },
  { id: "journal", label: "Journal", icon: BookHeart, hrefKey: "journal" },
  { id: "progress", label: "Progress", icon: Gauge, hrefKey: "progress" },
  { id: "leaderboard", label: "Leaderboard", icon: BarChart3, hrefKey: "leaderboards" },
];

function groupForSurface(surface: AppSurface): AppNavigationGroup {
  if (surface === "chat" || surface === "voice" || surface === "video") return "clubs";
  if (surface === "leaderboards") return "leaderboard";
  if (surface === "safety" || surface === "profile") return "more";
  return surface;
}

function OverlayDrawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const drawerRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = drawerRef.current;
    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");
    const firstFocusable = drawer?.querySelector<HTMLElement>(focusableSelector);
    (firstFocusable ?? drawer)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector));
      if (!focusable.length) {
        event.preventDefault();
        drawer.focus();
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
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#17214b]/30 backdrop-blur-sm" onMouseDown={onClose}>
      <section
        ref={drawerRef}
        className="absolute inset-x-3 bottom-3 max-h-[82vh] overflow-hidden rounded-[28px] border border-[#dfe5f3] bg-white shadow-[0_28px_80px_rgba(29,38,81,0.24)] lg:inset-y-4 lg:left-auto lg:right-4 lg:w-[380px]"
        onMouseDown={(event) => event.stopPropagation()}
        aria-label={title}
        aria-modal="true"
        role="dialog"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between border-b border-[#e5e9f3] px-5 py-4">
          <h2 className="text-lg font-bold text-[#17214b]">{title}</h2>
          <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-[#f0f3fa] text-[#27325e]" aria-label={`Close ${title}`}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[calc(82vh-74px)] overflow-y-auto p-4">{children}</div>
      </section>
    </div>
  );
}

function ExplorerPanel({
  activeSurface,
  servers,
  selectedServerId,
  channels,
  selectedChannelId,
  onSelectServer,
  onSelectChannel,
}: {
  activeSurface: AppSurface;
  servers?: ServerSummary[];
  selectedServerId?: string;
  channels?: ChannelSummary[];
  selectedChannelId?: string;
  onSelectServer: (server: ServerSummary) => void;
  onSelectChannel: (channel: ChannelSummary) => void;
}) {
  if (!servers?.length && !channels?.length) return null;

  const mode = activeSurface === "voice" ? "Voice" : activeSurface === "video" ? "Video" : "Chat";

  return (
    <section className="h-full overflow-hidden rounded-[24px] border border-[#e1e7f2] bg-white shadow-[0_12px_34px_rgba(42,58,110,0.07)]">
      <div className="border-b border-[#e6eaf3] px-4 py-4">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#64709a]">Explore {mode}</p>
        <p className="mt-1 text-sm leading-5 text-[#697392]">Pick a club, then a room.</p>
      </div>
      <div className="h-[calc(100%-78px)] space-y-5 overflow-y-auto p-3">
        {servers?.length ? (
          <div>
            <p className="mb-2 px-2 text-xs font-bold text-[#7a84a2]">Clubs</p>
            <div className="space-y-1.5">
              {servers.map((server) => (
                <button
                  key={server.id}
                  type="button"
                  onClick={() => onSelectServer(server)}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-[16px] px-3 py-2 text-left",
                    selectedServerId === server.id ? "bg-[#e9f0ff] text-[#1f5dcc]" : "text-[#344064] hover:bg-[#f5f7fb]",
                  )}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-[#f0f3fa] text-lg">{server.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{server.name}</span>
                    <span className="block truncate text-xs text-[#7a84a2]">{server.onlineCount} online</span>
                  </span>
                  {server.unreadCount ? <span className="rounded-full bg-[#2968f2] px-2 py-0.5 text-[10px] font-bold text-white">{server.unreadCount}</span> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {channels?.length ? (
          <div>
            <p className="mb-2 px-2 text-xs font-bold text-[#7a84a2]">Rooms</p>
            <div className="space-y-1.5">
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => onSelectChannel(channel)}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-[14px] px-3 py-2 text-left text-sm font-semibold",
                    selectedChannelId === channel.id ? "bg-[#eef8fb] text-[#16718c]" : "text-[#4d587a] hover:bg-[#f5f7fb]",
                  )}
                >
                  <span className="truncate"># {channel.name}</span>
                  {channel.liveNow ? <span className="rounded-full bg-[#ddf7ee] px-2 py-0.5 text-[10px] font-bold text-[#157259]">Live</span> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ClubModeTabs({ activeSurface, surfaceLinks }: { activeSurface: AppSurface; surfaceLinks: Record<AppSurface, string> }) {
  if (!(["chat", "voice", "video"] as AppSurface[]).includes(activeSurface)) return null;

  return (
    <div className="mb-4 flex w-fit items-center gap-1 rounded-full border border-[#dfe5f3] bg-white p-1 shadow-sm" aria-label="Club mode">
      {[
        { id: "chat" as const, label: "Chat", icon: MessageCircleMore },
        { id: "voice" as const, label: "Voice", icon: Mic },
        { id: "video" as const, label: "Video", icon: MonitorPlay },
      ].map(({ id, label, icon: Icon }) => (
        <Link key={id} href={surfaceLinks[id]} aria-current={activeSurface === id ? "page" : undefined} className={cn("inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold", activeSurface === id ? "bg-[#20265d] text-white" : "text-[#66708f] hover:bg-[#f1f4fa]")}>
          <Icon className="h-4 w-4" />
          {label}
        </Link>
      ))}
    </div>
  );
}

export function SocialShell({
  user,
  activeSurface,
  title,
  subtitle,
  surfaceLinks,
  servers,
  selectedServerId,
  channels,
  selectedChannelId,
  children,
  utility,
}: {
  user: AuthUser;
  activeSurface: AppSurface;
  title: string;
  subtitle: string;
  surfaceLinks: Record<AppSurface, string>;
  servers?: ServerSummary[];
  selectedServerId?: string;
  channels?: ChannelSummary[];
  selectedChannelId?: string;
  children: ReactNode;
  utility: ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const hasExplorer = Boolean((servers && servers.length) || (channels && channels.length));
  const activeGroup = groupForSurface(activeSurface);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    startTransition(() => {
      router.push("/login");
      router.refresh();
    });
  }

  const explorer = (
    <ExplorerPanel
      activeSurface={activeSurface}
      servers={servers}
      selectedServerId={selectedServerId}
      channels={channels}
      selectedChannelId={selectedChannelId}
      onSelectServer={(server) => router.push(`/${server.kind}/${server.id}/${server.defaultChannelId}`)}
      onSelectChannel={(channel) => router.push(channel.href)}
    />
  );

  return (
    <div className="clubhouse-theme min-h-screen bg-[#f4f7ff] text-[#17214b] lg:grid lg:grid-cols-[208px_minmax(0,1fr)]">
      <a href="#clubhouse-main" className="skip-link">Skip to main content</a>
      <aside className="hidden h-screen flex-col bg-[#20265d] px-4 py-5 text-white lg:sticky lg:top-0 lg:flex">
        <Link href={surfaceLinks.home} className="flex items-center gap-3 px-2" aria-label="SparkyPals home">
          <SparkyPalsMark />
          <span className="text-base font-bold tracking-[-0.03em] text-white">SparkyPals</span>
        </Link>

        <nav className="mt-10 space-y-2" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon, hrefKey }) => (
            <Link
              key={id}
              href={surfaceLinks[hrefKey]}
              aria-current={activeGroup === id ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-[16px] px-3 text-sm font-bold",
                activeGroup === id ? "bg-white text-[#20265d] shadow-[0_10px_24px_rgba(7,11,45,0.18)]" : "text-[#cbd3f5] hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-2 border-t border-white/12 pt-4">
          <Link href={surfaceLinks.safety} className={cn("flex min-h-11 items-center gap-3 rounded-[15px] px-3 text-sm font-semibold", activeSurface === "safety" ? "bg-[#def7ed] text-[#145f4f]" : "text-[#cbd3f5] hover:bg-white/10 hover:text-white")}>
            <ShieldCheck className="h-5 w-5" /> Safety
          </Link>
          <Link href="/guardians" className="flex min-h-11 items-center gap-3 rounded-[15px] px-3 text-sm font-semibold text-[#cbd3f5] hover:bg-white/10 hover:text-white">
            <HeartHandshake className="h-5 w-5" /> Guardian Zone
          </Link>
          <Link href={surfaceLinks.profile} className={cn("flex min-h-14 items-center gap-3 rounded-[15px] px-2", activeSurface === "profile" ? "bg-white/12" : "hover:bg-white/8")}>
            <AvatarBadge initials={user.avatarInitials} color={user.avatarColor} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-white">{user.name}</span>
              <span className="block truncate text-xs text-[#bdc8ef]">@{user.handle}</span>
            </span>
          </Link>
          <button type="button" onClick={handleLogout} disabled={isPending} className="flex min-h-11 w-full items-center gap-3 rounded-[15px] px-3 text-sm font-semibold text-[#bdc8ef] hover:bg-white/10 hover:text-white">
            <LogOut className="h-5 w-5" /> {isPending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-[#e1e6f1] bg-[#f4f7ff]/92 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1460px] items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              {hasExplorer ? (
                <button type="button" onClick={() => setExplorerOpen(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#dfe5f3] bg-white text-[#27325e] lg:hidden" aria-label="Open club explorer">
                  <Menu className="h-5 w-5" />
                </button>
              ) : null}
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-[-0.04em] text-[#17214b] sm:text-2xl">{title}</h1>
                <p className="hidden truncate text-sm text-[#697392] sm:block">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href={surfaceLinks.safety} className="hidden min-h-11 items-center gap-2 rounded-full border border-[#d9e1ef] bg-white px-4 text-sm font-bold text-[#3a456a] sm:inline-flex">
                <ShieldCheck className="h-4 w-4 text-[#2aa37f]" /> Safety
              </Link>
              <Link href={surfaceLinks.profile} className="grid h-11 w-11 place-items-center rounded-full" aria-label="Open profile">
                <AvatarBadge initials={user.avatarInitials} color={user.avatarColor} size="sm" />
              </Link>
            </div>
          </div>
        </header>

        <div className={cn("mx-auto grid max-w-[1460px] gap-4 px-3 pb-28 pt-4 sm:px-6 lg:px-8 lg:pb-8", hasExplorer && "lg:grid-cols-[280px_minmax(0,1fr)]")}>
          {hasExplorer ? <div className="hidden h-[calc(100vh-114px)] lg:sticky lg:top-[94px] lg:block">{explorer}</div> : null}
          <main id="clubhouse-main" className="clubhouse-content min-w-0" tabIndex={-1}>
            <ClubModeTabs activeSurface={activeSurface} surfaceLinks={surfaceLinks} />
            {children}
          </main>
        </div>
      </div>

      <OverlayDrawer open={explorerOpen} title="Explore clubs" onClose={() => setExplorerOpen(false)}>{explorer}</OverlayDrawer>
      <OverlayDrawer open={moreOpen} title="More" onClose={() => setMoreOpen(false)}>
        <div className="space-y-2">
          {[
            { href: surfaceLinks.progress, label: "Progress", icon: Gauge },
            { href: surfaceLinks.leaderboards, label: "Leaderboard", icon: BarChart3 },
            { href: surfaceLinks.safety, label: "Safety", icon: ShieldCheck },
            { href: surfaceLinks.profile, label: "Profile", icon: UserRound },
            { href: "/guardians", label: "Guardian Zone", icon: HeartHandshake },
          ].map(({ href, label, icon: Icon }) => (
            <Link key={label} href={href} onClick={() => setMoreOpen(false)} className="flex min-h-14 items-center gap-3 rounded-[18px] border border-[#e3e8f2] bg-[#f8f9fd] px-4 font-bold text-[#25305a]">
              <Icon className="h-5 w-5 text-[#2968f2]" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="h-4 w-4 text-[#929bb6]" />
            </Link>
          ))}
          <div className="pt-2">{utility}</div>
          <button type="button" onClick={handleLogout} disabled={isPending} className="flex min-h-14 w-full items-center gap-3 rounded-[18px] border border-[#f0d5d5] bg-[#fff6f5] px-4 font-bold text-[#a34242]">
            <LogOut className="h-5 w-5" /> {isPending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </OverlayDrawer>

      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-[22px] border border-[#dfe5f3] bg-white/95 p-1.5 shadow-[0_18px_48px_rgba(35,47,96,0.17)] backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
        {[
          { id: "home" as const, label: "Home", icon: Home, href: surfaceLinks.home },
          { id: "friends" as const, label: "Friends", icon: UsersRound, href: surfaceLinks.friends },
          { id: "clubs" as const, label: "Clubs", icon: Sparkles, href: surfaceLinks.chat },
          { id: "journal" as const, label: "Journal", icon: BookHeart, href: surfaceLinks.journal },
        ].map(({ id, label, icon: Icon, href }) => (
          <Link key={id} href={href} aria-current={activeGroup === id ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 rounded-[16px] text-[11px] font-bold", activeGroup === id ? "bg-[#eaf0ff] text-[#235fd2]" : "text-[#737d9b]")}>
            <Icon className="h-5 w-5" /> {label}
          </Link>
        ))}
        <button type="button" onClick={() => setMoreOpen(true)} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 rounded-[16px] text-[11px] font-bold", (["more", "progress", "leaderboard"] as AppNavigationGroup[]).includes(activeGroup) ? "bg-[#eaf0ff] text-[#235fd2]" : "text-[#737d9b]")}>
          <MoreHorizontal className="h-5 w-5" /> More
        </button>
      </nav>
    </div>
  );
}
