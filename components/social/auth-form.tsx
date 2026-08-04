"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";

import { NexMascot, SparkyPalsLogo } from "@/components/social/brand";
import { ALLOWED_EMAIL_DOMAINS } from "@/lib/social";
import type { AgeBand } from "@/types/dashboard";

type AuthMode = "login" | "signup" | "forgot";
const ageBandOptions: AgeBand[] = ["8-10", "11-13", "14-16"];

function AuthInput({ label, icon, type = "text", value, onChange, placeholder }: { label: string; icon: React.ReactNode; type?: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[#344064]">{label}</span>
      <div className="flex min-h-13 items-center gap-3 rounded-[17px] border border-[#dce3ef] bg-[#f9fafd] px-4 focus-within:border-[#7aa0f5] focus-within:ring-4 focus-within:ring-[#dfe9ff]">
        <span className="text-[#7f89a6]">{icon}</span>
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} className="w-full bg-transparent py-3 text-sm text-[#17214b] outline-none placeholder:text-[#9aa3bc]" placeholder={placeholder} required />
      </div>
    </label>
  );
}

export function AuthForm({
  mode,
  nextPath,
  intent,
}: {
  mode: AuthMode;
  nextPath?: string;
  intent?: "guardian";
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [ageBand, setAgeBand] = useState<AgeBand>("11-13");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const isForgot = mode === "forgot";
  const isSignup = mode === "signup";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      if (isForgot) {
        const response = await fetch("/api/auth/password/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
        const payload = (await response.json().catch(() => ({}))) as { error?: string; devPreview?: { token?: string } };
        if (!response.ok) { setError(payload.error ?? "Could not send reset instructions."); return; }
        const resetHint = payload.devPreview?.token && process.env.NODE_ENV !== "production" ? ` Dev reset token: ${payload.devPreview.token}` : "";
        setSuccess(`If that email matches an account, reset instructions are ready.${resetHint}`);
        return;
      }
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login"
            ? { email, password }
            : {
                email,
                password,
                name,
                ageBand,
                accountRole: intent === "guardian" ? "guardian" : "child",
              },
        ),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) { setError(payload.error ?? "Something went wrong."); return; }
      const safeNextPath = nextPath === "/guardian" || nextPath?.startsWith("/device-activation?code=")
        ? nextPath
        : null;
      router.push(safeNextPath ?? (intent === "guardian" ? "/guardian" : "/home"));
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const isGuardianIntent = intent === "guardian" || nextPath === "/guardian";
  const eyebrow = isForgot ? "Account recovery" : isGuardianIntent ? "Guardian family setup" : isSignup ? "Create your account" : "Welcome back";
  const heading = isForgot ? "Let’s get you back in." : isGuardianIntent ? (isSignup ? "Create guardian access." : "Sign in to your family space.") : isSignup ? "Join your clubhouse." : "Sign in to SparkyPals.";
  const description = isForgot
    ? "Use your approved email and we’ll prepare secure reset instructions."
    : isGuardianIntent
      ? "Continue to consent, devices, quiet hours, recovery, export, and deletion controls—without routine access to private conversations."
      : isSignup
        ? "A few details, then your friends, clubs, journal, and progress are ready."
        : "Continue your missions, conversations, and private journal.";

  return (
    <main className="min-h-screen bg-[#f4f7ff] px-4 py-4 text-[#17214b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1200px]">
        <header className="flex items-center justify-between rounded-[22px] border border-[#e0e6f1] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(42,58,110,0.07)] sm:px-6">
          <Link href="/"><SparkyPalsLogo /></Link>
          <Link href={isSignup ? "/login" : "/signup"} className="inline-flex min-h-11 items-center rounded-full bg-[#20265d] px-5 text-sm font-bold text-white">{isSignup ? "Sign in" : "Create account"}</Link>
        </header>

        <section className="mt-5 grid overflow-hidden rounded-[30px] border border-[#dfe5f3] bg-white shadow-[0_18px_54px_rgba(42,58,110,0.1)] lg:grid-cols-[0.88fr_1.12fr]">
          <div className="relative hidden min-h-[680px] overflow-hidden bg-[#e9f0ff] px-8 pt-10 lg:flex lg:flex-col">
            <div className="relative z-10">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5e6c9f]">A calm way in</p>
              <h1 className="mt-3 text-4xl font-bold leading-[1.02]">Your space is ready when you are.</h1>
              <p className="mt-4 max-w-sm text-sm leading-6 text-[#697392]">Friendly spaces, visible safety tools, and no pressure-heavy design.</p>
            </div>
            <NexMascot pose="idle" className="mt-auto -mb-16 max-w-[300px]" />
          </div>

          <div className="flex min-h-[680px] items-center px-5 py-10 sm:px-10 lg:px-14">
            <div className="mx-auto w-full max-w-[520px]">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5d6da4]">{eyebrow}</p>
              <h2 className="mt-3 text-4xl font-bold leading-[1.02] sm:text-5xl">{heading}</h2>
              <p className="mt-4 text-sm leading-6 text-[#697392] sm:text-base">{description}</p>
              {isGuardianIntent ? (
                <div className="mt-5 rounded-[16px] border border-[#d7e8e2] bg-[#f0faf6] px-4 py-3 text-sm leading-6 text-[#326d5d]">
                  Guardian access manages family policy and devices. Journals, goals, and routine conversations stay private.
                </div>
              ) : null}

              <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
                {isSignup ? <AuthInput label="Display name" icon={<UserRound className="h-4 w-4" />} value={name} onChange={setName} placeholder="What should friends call you?" /> : null}
                <AuthInput label="Email" icon={<Mail className="h-4 w-4" />} type="email" value={email} onChange={setEmail} placeholder="you@gmail.com" />
                {!isForgot ? <AuthInput label="Password" icon={<LockKeyhole className="h-4 w-4" />} type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" /> : null}
                {isSignup && !isGuardianIntent ? (
                  <label className="block">
                    <span className="mb-2 block text-sm font-bold text-[#344064]">Age band</span>
                    <select value={ageBand} onChange={(event) => setAgeBand(event.target.value as AgeBand)} className="min-h-13 w-full rounded-[17px] border border-[#dce3ef] bg-[#f9fafd] px-4 text-sm font-semibold text-[#17214b] outline-none">
                      {ageBandOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                ) : null}

                {error ? <div role="alert" className="rounded-[16px] border border-[#f0cfcf] bg-[#fff5f4] px-4 py-3 text-sm text-[#a63f3f]">{error}</div> : null}
                {success ? <div role="status" className="rounded-[16px] border border-[#cae9df] bg-[#effaf6] px-4 py-3 text-sm text-[#20745d]">{success}</div> : null}

                <button type="submit" disabled={loading} className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-[#2968f2] px-6 text-sm font-bold text-white shadow-[0_12px_26px_rgba(41,104,242,0.22)] disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? "Working…" : isForgot ? "Send reset link" : isSignup ? "Create account" : "Sign in"}<ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
                <Link href={isForgot ? "/login" : isSignup ? "/login" : "/forgot-password"} className="font-bold text-[#3c5eaa]">{isForgot ? "Back to sign in" : isSignup ? "Already have an account?" : "Forgot password?"}</Link>
                <Link href="/" className="font-semibold text-[#697392]">Back home</Link>
              </div>

              <div className="mt-8 rounded-[18px] border border-[#e0e6f1] bg-[#f8fafd] px-4 py-4">
                <p className="flex items-center gap-2 text-sm font-bold text-[#354064]"><ShieldCheck className="h-4 w-4 text-[#2aa37f]" /> Approved email access</p>
                <p className="mt-2 text-xs leading-5 text-[#7a84a2]">Supported domains: {ALLOWED_EMAIL_DOMAINS.join(", ")}.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
