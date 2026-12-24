"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Cpu, Sparkles, Wrench, Plus, AlertOctagon, CheckCircle2 } from "lucide-react";

interface AssetItem {
  id: string;
  name: string;
  category: string;
  serialNumber: string;
  location: string;
  region: string;
  purchaseCost: number;
  usageHours: number;
  serviceIntervalHours: number;
  healthScore: number;
  status: string;
  predictedNextService: string | null;
  forecast90DayCost: number;
  aiSummary: string | null;
  maintenanceRecords: { id: string; performedAt: string; description: string; cost: number; technician: string }[];
}

export default function AssetsPage() {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Power Generation",
    serialNumber: "",
    location: "Chicago Hub, USA",
    region: "North America",
    purchaseCost: "220000",
    usageHours: "450",
    serviceIntervalHours: "500",
  });

  async function load() {
    const res = await fetch("/api/assets");
    const d = await res.json();
    if (!d.error) setAssets(d.assets || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function runPredictiveAI(asset: AssetItem, logService = false) {
    setRunningId(asset.id);
    await fetch("/api/assets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assetId: asset.id,
        action: logService ? "log_maintenance" : "analyze",
        usageHours: logService ? asset.usageHours : asset.usageHours + 60,
        description: logService ? "Completed AI-recommended preventive maintenance overhaul" : undefined,
        cost: logService ? Math.round(asset.forecast90DayCost * 0.8) : undefined,
      }),
    });
    await load();
    setRunningId(null);
  }

  async function handleAddAsset(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setShowAdd(false);
    setForm({ ...form, name: "", serialNumber: "" });
    load();
  }

  const total90DayCost = assets.reduce((s, a) => s + a.forecast90DayCost, 0);
  const avgHealth = assets.length ? Math.round(assets.reduce((s, a) => s + a.healthScore, 0) / assets.length) : 0;

  return (
    <AppShell
      title="Equipment, Fleet & Predictive Maintenance AI"
      subtitle="Global asset registry, telemetry health scores (0–100), and AI 90-day operating cost forecasts"
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Monitored Global Assets</div>
            <div className="text-2xl font-extrabold text-white mt-1">{assets.length}</div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Average AI Health Score</div>
            <div className="text-2xl font-extrabold text-[#00E5FF] mt-1">{avgHealth}/100</div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">90-Day Predicted OpEx</div>
            <div className="text-2xl font-extrabold text-[#A855F7] mt-1">
              ${total90DayCost.toLocaleString()}
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">Critical / Due Soon</div>
              <div className="text-2xl font-extrabold text-rose-400 mt-1">
                {assets.filter((a) => a.status === "CRITICAL" || a.status === "MAINTENANCE_DUE").length}
              </div>
            </div>
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Register Asset
            </button>
          </div>
        </div>

        {/* Asset Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {assets.map((a) => {
            const scoreColor =
              a.healthScore < 45
                ? "text-rose-400 border-rose-500/40 bg-rose-500/10"
                : a.healthScore < 70
                  ? "text-amber-300 border-amber-500/40 bg-amber-500/10"
                  : "text-emerald-400 border-emerald-500/40 bg-emerald-500/10";
            return (
              <div key={a.id} className="velaos-card rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#00E5FF]" />
                      <h3 className="text-sm font-bold text-white">{a.name}</h3>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {a.category} · SN: <span className="text-slate-200">{a.serialNumber}</span> · {a.location}
                    </div>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border text-center shrink-0 ${scoreColor}`}>
                    <div className="text-[10px] uppercase font-semibold opacity-80">Health</div>
                    <div className="text-lg font-extrabold leading-tight">{a.healthScore}</div>
                  </div>
                </div>

                {/* Telemetry Stats */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#2E254B]/80 border border-purple-300/20 p-2">
                    <div className="text-[10px] text-slate-400">Usage Hours</div>
                    <div className="text-xs font-bold text-white">{a.usageHours.toLocaleString()}h</div>
                  </div>
                  <div className="rounded-lg bg-[#2E254B]/80 border border-purple-300/20 p-2">
                    <div className="text-[10px] text-slate-400">Next Service</div>
                    <div className="text-xs font-bold text-cyan-300">
                      {a.predictedNextService ? new Date(a.predictedNextService).toLocaleDateString() : "TBD"}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#2E254B]/80 border border-purple-300/20 p-2">
                    <div className="text-[10px] text-slate-400">90-Day Forecast</div>
                    <div className="text-xs font-bold text-[#A855F7]">
                      ${a.forecast90DayCost.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* AI Summary */}
                <div className="rounded-lg bg-cyan-500/5 border border-cyan-500/15 p-3 text-xs text-slate-300 flex items-start gap-2">
                  {a.healthScore < 45 ? (
                    <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#00E5FF] shrink-0 mt-0.5" />
                  )}
                  <span>{a.aiSummary}</span>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">
                    Purchase Value: ${a.purchaseCost.toLocaleString()} · {a.maintenanceRecords.length} logs
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={runningId === a.id}
                      onClick={() => runPredictiveAI(a, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#43366D] hover:bg-slate-700 text-xs font-semibold text-slate-200"
                    >
                      <Wrench className="w-3.5 h-3.5 text-cyan-400" /> Log Service
                    </button>
                    <button
                      disabled={runningId === a.id}
                      onClick={() => runPredictiveAI(a, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-xs font-semibold text-purple-200"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {runningId === a.id ? "Analyzing..." : "Run Predictive AI"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Register Asset Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddAsset} className="w-full max-w-lg velaos-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Register Equipment / Fleet Asset</h2>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Asset Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input required placeholder="Serial Number" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input type="number" placeholder="Purchase Cost ($)" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input type="number" placeholder="Usage Hours" value={form.usageHours} onChange={(e) => setForm({ ...form, usageHours: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold">Add Asset</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
