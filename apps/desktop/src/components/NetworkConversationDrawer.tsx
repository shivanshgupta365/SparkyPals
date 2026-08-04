import {
  CloudOff,
  Heart,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Send,
  ShieldCheck,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { NetworkCallMode, NetworkChatMessage } from "@sparkypals/contracts";
import { inspectOutgoingText, type SafetySignal } from "@sparkypals/sync";

import { Avatar } from "./Avatar";
import type { ConnectedAccount } from "../lib/device-auth";
import { listLocalMessages, queueLocalMessage, type LocalMessage } from "../lib/local-store";
import { RealtimeChatClient, type RealtimeChatState } from "../lib/realtime-chat";
import type { NetworkConversationTarget } from "../lib/network-types";

interface DisplayMessage {
  id: string;
  author: string;
  initials: string;
  color: string;
  body: string;
  createdAt: string;
  mine: boolean;
  deliveryState: LocalMessage["deliveryState"];
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function localDisplay(message: LocalMessage, account: ConnectedAccount): DisplayMessage {
  const mine = message.author === account.name;
  return {
    id: message.id,
    author: message.author,
    initials: mine ? account.avatarInitials : message.author.slice(0, 2).toUpperCase(),
    color: mine ? account.avatarColor : "#d9def4",
    body: message.body,
    createdAt: message.createdAt,
    mine,
    deliveryState: message.deliveryState,
  };
}

function peerDisplay(message: NetworkChatMessage, account: ConnectedAccount): DisplayMessage {
  return {
    id: message.id,
    author: message.senderName,
    initials: message.senderInitials,
    color: message.senderColor,
    body: message.body,
    createdAt: message.sentAt,
    mine: message.senderId === account.id,
    deliveryState: "synced",
  };
}

export function NetworkConversationDrawer({
  account,
  target,
  live,
  onBlock,
  onClose,
  onStartCall,
}: {
  account: ConnectedAccount;
  target: NetworkConversationTarget;
  live: boolean;
  onBlock: () => Promise<void>;
  onClose: () => void;
  onStartCall: (mode: NetworkCallMode) => void;
}) {
  const roomRef = useRef<RealtimeChatClient | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [signals, setSignals] = useState<SafetySignal[]>([]);
  const [pendingBody, setPendingBody] = useState("");
  const [roomState, setRoomState] = useState<RealtimeChatState>("connecting");
  const [peerCount, setPeerCount] = useState(0);
  const [status, setStatus] = useState("Opening the private live relay…");
  const [blocking, setBlocking] = useState(false);
  const seenIds = useRef(new Set<string>());

  useEffect(() => {
    let alive = true;
    seenIds.current.clear();
    setMessages([]);
    const add = (message: DisplayMessage) => {
      if (!alive || seenIds.current.has(message.id)) return;
      seenIds.current.add(message.id);
      setMessages((current) => [...current, message].sort((left, right) => left.createdAt.localeCompare(right.createdAt)));
    };
    void listLocalMessages(target.conversationId).then((stored) => {
      for (const message of stored) add(localDisplay(message, account));
    });
    const room = new RealtimeChatClient({
      conversation: target.descriptor,
      conversationId: target.conversationId,
      account,
      onMessage: (message) => {
        add(peerDisplay(message, account));
        void queueLocalMessage({
          id: message.id,
          conversationId: message.conversationId,
          author: message.senderName,
          body: message.body,
          createdAt: message.sentAt,
          deliveryState: "synced",
        });
      },
      onState: (nextState, count) => {
        if (!alive) return;
        setRoomState(nextState);
        setPeerCount(count);
        setStatus(
          nextState === "connected"
            ? `${count} member${count === 1 ? "" : "s"} live in this chat`
            : nextState === "waiting"
              ? "Waiting for another member to open this conversation"
              : nextState === "error"
                ? "Live connection lost. Your local history is still safe."
                : "Opening the private live relay…",
        );
      },
    });
    roomRef.current = room;
    if (live) {
      void room.connect().catch((error: unknown) => {
        if (!alive) return;
        setRoomState("error");
        setStatus(error instanceof Error ? error.message : "The live conversation could not open.");
      });
    } else {
      setRoomState("error");
      setStatus("The live clubhouse is offline. Local history remains available.");
    }
    return () => {
      alive = false;
      room.close();
      if (roomRef.current === room) roomRef.current = null;
    };
  }, [account, live, target]);

  async function deliver(body: string) {
    try {
      const result = await roomRef.current?.sendMessage(body);
      if (!result) return;
      const display = peerDisplay(result.message, account);
      display.deliveryState = result.delivered ? "synced" : "queued";
      if (!seenIds.current.has(display.id)) {
        seenIds.current.add(display.id);
        setMessages((current) => [...current, display]);
      }
      await queueLocalMessage({
        id: result.message.id,
        conversationId: result.message.conversationId,
        author: account.name,
        body: result.message.body,
        createdAt: result.message.sentAt,
        deliveryState: result.delivered ? "synced" : "queued",
      });
      setDraft("");
      setSignals([]);
      setPendingBody("");
      if (!result.delivered) setStatus("Sent to the live relay and saved locally. Nobody else currently has this chat open.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The live message could not be sent.");
    }
  }

  function send() {
    const body = draft.trim();
    if (!body || !roomRef.current || roomState === "connecting") return;
    const findings = inspectOutgoingText(body);
    if (findings.length) {
      setSignals(findings);
      setPendingBody(body);
      return;
    }
    void deliver(body);
  }

  async function block() {
    setBlocking(true);
    try {
      await onBlock();
      onClose();
    } finally {
      setBlocking(false);
    }
  }

  return (
    <aside className="conversation" aria-label={`${target.title} conversation`}>
      <header className="conversation__header">
        <Avatar initials={target.avatarInitials} color={target.avatarColor} size="md" online={peerCount > 0} />
        <div><h2>{target.title}</h2><p>{target.channelName ? `# ${target.channelName} · ` : ""}{status}</p></div>
        <button className="icon-button" type="button" disabled={!live} onClick={() => onStartCall("audio")} aria-label={`Start voice call with ${target.title}`}><Mic aria-hidden="true" /></button>
        <button className="icon-button" type="button" disabled={!live} onClick={() => onStartCall("video")} aria-label={`Start video call with ${target.title}`}><Video aria-hidden="true" /></button>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Close conversation"><X aria-hidden="true" /></button>
      </header>
      <div className="conversation__privacy"><ShieldCheck aria-hidden="true" /><span><strong>Private transient relay</strong> Messages are authorized per trusted conversation, are not written to cloud chat tables, and history is encrypted only on each device.</span></div>
      <div className="conversation__messages" aria-live="polite">
        {!messages.length ? <div className="conversation__empty"><MessageCircle aria-hidden="true" /><strong>No messages on this device yet</strong><p>Open this chat together for live delivery; cloud chat history is intentionally disabled.</p></div> : null}
        {messages.map((message) => (
          <article className={message.mine ? "chat-message chat-message--mine" : "chat-message"} key={message.id}>
            <Avatar initials={message.initials} color={message.color} size="sm" />
            <div>
              <p><strong>{message.author}</strong><small>{formatTime(message.createdAt)}{message.deliveryState === "queued" ? " · saved locally" : ""}</small></p>
              <span>{message.body}</span>
            </div>
          </article>
        ))}
      </div>
      {signals.length ? (
        <div className={signals.some((signal) => signal.severity === "block") ? "safety-warning safety-warning--block" : "safety-warning"} role="alert">
          <ShieldCheck aria-hidden="true" />
          <div><strong>Pause before sending</strong><p>{signals[0]?.label}. This check happened on your device.</p></div>
          <button type="button" onClick={() => setSignals([])}>Edit</button>
          {!signals.some((signal) => signal.severity === "block") ? <button type="button" onClick={() => void deliver(pendingBody)}>Send anyway</button> : null}
        </div>
      ) : null}
      <div className="composer">
        <textarea value={draft} maxLength={4_000} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); }
        }} placeholder={peerCount ? `Message ${target.title}` : "Write a message while waiting for a peer"} aria-label={`Message ${target.title}`} />
        <div><span className="composer__live-state">{peerCount ? `${peerCount} connected` : "Local save"}</span><button className="send-button" disabled={!draft.trim()} type="button" onClick={send} aria-label="Send message"><Send aria-hidden="true" /></button></div>
      </div>
      <footer className="conversation__footer">
        <button type="button" disabled><ShieldCheck aria-hidden="true" /> Report selection</button>
        {target.relationshipId ? <button type="button" disabled={blocking} onClick={() => void block()}><CloudOff aria-hidden="true" /> {blocking ? "Blocking…" : "Block"}</button> : <button type="button" disabled><Heart aria-hidden="true" /> Private club</button>}
        <button type="button" disabled><MoreHorizontal aria-hidden="true" /> More</button>
      </footer>
    </aside>
  );
}
