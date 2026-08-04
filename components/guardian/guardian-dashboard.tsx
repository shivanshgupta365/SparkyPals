"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Database,
  Download,
  Laptop2,
  LockKeyhole,
  MoonStar,
  RotateCcw,
  RotateCcwKey,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";

type GuardianSettings = {
  childId: string;
  friendApprovalRequired: boolean;
  clubApprovalRequired: boolean;
  newDeviceApprovalRequired: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  privateLockScreenNotifications: boolean;
  storageQuotaBytes: number;
};

type StatusTone = "neutral" | "success" | "error";

type GuardianDevice = {
  id: string;
  label: string;
  platform: "macos" | "windows" | "web";
  approvalState: "pending" | "approved" | "revoked";
  createdAt: string;
  revokedAt: string | null;
};

function isGuardianSettings(value: unknown): value is GuardianSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<GuardianSettings>;
  return (
    typeof candidate.childId === "string"
    && typeof candidate.friendApprovalRequired === "boolean"
    && typeof candidate.clubApprovalRequired === "boolean"
    && typeof candidate.newDeviceApprovalRequired === "boolean"
    && (typeof candidate.quietHoursStart === "string" || candidate.quietHoursStart === null)
    && (typeof candidate.quietHoursEnd === "string" || candidate.quietHoursEnd === null)
    && typeof candidate.privateLockScreenNotifications === "boolean"
    && typeof candidate.storageQuotaBytes === "number"
  );
}

function formatQuota(bytes: number) {
  const gibibytes = bytes / (1024 * 1024 * 1024);
  return `${Number.isInteger(gibibytes) ? gibibytes : gibibytes.toFixed(1)} GB`;
}

function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-11 w-16 shrink-0 rounded-full p-1 transition disabled:cursor-not-allowed disabled:opacity-60 ${checked ? "bg-[#5665e9]" : "bg-[#cbd2e4]"}`}
    >
      <span className={`block h-9 w-9 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}

