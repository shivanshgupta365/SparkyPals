"use client";

import Link from "next/link";
import { CheckCircle2, KeyRound, Laptop2, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { NexMascot, SparkyPalsLogo } from "@/components/social/brand";

interface ActivationDetails {
  activation: { label: string; platform: "macos" | "windows" | "web"; expiresAt: string };
  children: Array<{ id: string; name: string; handle: string; ageBand: string }>;
  confirmer: { name: string; role: string };
}

function formatCode(value: string) {
  const compact = value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 8);
  return compact.length > 4 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}

export function DeviceActivationForm({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(() => formatCode(initialCode));
  const [details, setDetails] = useState<ActivationDetails | null>(null);
  const [childId, setChildId] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "ready" | "approving" | "approved" | "signin" | "error">("idle");
  const [message, setMessage] = useState("Enter the code shown in the SparkyPals desktop app.");
  const compactCode = useMemo(() => code.replace(/-/g, ""), [code]);
  const returnPath = `/device-activation?code=${encodeURIComponent(code)}`;

  async function inspect() {
    if (compactCode.length !== 8) {
      setState("error");
      setMessage("Enter all eight characters from the desktop app.");
      return;
    }
    setState("loading");
    setMessage("Checking this device request…");
    const response = await fetch(`/api/v2/device-activation/confirm?code=${encodeURIComponent(code)}`, {
      credentials: "include",
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({})) as ActivationDetails & { error?: { message?: string } };
    if (response.status === 401) {
      setState("signin");
      setMessage("Sign in with the child profile or its linked guardian to continue.");
      return;
    }
    if (!response.ok) {
      setState("error");
      setMessage(payload.error?.message ?? "This device request could not be verified.");
      return;
    }
    setDetails(payload);
    setChildId(payload.children[0]?.id ?? "");
    setState("ready");
    setMessage(payload.children.length
      ? "Confirm the child profile and approve only if this is the computer in front of you."
      : "This account is not linked to an eligible child profile.");
  }

  useEffect(() => {
    if (compactCode.length === 8) void inspect();
    // The initial deep link is inspected once; edited codes use the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function approve() {
    if (!childId) return;
    setState("approving");
    setMessage("Approving this device…");
    const response = await fetch("/api/v2/device-activation/confirm", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, childId }),
    });
    const payload = await response.json().catch(() => ({})) as { error?: { message?: string }; device?: { label?: string } };
    if (!response.ok) {
      setState(response.status === 401 ? "signin" : "error");
      setMessage(payload.error?.message ?? "This device could not be approved.");
      return;
    }
    setState("approved");
    setMessage(`${payload.device?.label ?? "The desktop app"} is approved. Return to SparkyPals; it will connect automatically.`);
  }

  return (
    <main className="min-h-screen bg-[#f4f2ff] px-4 py-5 text-[#17214b] sm:px-6">
      <div className="mx-auto max-w-[1040px]">
        <header className="flex items-center justify-between rounded-[22px] border border-[#e0dff0] bg-white px-5 py-3 shadow-[0_10px_30px_rgba(42,46,94,0.07)]">
          <Link href="/"><SparkyPalsLogo /></Link>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#effaf6] px-4 text-sm font-bold text-[#28725d]"><ShieldCheck className="h-4 w-4" /> Secure device link</span>
        </header>

        <section className="mt-5 grid overflow-hidden rounded-[32px] border border-[#dedced] bg-white shadow-[0_22px_70px_rgba(43,48,101,0.12)] lg:grid-cols-[0.78fr_1.22fr]">
          <div className="relative hidden min-h-[650px] overflow-hidden bg-[#e9efff] px-8 pt-10 lg:block">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6472a5]">One computer, one trusted key</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight">Connect without sharing a password with the app.</h1>
            <p className="mt-4 text-sm leading-6 text-[#687392]">The desktop creates its identity locally. This page approves only its public key; private keys stay inside the device vault.</p>
            <NexMascot pose="welcome" className="absolute -bottom-16 left-8 max-w-[300px]" />
          </div>

          <div className="flex min-h-[650px] items-center px-5 py-10 sm:px-10 lg:px-14">
            <div className="w-full">
              <div className="grid h-14 w-14 place-items-center rounded-[18px] bg-[#eef0ff] text-[#5665e9]"><Laptop2 className="h-7 w-7" /></div>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#6875a5]">Desktop activation</p>
              <h2 className="mt-2 text-4xl font-bold">Approve this computer</h2>
              <p className="mt-3 text-sm leading-6 text-[#697392]">Codes expire quickly and work for one device request. Never approve a code sent by somebody else.</p>

              <label className="mt-7 block text-sm font-bold text-[#344064]">
                Device code
                <input
                  value={code}
                  onChange={(event) => { setCode(formatCode(event.target.value)); setDetails(null); setState("idle"); }}
                  className="mt-2 min-h-14 w-full rounded-[17px] border border-[#d8ddea] bg-[#f8f9fd] px-5 font-mono text-xl font-bold uppercase tracking-[0.18em] outline-none focus:border-[#7188ee] focus:ring-4 focus:ring-[#e3e9ff]"
                  placeholder="ABCD-2345"
                  autoComplete="one-time-code"
                />
              </label>

              {details ? (
                <div className="mt-4 rounded-[18px] border border-[#dfe3f1] bg-[#fafbfe] p-4">
                  <p className="flex items-center gap-2 font-bold"><KeyRound className="h-4 w-4 text-[#5665e9]" /> {details.activation.label}</p>
                  <p className="mt-1 text-xs text-[#77809c]">{details.activation.platform === "macos" ? "macOS" : "Windows"} · expires {new Date(details.activation.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>
                  {details.children.length ? (
                    <label className="mt-4 block text-sm font-bold">Child profile
                      <select value={childId} onChange={(event) => setChildId(event.target.value)} className="mt-2 min-h-12 w-full rounded-[14px] border border-[#d8ddea] bg-white px-4">
                        {details.children.map((child) => <option key={child.id} value={child.id}>{child.name} (@{child.handle})</option>)}
                      </select>
                    </label>
                  ) : null}
                </div>
              ) : null}

              <div className={`mt-4 rounded-[16px] border px-4 py-3 text-sm leading-6 ${state === "approved" ? "border-[#c7eadf] bg-[#effaf6] text-[#24705b]" : state === "error" ? "border-[#efcece] bg-[#fff5f4] text-[#a44040]" : "border-[#dce2f0] bg-[#f8fafd] text-[#596583]"}`} role="status" aria-live="polite">
                <span className="flex gap-2">{state === "approved" ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /> : state === "loading" || state === "approving" ? <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 animate-spin" /> : <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0" />}{message}</span>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {state === "signin" ? <Link href={`/login?next=${encodeURIComponent(returnPath)}`} className="inline-flex min-h-12 items-center rounded-full bg-[#2968f2] px-6 text-sm font-bold text-white">Sign in to approve</Link> : null}
                {state === "ready" ? <button type="button" disabled={!childId} onClick={() => void approve()} className="inline-flex min-h-12 items-center rounded-full bg-[#2968f2] px-6 text-sm font-bold text-white disabled:opacity-50">Approve this device</button> : null}
                {state !== "approved" && state !== "approving" ? <button type="button" onClick={() => void inspect()} className="inline-flex min-h-12 items-center rounded-full border border-[#d8ddea] bg-white px-6 text-sm font-bold text-[#425078]">Check code</button> : null}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
