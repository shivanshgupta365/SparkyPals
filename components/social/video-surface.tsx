"use client";

import { useState } from "react";

import {
  Camera,
  CameraOff,
  Hand,
  Mic,
  MicOff,
  MonitorUp,
  PlaySquare,
  Sparkles,
} from "lucide-react";

import { AvatarBadge, Eyebrow, Panel } from "@/components/social/primitives";
import { cn } from "@/lib/utils";
import type { ServerSummary, SoundboardCategory, VideoRoomState } from "@/types/dashboard";

export function VideoSurface({
  server,
  room: initialRoom,
}: {
  server: ServerSummary;
  room: VideoRoomState;
}) {
  const [room, setRoom] = useState(initialRoom);
  const [category, setCategory] = useState<SoundboardCategory>("victory");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  async function controlRoom(action: string) {
    setBusyAction(action);
    setFeedback(null);

    try {
      const response = await fetch("/api/video/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: room.channelId, action }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        room?: VideoRoomState;
        error?: string;
      };

      if (!response.ok || !payload.room) {
        throw new Error(payload.error ?? "Video action failed.");
      }

      setRoom(payload.room);
      setFeedback("Video room updated.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Video action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  const activeSpeaker =
    room.participants.find((participant) => participant.userId === room.activeSpeakerId) ??
    room.participants[0];
  const filteredBoard = room.soundboard.filter((item) => item.category === category);

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{server.name}</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">{room.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-300 sm:text-base">{room.topic}</p>
          </div>
          <div className="rounded-[24px] border border-fuchsia-300/15 bg-fuchsia-300/10 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-fuchsia-200">{room.stageTitle}</p>
            <p className="mt-4 text-sm text-slate-100">{room.viewerCount} participants in stage + grid</p>
            <p className="mt-2 text-xs text-fuchsia-100/80">
              RTC:{" "}
              {room.rtc?.enabled
                ? room.rtc.token
                  ? "LiveKit connected"
                  : "LiveKit available"
                : "LiveKit not configured"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void controlRoom(room.isJoined ? "leave" : "join")}
            disabled={busyAction !== null}
            className="rounded-full bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(124,58,237,0.3)]"
          >
            {busyAction ? "Updating..." : room.isJoined ? "Leave stage" : "Join stage"}
          </button>
          <button
            type="button"
            onClick={() => void controlRoom("toggleMute")}
            disabled={!room.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {room.selfMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {room.selfMuted ? "Unmute" : "Mute"}
          </button>
          <button
            type="button"
            onClick={() => void controlRoom("toggleCamera")}
            disabled={!room.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {room.selfCameraOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
            {room.selfCameraOn ? "Camera off" : "Camera on"}
          </button>
          <button
            type="button"
            onClick={() => void controlRoom("toggleScreenShare")}
            disabled={!room.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MonitorUp className="h-4 w-4" />
            {room.screenShareTitle ? "Stop share" : "Share screen"}
          </button>
          <button
            type="button"
            onClick={() => void controlRoom("raiseHand")}
            disabled={!room.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Hand className="h-4 w-4" />
            Raise hand
          </button>
        </div>

        {feedback ? (
          <div className="mt-5 rounded-[20px] border border-fuchsia-300/15 bg-fuchsia-300/10 px-4 py-3 text-sm text-fuchsia-100">
            {feedback}
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <Eyebrow>Active stage</Eyebrow>
            <div className="mt-5 rounded-[30px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(168,85,247,0.16),transparent_36%),rgba(255,255,255,0.04)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <AvatarBadge initials={activeSpeaker?.avatarInitials ?? "A"} color={activeSpeaker?.avatarColor ?? "linear-gradient(135deg,#7c3aed,#22d3ee)"} size="lg" />
                  <div>
                    <p className="text-xl font-semibold text-white">{activeSpeaker?.name ?? "Open stage"}</p>
                    <p className="mt-1 text-sm text-slate-300">@{activeSpeaker?.handle ?? "active"}</p>
                  </div>
                </div>
                <div className="rounded-full border border-lime-300/20 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-lime-100">
                  {room.screenShareTitle ?? "Camera focus"}
                </div>
              </div>

              <div className="clubhouse-stage mt-5 grid min-h-[260px] place-items-center rounded-[26px] border border-white/8 bg-[linear-gradient(180deg,rgba(10,22,53,0.88),rgba(6,16,38,0.84))]">
                <div className="text-center">
                  <PlaySquare className="mx-auto h-10 w-10 text-fuchsia-200" />
                  <p className="mt-4 text-lg font-semibold text-white">{room.stageTitle}</p>
                  <p className="mt-2 text-sm text-slate-300">
                    Stage view stays dominant while sharing and room controls remain simple to follow.
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Participant grid</Eyebrow>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {room.participants.map((participant) => (
                <div
                  key={participant.userId}
                  className={cn(
                    "rounded-[24px] border p-4",
                    participant.userId === room.activeSpeakerId
                      ? "border-fuchsia-300/25 bg-fuchsia-300/10"
                      : "border-white/8 bg-white/[0.04]",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <AvatarBadge initials={participant.avatarInitials} color={participant.avatarColor} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{participant.name}</p>
                      <p className="truncate text-xs text-slate-400">@{participant.handle}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-300">
                      {participant.cameraOn ? "Camera on" : "Camera off"}
                    </span>
                    {participant.screenSharing ? (
                      <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs font-semibold text-cyan-100">
                        Sharing
                      </span>
                    ) : null}
                    {participant.handRaised ? (
                      <span className="rounded-full border border-lime-300/20 bg-lime-300/10 px-2.5 py-1 text-xs font-semibold text-lime-100">
                        Hand raised
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <Eyebrow>Soundboard</Eyebrow>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["reactions", "cartoon", "animals", "victory"] as SoundboardCategory[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em]",
                    category === item
                      ? "border-fuchsia-300/25 bg-fuchsia-300/10 text-fuchsia-100"
                      : "border-white/10 bg-white/5 text-slate-300",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {filteredBoard.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[22px] border border-white/8 bg-white/[0.04] px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">{item.label}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.22em] text-slate-500">
                        Hotkey {item.hotkey}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFeedback(`${item.label} sent as a room reaction.`)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-950"
                      style={{ backgroundColor: item.accentColor }}
                    >
                      Trigger
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Why this UX works</Eyebrow>
            <ul className="mt-4 space-y-3 text-sm leading-7 text-slate-300">
              <li>Stage view stays dominant while the grid still shows who is present.</li>
              <li>Join, mic, camera, screen share, and raise hand all stay one tap away on mobile.</li>
              <li>Funny reaction tools are present without making the product feel toy-grade.</li>
            </ul>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-lime-300/20 bg-lime-300/10 px-3 py-1.5 text-xs font-semibold text-lime-100">
              <Sparkles className="h-3.5 w-3.5" />
              Child-safe visual tone, premium room layout
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