export function GuardianDashboard({
  guardianName,
  childName,
  childId,
}: {
  guardianName: string;
  childName: string;
  childId: string;
}) {
  const [settings, setSettings] = useState<GuardianSettings | null>(null);
  const [status, setStatus] = useState("Loading the current guardian policy…");
  const [statusTone, setStatusTone] = useState<StatusTone>("neutral");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [devices, setDevices] = useState<GuardianDevice[]>([]);
  const [deviceStatus, setDeviceStatus] = useState("Loading device inventory…");
  const [deviceBusy, setDeviceBusy] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setStatusTone("neutral");
      setStatus("Loading the current guardian policy…");
      try {
        const response = await fetch(`/api/v2/guardian/settings?childId=${encodeURIComponent(childId)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({})) as { settings?: unknown; error?: { message?: string } };
        if (!response.ok || !isGuardianSettings(payload.settings) || payload.settings.childId !== childId) {
          throw new Error(payload.error?.message ?? "The guardian policy could not be loaded.");
        }
        setSettings(payload.settings);
        setStatusTone("success");
        setStatus("Current guardian policy loaded.");
      } catch (error) {
        if (controller.signal.aborted) return;
        setSettings(null);
        setStatusTone("error");
        setStatus(error instanceof Error ? error.message : "The guardian policy could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [childId, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/v2/guardian/devices?childId=${encodeURIComponent(childId)}`, {
        cache: "no-store",
        signal: controller.signal,
      }).then(async (response) => {
        const payload = await response.json().catch(() => ({})) as { devices?: GuardianDevice[]; error?: { message?: string } };
        if (!response.ok || !Array.isArray(payload.devices)) throw new Error(payload.error?.message ?? "Device inventory could not be loaded.");
        setDevices(payload.devices);
        setDeviceStatus(payload.devices.length ? "Current device inventory loaded." : "No desktop devices are linked yet.");
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) setDeviceStatus(error instanceof Error ? error.message : "Device inventory could not be loaded.");
      });
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [childId, reloadKey]);

  async function revokeDevice(device: GuardianDevice) {
    if (!window.confirm(`Revoke ${device.label}? It will lose cloud access and must be approved again.`)) return;
    setDeviceBusy(device.id);
    setDeviceStatus(`Revoking ${device.label}…`);
    try {
      const response = await fetch("/api/v2/guardian/devices", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ childId, deviceId: device.id, action: "revoke" }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "The device could not be revoked.");
      setDevices((current) => current.map((entry) => entry.id === device.id ? { ...entry, approvalState: "revoked", revokedAt: new Date().toISOString() } : entry));
      setDeviceStatus(`${device.label} was revoked.`);
    } catch (error) {
      setDeviceStatus(error instanceof Error ? error.message : "The device could not be revoked.");
    } finally {
      setDeviceBusy(null);
    }
  }

  function update<K extends keyof GuardianSettings>(key: K, value: GuardianSettings[K]) {
    setSettings((current) => current ? { ...current, [key]: value } : current);
    setStatusTone("neutral");
    setStatus("Changes are waiting to save.");
  }

  async function save() {
    if (!settings || saving) return;
    setSaving(true);
    setStatusTone("neutral");
    setStatus("Saving guardian policy…");
    try {
      const response = await fetch("/api/v2/guardian/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = await response.json().catch(() => ({})) as { settings?: unknown; error?: { message?: string } };
      if (!response.ok || !isGuardianSettings(payload.settings)) {
        throw new Error(payload.error?.message ?? "Could not save policy. Try again.");
      }
      setSettings(payload.settings);
      setStatusTone("success");
      setStatus("Guardian policy saved.");
    } catch (error) {
      setStatusTone("error");
      setStatus(error instanceof Error ? error.message : "Could not save policy. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const statusClass = statusTone === "error"
    ? "border-[#efcfd3] bg-[#fff4f4] text-[#8a3d49]"
    : statusTone === "success"
      ? "border-[#cceade] bg-[#effaf5] text-[#166750]"
      : "border-[#dbe1ef] bg-[#f5f7fc] text-[#596685]";
  const StatusIcon = statusTone === "error" ? AlertCircle : statusTone === "success" ? CheckCircle2 : RotateCcw;

  return (
    <main className="min-h-screen bg-[#f7f5ff] text-[#1e2757]">
      <header className="border-b border-[#e1def2] bg-white/90 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/sparkypals-logo.png" alt="" className="h-11 w-11 object-contain" />
            <div><strong className="text-lg">SparkyPals Guardian</strong><p className="text-xs text-[#747c9e]">Controls without routine conversation surveillance</p></div>
          </div>
          <div className="rounded-full bg-[#eef0ff] px-4 py-2 text-sm font-bold text-[#4653bf]">{guardianName}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-7 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit rounded-[26px] bg-[#22285f] p-4 text-white shadow-[0_18px_48px_rgba(28,35,91,0.16)]">
          <p className="px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#c6cef8]">Family</p>
          <div className="flex min-h-14 w-full items-center gap-3 rounded-[17px] bg-white px-3 text-left text-[#22285f]">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#dce2ff] font-bold">{childName.slice(0, 1)}</span>
            <span><strong className="block text-sm">{childName}</strong><small>Ages 8–12 policy</small></span>
          </div>
          <nav className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1" aria-label="Guardian dashboard sections">
            {[
              ["#guardian-overview", ShieldCheck, "Overview"],
              ["#guardian-relationships", UsersRound, "Relationships"],
              ["#guardian-devices", Laptop2, "Devices"],
              ["#guardian-quiet-hours", MoonStar, "Quiet hours"],
              ["#guardian-data", Database, "Data & storage"],
            ].map(([href, Icon, label]) => {
              const ItemIcon = Icon as typeof ShieldCheck;
              return (
                <a key={label as string} href={href as string} className="flex min-h-12 w-full items-center gap-2 rounded-[15px] px-3 text-left text-sm font-semibold text-[#d8defa] hover:bg-white/10 sm:gap-3">
                  <ItemIcon className="h-5 w-5 shrink-0" />{label as string}
                </a>
              );
            })}
            <span aria-disabled="true" className="flex min-h-12 w-full items-center gap-2 rounded-[15px] px-3 text-left text-sm font-semibold text-[#8f99c7] sm:gap-3">
              <RotateCcwKey className="h-5 w-5 shrink-0" />Recovery <small className="ml-auto text-[10px]">Beta</small>
            </span>
          </nav>
        </aside>

        <section id="guardian-overview">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6973a4]">FAMILY OVERVIEW</p><h1 className="mt-2 font-[family-name:var(--font-space-grotesk)] text-3xl font-bold">A calm, private setup for {childName}</h1><p className="mt-2 max-w-2xl text-[#68708f]">You approve relationships, devices, and schedules. Private chat and journal content stays private unless {childName} chooses evidence for a safety report.</p></div>
            <button onClick={() => void save()} disabled={loading || saving || !settings} className="min-h-12 rounded-full bg-[#5665e9] px-6 text-sm font-bold text-white shadow-[0_10px_24px_rgba(86,101,233,0.25)] disabled:cursor-not-allowed disabled:opacity-55" type="button">{saving ? "Saving…" : "Save policies"}</button>
          </div>

          <div className={`mb-5 flex min-h-11 items-center gap-2 rounded-[16px] border px-4 text-sm font-semibold ${statusClass}`} role="status" aria-live="polite" aria-busy={loading || saving}>
            <StatusIcon className="h-5 w-5 shrink-0" />
            <span className="flex-1">{status}</span>
            {statusTone === "error" ? (
              <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="min-h-11 rounded-full border border-current px-4 text-xs font-bold">
                Try again
              </button>
            ) : null}
          </div>

          {!settings ? (
            <section className="rounded-[26px] border border-[#e0dff0] bg-white p-8 text-center shadow-[0_12px_34px_rgba(39,46,94,0.07)]">
              <ShieldCheck className="mx-auto h-9 w-9 text-[#6973a4]" />
              <h2 className="mt-4 text-xl font-bold">{loading ? "Loading family controls…" : "Family controls are unavailable"}</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#717997]">
                No policy values are shown or saved until the current guardian settings are verified.
              </p>
            </section>
          ) : (
            <div className="grid gap-5 xl:grid-cols-2">
              <article id="guardian-relationships" className="scroll-mt-5 rounded-[26px] border border-[#e0dff0] bg-white p-5 shadow-[0_12px_34px_rgba(39,46,94,0.07)]">
                <h2 className="flex items-center gap-2 text-lg font-bold"><UserRoundCheck className="text-[#5665e9]" />Relationship approvals</h2>
                <p className="mt-1 text-sm text-[#717997]">Decide when a new trusted connection needs your review.</p>
                <div className="mt-5 space-y-4">
                  <label className="flex min-h-14 items-center justify-between gap-4 rounded-[18px] bg-[#f7f6fc] px-4"><span><strong className="block text-sm">New friends</strong><small className="text-[#747c9e]">Invite-code requests wait for approval</small></span><Toggle label="Require friend approval" checked={settings.friendApprovalRequired} disabled={saving} onChange={(value) => update("friendApprovalRequired", value)} /></label>
                  <label className="flex min-h-14 items-center justify-between gap-4 rounded-[18px] bg-[#f7f6fc] px-4"><span><strong className="block text-sm">New clubs</strong><small className="text-[#747c9e]">Private club creation waits for approval</small></span><Toggle label="Require club approval" checked={settings.clubApprovalRequired} disabled={saving} onChange={(value) => update("clubApprovalRequired", value)} /></label>
                </div>
                <button type="button" disabled aria-describedby="pending-review-status" className="mt-5 flex min-h-11 w-full cursor-not-allowed items-center justify-between rounded-[16px] border border-[#dfe2ee] px-4 text-left text-sm font-bold text-[#78809a] opacity-75">
                  Pending-request review <span className="text-xs">Not available in beta</span>
                </button>
                <p id="pending-review-status" className="mt-2 text-xs leading-5 text-[#747c9e]">No request count is shown until the guardian approval queue is connected.</p>
              </article>

              <article id="guardian-quiet-hours" className="scroll-mt-5 rounded-[26px] border border-[#e0dff0] bg-white p-5 shadow-[0_12px_34px_rgba(39,46,94,0.07)]">
                <h2 className="flex items-center gap-2 text-lg font-bold"><Clock3 className="text-[#5665e9]" />Quiet hours</h2>
                <p className="mt-1 text-sm text-[#717997]">Notifications bundle silently. Journaling and offline activities still work.</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <label className="text-xs font-bold text-[#646d92]">Starts<input type="time" value={settings.quietHoursStart ?? ""} disabled={saving} onChange={(event) => update("quietHoursStart", event.target.value || null)} className="mt-2 min-h-12 w-full rounded-[15px] border border-[#dfe2ee] px-3 text-base text-[#1e2757] disabled:opacity-60" /></label>
                  <label className="text-xs font-bold text-[#646d92]">Ends<input type="time" value={settings.quietHoursEnd ?? ""} disabled={saving} onChange={(event) => update("quietHoursEnd", event.target.value || null)} className="mt-2 min-h-12 w-full rounded-[15px] border border-[#dfe2ee] px-3 text-base text-[#1e2757] disabled:opacity-60" /></label>
                </div>
                <label className="mt-5 flex min-h-14 items-center justify-between gap-4 rounded-[18px] bg-[#f7f6fc] px-4"><span><strong className="block text-sm">Private lock-screen alerts</strong><small className="text-[#747c9e]">Hide sender and message previews</small></span><Toggle label="Private lock screen notifications" checked={settings.privateLockScreenNotifications} disabled={saving} onChange={(value) => update("privateLockScreenNotifications", value)} /></label>
              </article>

              <article id="guardian-devices" className="scroll-mt-5 rounded-[26px] border border-[#e0dff0] bg-white p-5 shadow-[0_12px_34px_rgba(39,46,94,0.07)]">
                <h2 className="flex items-center gap-2 text-lg font-bold"><Laptop2 className="text-[#5665e9]" />Device approvals</h2>
                <p className="mt-1 text-sm text-[#717997]">New devices cannot restore social history until approved.</p>
                <p className="mt-3 text-xs leading-5 text-[#747c9e]" role="status" aria-live="polite">{deviceStatus}</p>
                <div className="mt-4 grid gap-3">
                  {devices.map((device) => (
                    <div key={device.id} className="flex min-h-16 items-center gap-3 rounded-[18px] border border-[#dfe2ee] bg-[#f7f6fc] p-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-white text-[#5665e9]"><Laptop2 className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{device.label}</strong><small className="text-[#747c9e]">{device.platform === "macos" ? "macOS" : device.platform === "windows" ? "Windows" : "Web"} · {device.approvalState}</small></span>
                      {device.approvalState !== "revoked" ? <button type="button" disabled={deviceBusy === device.id} onClick={() => void revokeDevice(device)} className="min-h-11 rounded-full border border-[#efcfd3] px-4 text-xs font-bold text-[#924858] disabled:opacity-50">{deviceBusy === device.id ? "Revoking…" : "Revoke"}</button> : <span className="rounded-full bg-[#f3e7ea] px-3 py-2 text-xs font-bold text-[#924858]">Revoked</span>}
                    </div>
                  ))}
                  {!devices.length ? <div className="rounded-[18px] border border-dashed border-[#dfe2ee] bg-[#f7f6fc] p-4 text-sm text-[#747c9e]">Approve a device from the browser link opened by the child desktop app.</div> : null}
                </div>
                <label className="mt-4 flex min-h-14 items-center justify-between gap-4 rounded-[18px] bg-[#f7f6fc] px-4"><span><strong className="block text-sm">Approve every new device</strong><small className="text-[#747c9e]">Required for ages 8–12</small></span><Toggle label="Require new device approval" checked={settings.newDeviceApprovalRequired} disabled={saving} onChange={(value) => update("newDeviceApprovalRequired", value)} /></label>
              </article>

              <article id="guardian-data" className="scroll-mt-5 rounded-[26px] border border-[#e0dff0] bg-white p-5 shadow-[0_12px_34px_rgba(39,46,94,0.07)]">
                <h2 className="flex items-center gap-2 text-lg font-bold"><Database className="text-[#5665e9]" />Local storage</h2>
                <p className="mt-1 text-sm text-[#717997]">Local quota: {formatQuota(settings.storageQuotaBytes)} per child profile.</p>
                <div className="mt-5 rounded-[18px] border border-[#dfe2ee] bg-[#f7f6fc] p-4">
                  <strong className="block text-sm">Storage usage stays on the child’s device</strong>
                  <p className="mt-1 text-xs leading-5 text-[#747c9e]">The guardian portal does not upload or estimate used storage. The desktop storage manager shows the current total.</p>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3" id="guardian-data-actions-status">
                  <button type="button" disabled className="flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[16px] border border-[#dfe2ee] text-sm font-bold text-[#78809a] opacity-70"><Download className="h-4 w-4" />Export · Beta</button>
                  <button type="button" disabled className="flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[16px] border border-[#f0d4d9] text-sm font-bold text-[#95616b] opacity-70"><Trash2 className="h-4 w-4" />Delete · Beta</button>
                </div>
                <p className="mt-3 text-xs leading-5 text-[#747c9e]">Export and deletion stay unavailable here until their verified request and confirmation flows are connected.</p>
                <p className="mt-4 flex gap-2 text-xs leading-5 text-[#747c9e]"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" />Journal content is local-only by default and is not included in routine guardian exports.</p>
              </article>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
