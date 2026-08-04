import { Mic, MicOff, PhoneOff, ShieldCheck, Users, Video, VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { NETWORK_CAPACITY, type NetworkCallMode, type NetworkPeer } from "@sparkypals/contracts";

import { Avatar } from "./Avatar";
import type { ConnectedAccount } from "../lib/device-auth";
import type { LiveKitCallClient, LiveKitCallState } from "../lib/livekit-call";
import { canUsePeerCallFallback } from "../lib/network-capacity";
import { NetworkRoomClient, type NetworkRoomState } from "../lib/network-room";
import type { NetworkConversationTarget } from "../lib/network-types";

function StreamElement({ stream, muted, video }: { stream: MediaStream; muted?: boolean; video: boolean }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return video
    ? <video ref={ref} autoPlay playsInline muted={muted} />
    : <audio ref={ref} autoPlay muted={muted} />;
}

export function CallStage({
  account,
  mode,
  target,
  onLeave,
}: {
  account: ConnectedAccount;
  mode: NetworkCallMode;
  target: NetworkConversationTarget;
  onLeave: () => void;
}) {
  const peerRoomRef = useRef<NetworkRoomClient | null>(null);
  const liveKitRoomRef = useRef<LiveKitCallClient | null>(null);
  const [roomState, setRoomState] = useState<NetworkRoomState | LiveKitCallState>("connecting");
  const [peerCount, setPeerCount] = useState(0);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState(new Map<string, { peer: NetworkPeer; stream: MediaStream }>());
  const [muted, setMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(mode === "video");
  const [error, setError] = useState("");
  const [transport, setTransport] = useState<"checking" | "sfu" | "peer-fallback">("checking");
  const [maxParticipants, setMaxParticipants] = useState<number>(mode === "video" ? NETWORK_CAPACITY.videoParticipants : NETWORK_CAPACITY.audioParticipants);

  useEffect(() => {
    let alive = true;
    const updateRemote = (socketId: string, peer: NetworkPeer, stream: MediaStream | null) => {
      if (!alive) return;
      setRemote((current) => {
        const next = new Map(current);
        if (stream) next.set(socketId, { peer, stream });
        else next.delete(socketId);
        return next;
      });
    };
    const peerRoom = new NetworkRoomClient({
      account,
      conversation: target.descriptor,
      conversationId: target.conversationId,
      purpose: "call",
      onState: (state, count) => {
        if (!alive) return;
        setRoomState(state);
        setPeerCount(count);
      },
      onRemoteStream: updateRemote,
    });
    peerRoomRef.current = peerRoom;
    let liveKitRoom: LiveKitCallClient | null = null;

    const startPeerFallback = async (reason?: unknown) => {
      if (!canUsePeerCallFallback(target.memberCount)) {
        throw new Error(
          `The group call service is not configured. This room has ${target.memberCount} members; the safe peer fallback supports ${NETWORK_CAPACITY.peerFallbackParticipants}.`,
          { cause: reason },
        );
      }
      setTransport("peer-fallback");
      setMaxParticipants(NETWORK_CAPACITY.peerFallbackParticipants);
      await peerRoom.connect();
      const stream = await peerRoom.startMedia(mode);
      if (alive) setLocalStream(stream);
    };

    void (async () => {
      try {
        const { LiveKitCallClient: LiveKitClient } = await import("../lib/livekit-call");
        if (!alive) return;
        const room = new LiveKitClient({
          account,
          mode,
          target,
          onState: (state, count) => {
            if (!alive) return;
            setRoomState(state);
            setPeerCount(count);
          },
          onRemoteStream: updateRemote,
        });
        liveKitRoom = room;
        liveKitRoomRef.current = room;
        const result = await room.connect();
        if (!alive) return;
        if (result.enabled) {
          setTransport("sfu");
          setMaxParticipants(result.session.maxParticipants);
          setLocalStream(result.localStream);
          return;
        }
        await startPeerFallback();
      } catch (reason: unknown) {
        if (!alive) return;
        try {
          liveKitRoom?.close();
          await startPeerFallback(reason);
        } catch (fallbackReason) {
          if (!alive) return;
          setRoomState("error");
          setError(fallbackReason instanceof Error ? fallbackReason.message : "Camera or microphone access could not start.");
        }
      }
    })();
    return () => {
      alive = false;
      liveKitRoom?.close();
      peerRoom.close();
      if (liveKitRoomRef.current === liveKitRoom) liveKitRoomRef.current = null;
      if (peerRoomRef.current === peerRoom) peerRoomRef.current = null;
    };
  }, [account, mode, target]);

  return (
    <div className="call-stage" role="dialog" aria-modal="true" aria-label={`${mode === "video" ? "Video" : "Voice"} call with ${target.title}`}>
      <header className="call-stage__header">
        <div><p className="eyebrow">LIVE {mode.toUpperCase()} ROOM</p><h1>{target.title}</h1><span><ShieldCheck aria-hidden="true" /> {transport === "sfu" ? "SFU transport encryption · recording disabled" : transport === "peer-fallback" ? "Small-room peer encryption · no media server" : "Checking the secure group-call service…"}</span></div>
        <div className="call-stage__status"><Users aria-hidden="true" /> {peerCount + 1}/{maxParticipants} in room · {roomState}</div>
      </header>
      {error ? <div className="call-stage__error" role="alert"><strong>Media could not start</strong><p>{error} Check the operating-system camera and microphone permissions, then try again.</p></div> : null}
      <div className={mode === "video" ? "call-stage__grid" : "call-stage__grid call-stage__grid--audio"}>
        <article className="call-tile call-tile--self">
          {mode === "video" && localStream ? <StreamElement stream={localStream} muted video /> : <Avatar initials={account.avatarInitials} color={account.avatarColor} size="lg" online />}
          <span>{account.name} · You</span>
        </article>
        {[...remote.values()].map(({ peer, stream }) => (
          <article className="call-tile" key={peer.socketId}>
            {mode === "video" ? <StreamElement stream={stream} video /> : <><StreamElement stream={stream} video={false} /><Avatar initials={peer.avatarInitials} color={peer.avatarColor} size="lg" online /></>}
            <span>{peer.name}</span>
          </article>
        ))}
        {!remote.size ? <div className="call-stage__waiting"><Users aria-hidden="true" /><h2>Waiting for another member</h2><p>They will appear here after accepting the invitation.</p></div> : null}
      </div>
      <footer className="call-controls">
        <button type="button" className={muted ? "active" : ""} onClick={() => {
          const next = !muted;
          setMuted(next);
          if (transport === "sfu") void liveKitRoomRef.current?.setMuted(next);
          else peerRoomRef.current?.setMuted(next);
        }}>{muted ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}<span>{muted ? "Unmute" : "Mute"}</span></button>
        {mode === "video" ? <button type="button" className={!cameraEnabled ? "active" : ""} onClick={() => {
          const next = !cameraEnabled;
          setCameraEnabled(next);
          if (transport === "sfu") void liveKitRoomRef.current?.setCameraEnabled(next);
          else peerRoomRef.current?.setCameraEnabled(next);
        }}>{cameraEnabled ? <Video aria-hidden="true" /> : <VideoOff aria-hidden="true" />}<span>{cameraEnabled ? "Camera off" : "Camera on"}</span></button> : null}
        <button className="call-controls__leave" type="button" onClick={onLeave}><PhoneOff aria-hidden="true" /><span>Leave</span></button>
      </footer>
    </div>
  );
}
