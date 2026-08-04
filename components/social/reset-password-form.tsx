"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Could not reset your password.");
        return;
      }

      setSuccess("Password reset complete. You are now signed in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-screen bg-slate-950 px-4 py-12 text-white">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-6">
        <h1 className="text-2xl font-semibold">Reset password</h1>
        <p className="mt-2 text-sm text-slate-300">Set a new password to continue to SparkyPals.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm">Token</span>
            <input
              value={token}
              readOnly
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-slate-300"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm">New password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm"
              placeholder="At least 8 characters"
            />
          </label>

          {error ? (
            <div className="rounded-xl border border-rose-300/25 bg-rose-500/15 px-3 py-2 text-sm text-rose-100">
              {error}
            </div>
          ) : null}
          {success ? (
            <div className="rounded-xl border border-emerald-300/25 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-100">
              {success}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy || !token}
            className="w-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60"
          >
            {busy ? "Resetting..." : "Reset password"}
          </button>
        </form>

        <Link href="/login" className="mt-4 inline-block text-sm text-cyan-300 hover:text-cyan-200">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
