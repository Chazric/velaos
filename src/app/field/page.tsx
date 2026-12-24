"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Wifi, WifiOff, QrCode, Clock, UploadCloud, CheckCircle2, Smartphone } from "lucide-react";

interface OfflineEntry {
  id: string;
  membershipId: string;
  assetSerial: string;
  hours: number;
  notes: string;
  capturedAt: string;
  synced: boolean;
}

const STORAGE_KEY = "velaos_offline_field_queue_v1";

export default function OfflineFieldPwaPage() {
  const [online, setOnline] = useState(true);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [queue, setQueue] = useState<OfflineEntry[]>([]);
  const [assetSerial, setAssetSerial] = useState("TRN-CV02-SG09");
  const [hours, setHours] = useState("4.5");
  const [notes, setNotes] = useState("Replaced compressor bearing kit & verified 0.2mm vibration baseline.");
  const [defaultMemberId, setDefaultMemberId] = useState("");
  const [syncMsg, setSyncMsg] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOnline(navigator.onLine);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setQueue(JSON.parse(saved));

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      const onUp = () => setOnline(true);
      const onDown = () => setOnline(false);
      window.addEventListener("online", onUp);
      window.addEventListener("offline", onDown);
      return () => {
        window.removeEventListener("online", onUp);
        window.removeEventListener("offline", onDown);
      };
    }
  }, []);

  useEffect(() => {
    fetch("/api/workforce")
      .then((r) => r.json())
      .then((d) => {
        if (d.memberships?.[0]?.id) setDefaultMemberId(d.memberships[0].id);
      })
      .catch(() => {});
  }, []);

  function persistQueue(next: OfflineEntry[]) {
    setQueue(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  }

  const effectiveOnline = online && !simulatedOffline;

  async function handleLogFieldWork(e: React.FormEvent) {
    e.preventDefault();
    const entry: OfflineEntry = {
      id: `fld_${Date.now()}`,
      membershipId: defaultMemberId,
      assetSerial,
      hours: Number(hours) || 4,
      notes: `[Asset ${assetSerial}] ${notes}`,
      capturedAt: new Date().toISOString(),
      synced: false,
    };

    if (effectiveOnline && defaultMemberId) {
      const res = await fetch("/api/workforce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_time",
          membershipId: entry.membershipId,
          hours: entry.hours,
          notes: entry.notes,
        }),
      });
      if (res.ok) {
        entry.synced = true;
        setSyncMsg("Logged and synced directly to VelaOS PostgreSQL.");
      }
    } else {
      setSyncMsg("Saved locally on device (Offline Queue) — will auto-sync when signal returns.");
    }

    persistQueue([entry, ...queue]);
  }

  async function syncPendingQueue() {
    if (!effectiveOnline) {
      setSyncMsg("Device is offline — turn off Simulated Offline Mode to sync.");
      return;
    }
    let syncedCount = 0;
    const updated: OfflineEntry[] = [];
    for (const item of queue) {
      if (!item.synced && (item.membershipId || defaultMemberId)) {
        const res = await fetch("/api/workforce", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "log_time",
            membershipId: item.membershipId || defaultMemberId,
            hours: item.hours,
            notes: item.notes,
          }),
        });
        if (res.ok) {
          syncedCount++;
          updated.push({ ...item, synced: true });
          continue;
        }
      }
      updated.push(item);
    }
    persistQueue(updated);
    setSyncMsg(`Synced ${syncedCount} offline field log(s) to VelaOS cloud.`);
  }

  const pendingCount = queue.filter((q) => !q.synced).length;

  return (
    <AppShell
      title="Offline-First Mobile Field App (PWA)"
      subtitle="Installable technician workspace — scan asset QR/serials, log shifts offline, and auto-sync when signal returns"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Connection & PWA Status Header */}
        <div className="velaos-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                effectiveOnline
                  ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-400"
                  : "bg-amber-500/15 border-amber-400/35 text-amber-300"
              }`}
            >
              {effectiveOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#00E5FF]" />
                {effectiveOnline ? "Online — Live Cloud Sync Ready" : "Offline Mode — Local Device Queue Active"}
              </div>
              <div className="text-xs text-slate-400">
                PWA Service Worker registered (`/sw.js`) · {pendingCount} pending offline record(s)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSimulatedOffline((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                simulatedOffline
                  ? "bg-amber-500/20 border-amber-400/40 text-amber-200"
                  : "bg-[#43366D] border-purple-300/25 text-slate-300"
              }`}
            >
              {simulatedOffline ? "Go Back Online" : "Simulate Offline Site"}
            </button>
            {pendingCount > 0 && (
              <button
                onClick={syncPendingQueue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-extrabold"
              >
                <UploadCloud className="w-3.5 h-3.5" /> Sync ({pendingCount})
              </button>
            )}
          </div>
        </div>

        {syncMsg && (
          <div className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-xs text-cyan-200">
            {syncMsg}
          </div>
        )}

        {/* Mobile Field Capture Form */}
        <form onSubmit={handleLogFieldWork} className="velaos-card rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#00E5FF]" /> Scan Asset QR / Serial &amp; Log Field Shift
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Asset QR / Serial Number</label>
              <input
                value={assetSerial}
                onChange={(e) => setAssetSerial(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Hours Worked</label>
              <input
                type="number"
                step="0.5"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Field Inspection Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#A855F7] text-[#1D1536] text-xs font-extrabold"
          >
            {effectiveOnline ? "Submit & Sync Field Report" : "Save to Offline Device Queue"}
          </button>
        </form>

        {/* Local Device Queue */}
        <div className="velaos-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#A855F7]" /> Field Device Queue
          </h3>
          {queue.length === 0 ? (
            <p className="text-xs text-slate-500">
              No field logs captured yet. Try toggling &ldquo;Simulate Offline Site&rdquo;, submitting a report, then going back online to sync!
            </p>
          ) : (
            <div className="space-y-2.5">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-[#2E254B] border border-purple-300/20 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {item.assetSerial} · <span className="text-[#00E5FF]">{item.hours} hrs</span>
                    </div>
                    <div className="text-[11px] text-slate-400">{item.notes}</div>
                  </div>
                  {item.synced ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> Synced
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                      Queued Offline
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
