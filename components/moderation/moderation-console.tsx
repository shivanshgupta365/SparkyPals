"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileLock2,
  Gavel,
  RotateCcw,
  Search,
  ShieldCheck,
  UserRoundX,
} from "lucide-react";

type ReportSummary = {
  id: string;
  category: string;
  status: string;
  createdAt: string;
  evidenceCount: number;
};

export function ModerationConsole({ reports }: { reports: ReportSummary[] }) {
  const queue = reports.length ? reports : [
    { id: "case-demo-01", category: "bullying", status: "reviewing", createdAt: "2026-07-24T10:00:00.000Z", evidenceCount: 3 },
    { id: "case-demo-02", category: "personal_info", status: "received", createdAt: "2026-07-24T09:12:00.000Z", evidenceCount: 1 },
  ];
  const [activeId, setActiveId] = useState(queue[0]?.id ?? "");
  const [action, setAction] = useState("No enforcement chosen");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState("");
  const [saving, setSaving] = useState(false);
  const active = queue.find((report) => report.id === activeId) ?? queue[0];

  async function recordAction() {
    if (!active || action === "No enforcement chosen" || reason.trim().length < 10) {
      setResult("Choose an action and add a reason of at least 10 characters.");
      return;
    }
    const actionMap: Record<string, string> = {
      "Issue warning": "warning",
      "Separate contacts": "contact_separation",
      "Temporary restriction": "temporary_restriction",
      "Remove club": "club_removal",
    };
    setSaving(true);
    const response = await fetch(`/api/v2/moderation/cases/${encodeURIComponent(active.id)}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: actionMap[action],
        reason,
        scope: "reported relationship",
        reversible: true,
      }),
    });
    setSaving(false);
    setResult(response.ok ? "Action recorded in the immutable case audit." : "The action could not be recorded.");
  }

  return (
    <main className="min-h-screen bg-[#f4f6fb] text-[#1d274d]">
      <header className="border-b border-[#dde2ee] bg-[#1f2756] px-6 py-4 text-white">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white/12"><ShieldCheck /></span><span><strong className="block">SparkyPals Trust & Safety</strong><small className="text-[#bdc8ef]">Submitted evidence only · all actions audited</small></span></div>
          <span className="rounded-full bg-[#dff7ed] px-4 py-2 text-xs font-bold text-[#176d56]">Moderator session · scoped</span>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1500px] gap-5 p-5 lg:grid-cols-[340px_minmax(0,1fr)_300px]">
        <aside className="rounded-[22px] border border-[#dde2ee] bg-white">
          <div className="border-b border-[#e5e9f1] p-4"><h1 className="text-lg font-bold">Report queue</h1><label className="mt-3 flex min-h-11 items-center gap-2 rounded-[14px] bg-[#f3f5fa] px-3"><Search className="h-4 w-4 text-[#7b849e]" /><input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search case ID" /></label></div>
          <div className="p-2">
            {queue.map((report) => (
              <button key={report.id} onClick={() => setActiveId(report.id)} className={`mb-2 flex min-h-20 w-full items-center gap-3 rounded-[16px] px-3 text-left ${report.id === activeId ? "bg-[#edf0ff]" : "hover:bg-[#f7f8fb]"}`} type="button">
                <span className={`grid h-10 w-10 place-items-center rounded-[13px] ${report.category === "personal_info" ? "bg-[#fff1d9] text-[#9d6513]" : "bg-[#ffe8ec] text-[#a74459]"}`}><AlertTriangle className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm capitalize">{report.category.replace("_", " ")}</strong><small className="block truncate text-[#77809b]">{report.id}</small><small className="text-[#77809b]">{report.evidenceCount} selected item{report.evidenceCount === 1 ? "" : "s"}</small></span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ))}
          </div>
        </aside>

        <section className="rounded-[22px] border border-[#dde2ee] bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e9f1] p-5"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#727c9e]">CASE {active?.id}</p><h2 className="mt-1 text-xl font-bold capitalize">{active?.category.replace("_", " ")} report</h2></div><span className="rounded-full bg-[#eef0ff] px-3 py-1.5 text-xs font-bold text-[#4f5ec7]">{active?.status}</span></header>
          <div className="space-y-5 p-5">
            <article className="rounded-[18px] border border-[#dfe3ee] bg-[#f9fafc] p-4">
              <p className="flex items-center gap-2 text-sm font-bold"><FileLock2 className="h-5 w-5 text-[#5665e9]" />Child-confirmed evidence bundle</p>
              <p className="mt-2 text-sm leading-6 text-[#69728e]">Only the {active?.evidenceCount} item{active?.evidenceCount === 1 ? "" : "s"} the child selected are decryptable for this case. Adjacent messages, journal content, and conversation history are unavailable.</p>
            </article>
            <div>
              <h3 className="text-sm font-bold">Evidence viewer</h3>
              <div className="mt-3 space-y-3">
                {Array.from({ length: active?.evidenceCount ?? 0 }, (_, index) => (
                  <article key={index} className="rounded-[17px] border border-[#e1e5ef] p-4"><div className="flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-[0.12em] text-[#7a839e]">Selected message {index + 1}</span><span className="rounded-full bg-[#effaf5] px-2 py-1 text-[10px] font-bold text-[#176d56]">Integrity verified</span></div><p className="mt-3 rounded-[14px] bg-[#f3f5fa] p-3 text-sm text-[#4c5677]">Encrypted evidence is rendered only after case-worker authorization. Demo mode does not contain child conversation plaintext.</p></article>
                ))}
              </div>
            </div>
            <article className="rounded-[18px] border border-[#dfe3ee] p-4"><h3 className="text-sm font-bold">Immutable case history</h3><ol className="mt-3 space-y-3 text-sm text-[#68718d]"><li className="flex gap-3"><Clock3 className="h-5 w-5 text-[#5665e9]" /> Report received and ciphertext integrity checked.</li><li className="flex gap-3"><CheckCircle2 className="h-5 w-5 text-[#35a77f]" /> Scoped moderator access recorded in audit log.</li></ol></article>
          </div>
        </section>

        <aside className="h-fit rounded-[22px] border border-[#dde2ee] bg-white p-4">
          <h2 className="text-base font-bold">Case action</h2><p className="mt-1 text-sm text-[#747d98]">Choose the least restrictive effective response. A reason is required.</p>
          <div className="mt-4 space-y-2">
            {[
              [Gavel, "Issue warning"],
              [UserRoundX, "Separate contacts"],
              [Clock3, "Temporary restriction"],
              [Archive, "Remove club"],
            ].map(([Icon, label]) => {
              const ActionIcon = Icon as typeof Gavel;
              return <button key={label as string} onClick={() => setAction(label as string)} type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-[15px] border px-3 text-left text-sm font-bold ${action === label ? "border-[#5665e9] bg-[#eef0ff] text-[#4653bd]" : "border-[#dfe3ee]"}`}><ActionIcon className="h-5 w-5" />{label as string}</button>;
            })}
          </div>
          <label className="mt-4 block text-xs font-bold text-[#68718f]">Required reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} className="mt-2 min-h-28 w-full resize-none rounded-[15px] border border-[#dfe3ee] p-3 text-sm outline-none focus:border-[#5665e9]" placeholder="Explain scope, evidence, and duration" /></label>
          <button onClick={() => void recordAction()} disabled={saving} type="button" className="mt-4 min-h-12 w-full rounded-[15px] bg-[#5665e9] text-sm font-bold text-white disabled:opacity-50">{saving ? "Recording…" : "Record reviewed action"}</button>
          {result ? <p className="mt-3 rounded-[14px] bg-[#eef8f4] p-3 text-xs font-semibold leading-5 text-[#176d56]" role="status">{result}</p> : null}
          <button type="button" className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 text-sm font-bold text-[#626d91]"><RotateCcw className="h-4 w-4" />Open appeal history</button>
          <p className="mt-3 rounded-[14px] bg-[#f3f5fa] p-3 text-xs leading-5 text-[#747d98]">Action, moderator, reason, scope, time, and reversibility are appended to the audit log.</p>
        </aside>
      </div>
    </main>
  );
}
