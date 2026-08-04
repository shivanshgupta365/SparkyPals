import Link from "next/link";
import { Apple, CheckCircle2, Download, LockKeyhole, MonitorDown, ShieldCheck } from "lucide-react";

export default function DownloadPage() {
  return (
    <main className="min-h-screen bg-[#f8f6ff] px-5 py-8 text-[#1d2756]">
      <div className="mx-auto max-w-6xl">
        <nav className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3"><img src="/sparkypals-logo.png" alt="" className="h-12 w-12 object-contain" /><strong className="text-lg">SparkyPals</strong></Link>
          <Link href="/login" className="min-h-11 rounded-full border border-[#d7dbea] bg-white px-5 py-3 text-sm font-bold">Sign in</Link>
        </nav>
        <section className="mx-auto max-w-3xl py-16 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#e8f8f2] px-4 py-2 text-xs font-bold text-[#176d56]"><ShieldCheck className="h-4 w-4" />FREE FAMILY BETA</span>
          <h1 className="mt-6 font-[family-name:var(--font-space-grotesk)] text-5xl font-bold tracking-[-0.04em]">Your trusted clubhouse, on your computer.</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-[#66708f]">SparkyPals stores private content locally first and connects kids with approved friends and private clubs. No ads, stranger directory, or behavioural profiling.</p>
        </section>
        <div className="grid gap-5 md:grid-cols-2">
          <article className="rounded-[28px] border border-[#e1dff0] bg-white p-6 shadow-[0_18px_50px_rgba(45,50,99,0.08)]"><Apple className="h-9 w-9 text-[#5665e9]" /><h2 className="mt-4 text-2xl font-bold">SparkyPals for macOS</h2><p className="mt-2 text-[#6c7594]">macOS 12 or newer · Apple Silicon and Intel universal build.</p><button disabled className="mt-6 flex min-h-13 w-full items-center justify-center gap-2 rounded-[17px] bg-[#dfe2ed] px-5 font-bold text-[#79809a]"><Download className="h-5 w-5" />Signing review required</button></article>
          <article className="rounded-[28px] border border-[#e1dff0] bg-white p-6 shadow-[0_18px_50px_rgba(45,50,99,0.08)]"><MonitorDown className="h-9 w-9 text-[#5665e9]" /><h2 className="mt-4 text-2xl font-bold">SparkyPals for Windows</h2><p className="mt-2 text-[#6c7594]">Windows 10 22H2 or Windows 11 · x64 beta.</p><button disabled className="mt-6 flex min-h-13 w-full items-center justify-center gap-2 rounded-[17px] bg-[#dfe2ed] px-5 font-bold text-[#79809a]"><Download className="h-5 w-5" />Signing review required</button></article>
        </div>
        <section className="mt-8 grid gap-4 rounded-[28px] bg-[#242b63] p-6 text-white md:grid-cols-3">
          <p className="flex gap-3"><LockKeyhole className="h-6 w-6 shrink-0 text-[#8de0d4]" /><span><strong className="block">Local-first vault</strong><small className="text-[#c9d0ef]">Journal and cached social history stay on the device.</small></span></p>
          <p className="flex gap-3"><ShieldCheck className="h-6 w-6 shrink-0 text-[#8de0d4]" /><span><strong className="block">Guardian-approved</strong><small className="text-[#c9d0ef]">Consent and relationship policies are visible and clear.</small></span></p>
          <p className="flex gap-3"><CheckCircle2 className="h-6 w-6 shrink-0 text-[#8de0d4]" /><span><strong className="block">Private by default</strong><small className="text-[#c9d0ef]">No public child directory or advertising.</small></span></p>
        </section>
      </div>
    </main>
  );
}
