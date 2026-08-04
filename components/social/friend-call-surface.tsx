"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Camera,
  CameraOff,
  Flag,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  ShieldBan,
  Video,
} from "lucide-react";

import { AvatarBadge, Eyebrow, Panel } from "@/components/social/primitives";
import { getPresenceLabel } from "@/lib/social";
import { cn } from "@/lib/utils";
import type { DirectCallState } from "@/types/dashboard";

export function FriendCallSurface({
  initialCall,
}: {
  initialCall: DirectCallState;
}) {
  const [call, setCall] = useState(initialCall);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    setCall(initialCall);
  }, [initialCall]);

  async function controlCall(
    action: "join" | "leave" | "toggleMute" | "toggleCamera" | "toggleScreenShare",
  ) {
    setBusyAction(action);
    setFeedback(null);

    try {
      const response = await fetch(`/api/friends/calls/${call.mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendId: call.friend.userId, action }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        call?: DirectCallState;
        error?: string;
      };

      if (!response.ok || !payload.call) {
        throw new Error(payload.error ?? "Call controls could not be updated.");
      }

      setCall(payload.call);
      setFeedback(
        action === "join"
          ? `${call.mode === "audio" ? "Audio" : "Video"} room opened.`
          : action === "leave"
            ? "You left the direct call."
            : "Call controls updated.",
      );
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Call controls could not be updated.");
    } finally {
      setBusyAction(null);
    }
  }

  async function reportFriend() {
    const response = await fetch("/api/safety/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "user",
        targetId: call.friend.userId,
        reason: "Direct call report",
        details: `Reported from ${call.mode} call with ${call.friend.handle}`,
      }),
    });

    setFeedback(response.ok ? "Report sent to the moderation queue." : "Could not send report.");
  }

  async function blockFriend() {
    const response = await fetch("/api/safety/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: call.friend.userId }),
    });

    setFeedback(
      response.ok
        ? `${call.friend.name} has been blocked in private spaces.`
        : "Could not block friend.",
    );
  }

  const activeSpeaker =
    call.participants.find((participant) => participant.userId === call.activeSpeakerId) ??
    call.participants[0];
  const alternateHref = call.mode === "audio" ? call.friend.hrefs.video : call.friend.hrefs.audio;

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <AvatarBadge initials={call.friend.avatarInitials} color={call.friend.avatarColor} size="lg" />
            <div>
              <Eyebrow>{call.mode === "audio" ? "Direct audio" : "Direct video"}</Eyebrow>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white">
                {call.friend.name}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {getPresenceLabel(call.friend.presence)} • {call.friend.currentStatus}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                RTC:{" "}
                {call.rtc?.enabled
                  ? call.rtc.token
                    ? "LiveKit connected"
                    : "LiveKit available"
                  : "LiveKit not configured"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={call.friend.hrefs.chat}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white"
            >
              <Mic className="h-4 w-4" />
              Chat
            </Link>
            <Link
              href={alternateHref}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white"
            >
              {call.mode === "audio" ? <Video className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {call.mode === "audio" ? "Video" : "Audio"}
            </Link>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void controlCall(call.isJoined ? "leave" : "join")}
            disabled={busyAction !== null}
            className="rounded-full bg-[linear-gradient(135deg,#22d3ee,#4f46e5)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(34,211,238,0.24)]"
          >
            {busyAction ? "Updating..." : call.isJoined ? "Leave call" : "Join call"}
          </button>
          <button
            type="button"
            onClick={() => void controlCall("toggleMute")}
            disabled={!call.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {call.selfMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {call.selfMuted ? "Unmute" : "Mute"}
          </button>
          {call.mode === "video" ? (
            <button
              type="button"
              onClick={() => void controlCall("toggleCamera")}
              disabled={!call.isJoined || busyAction !== null}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {call.selfCameraOn ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
              {call.selfCameraOn ? "Camera off" : "Camera on"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void controlCall("toggleScreenShare")}
            disabled={!call.isJoined || busyAction !== null}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MonitorUp className="h-4 w-4" />
            {call.screenShareTitle ? "Stop share" : "Share screen"}
          </button>
        </div>

        {feedback ? (
          <div className="mt-5 rounded-[20px] border border-cyan-300/15 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100">
            {feedback}
          </div>
        ) : null}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Panel>
            <Eyebrow>Call view</Eyebrow>
            <div className="mt-5 rounded-[30px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.16),transparent_32%),rgba(255,255,255,0.04)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <AvatarBadge
                    initials={activeSpeaker?.avatarInitials ?? call.friend.avatarInitials}
                    color={activeSpeaker?.avatarColor ?? call.friend.avatarColor}
                    size="lg"
                  />
                  <div>
                    <p className="text-xl font-semibold text-white">
                      {activeSpeaker?.name ?? call.friend.name}
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      {call.mode === "audio" ? "Private audio room" : "Private video room"}
                    </p>
                  </div>
                </div>
                <div className="rounded-full border border-lime-300/20 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-lime-100">
                  {call.screenShareTitle ?? "No screen share"}
                </div>
              </div>

              <div className="clubhouse-stage mt-5 grid min-h-[240px] place-items-center rounded-[26px] border border-white/8 bg-[linear-gradient(180deg,rgba(10,22,53,0.88),rgba(6,16,38,0.84))]">
                <div className="text-center">
                  {call.mode === "audio" ? (
                    <Mic className="mx-auto h-10 w-10 text-cyan-200" />
                  ) : (
                    <Video className="mx-auto h-10 w-10 text-fuchsia-200" />
                  )}
                  <p className="mt-4 text-lg font-semibold text-white">{call.title}</p>
                  <p className="mt-2 max-w-md text-sm leading-7 text-slate-300">
                    {call.topic}
                  </p>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Participants</Eyebrow>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {call.participants.map((participant) => (
                <div
                  key={participant.userId}
                  className={cn(
                    "rounded-[24px] border p-4",
                    participant.userId === call.activeSpeakerId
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
                      {participant.muted ? "Muted" : "Live"}
                    </span>
                    {call.mode === "video" ? (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-300">
                        {participant.cameraOn ? "Camera on" : "Camera off"}
                      </span>
                    ) : null}
                    {participant.screenSharing ? (
                      <span className="rounded-full border border-lime-300/20 bg-lime-300/10 px-2.5 py-1 text-xs font-semibold text-lime-100">
                        Sharing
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
            <Eyebrow>Friend tools</Eyebrow>
            <div className="mt-4 rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white">{call.friend.name}</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">{call.friend.currentStatus}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {call.friend.mutualSpaces.map((space) => (
                  <span
                    key={space}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200"
                  >
                    {space}
                  </span>
                ))}
              </div>
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Safety</Eyebrow>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => void reportFriend()}
                className="flex w-full items-center gap-3 rounded-[22px] border border-white/8 bg-white/[0.04] px-4 py-3 text-left text-sm font-semibold text-white"
              >
                <Flag className="h-4 w-4 text-cyan-300" />
                Report
              </button>
              <button
                type="button"
                onClick={() => void blockFriend()}
                className="flex w-full items-center gap-3 rounded-[22px] border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-left text-sm font-semibold text-rose-100"
              >
                <ShieldBan className="h-4 w-4" />
                Block friend
              </button>
              <button
                type="button"
                onClick={() => void controlCall("leave")}
                disabled={!call.isJoined || busyAction !== null}
                className="flex w-full items-center gap-3 rounded-[22px] border border-white/8 bg-white/[0.04] px-4 py-3 text-left text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <PhoneOff className="h-4 w-4 text-slate-300" />
                Leave call
              </button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
