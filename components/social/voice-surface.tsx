"use client";

import { useState } from "react";

import {
  AudioLines,
  EarOff,
  Hand,
  Mic,
  MicOff,
  MonitorUp,
  Volume2,
} from "lucide-react";

import { AvatarBadge, Eyebrow, Panel } from "@/components/social/primitives";
import { cn } from "@/lib/utils";
import type { ServerSummary, SoundboardCategory, VoiceRoomState } from "@/types/dashboard";

export function VoiceSurface({
  server,
  room: initialRoom,
}: {
  server: ServerSummary;
  room: VoiceRoomState;
}) {
  const [room, setRoom] = useState(initialRoom);
  const [category, setCategory] = useState<SoundboardCategory>("reactions");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  async function controlRoom(action: string) {
    setBusyAction(action);
    setFeedback(null);

    try {
      const response = await fetch("/api/voice/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: room.channelId, action }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        room?: VoiceRoomState;
        error?: string;
      };

      if (!response.ok || !payload.room) {
        throw new Error(payload.error ?? "Voice action failed.");
      }

      setRoom(payload.room);
      setFeedback(
        action === "join"
          ? "You joined the voice room."
          : action === "leave"
            ? "You left the voice room."
            : "Room controls updated.",
      );
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Voice action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  const filteredBoard = room.soundboard.filter((item) => item.category === category);
  const joinedLabel = room.isJoined ? "Joined" : "Join room";

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <Eyebrow>{server.name}</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-white">{room.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-300 sm:text-base">{room.topic}</p>
          </div>

          <div className="rounded-[24px] border border-white/10 bg-white/[0.04] px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-cyan-200">{room.modeLabel}</p>
            <div className="mt-4 flex items-center gap-3 text-sm text-slate-200">
              <AudioLines className="h-4 w-4 text-cyan-300" />
              {room.listenerCount} listening
            </div>
            <div className="mt-2 flex items-center gap-3 text-sm text-slate-200">
              <Volume2 className="h-4 w-4 text-lime-300" />
              {room.speakerLimit} speaker cap
            </div>
            <div className="mt-2 text-xs text-slate-400">
              RTC:{" "}
              {room.rtc?.enabled
                ? room.rtc.token
                  ? "LiveKit connected"
                  : "LiveKit available"
                : "LiveKit not configured"}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void controlRoom(room.isJoined ? "leave" : "join")}
            disabled={busyAction !== null}
            className="rounded-full bg-[linear-gradient(135deg,#22d3ee,#4f46e5)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(34,211,238,0.24)]"
          >
            {busyAction ? "Updating..." : joinedLabel}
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
            onClick={() => void controlRoom("toggleDeafen")}
            disabled={!room.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <EarOff className="h-4 w-4" />
            {room.selfDeafened ? "Undeafen" : "Deafen"}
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
          <div className="mt-5 rounded-[20px] border border-cyan-300/15 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100">
            {feedback}
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <Eyebrow>Live participants</Eyebrow>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {room.participants.map((participant) => (
              <div
                key={participant.userId}
                className={cn(
                  "rounded-[24px] border p-4",
                  participant.speaking
                    ? "border-cyan-300/25 bg-cyan-300/10"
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
                    {participant.muted ? "Muted" : "Live mic"}
                  </span>
                  {participant.screenSharing ? (
                    <span className="rounded-full border border-lime-300/20 bg-lime-300/10 px-2.5 py-1 text-xs font-semibold text-lime-100">
                      Sharing
                    </span>
                  ) : null}
                  {participant.handRaised ? (
                    <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-xs font-semibold text-cyan-100">
                      Hand raised
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <Eyebrow>Screen share</Eyebrow>
            <div className="mt-4 rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
              <p className="text-lg font-semibold text-white">
                {room.screenShareTitle ?? "No active screen share"}
              </p>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Sharing controls stay in the same dock as mute, deafen, and raise hand so the room stays easy to read.
              </p>
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Funny voiceboard</Eyebrow>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["reactions", "cartoon", "animals", "victory"] as SoundboardCategory[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em]",
                    category === item
                      ? "border-cyan-300/25 bg-cyan-300/10 text-cyan-100"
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
                      onClick={() => setFeedback(`${item.label} queued on the safe soundboard.`)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-950"
                      style={{ backgroundColor: item.accentColor }}
                    >
                      Play
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
