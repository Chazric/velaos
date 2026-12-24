"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import WorldPerformanceMap from "@/components/WorldPerformanceMap";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ArrowUpRight, ArrowRight, Sparkles, Mic } from "lucide-react";

interface DashboardData {
  organization: { name: string; planTier: string; platformFeeBps: number };
  kpis: {
    globalRevenueUsd: number;
    revenueDeltaPct: number;
    operationalEfficiency: number;
    activeJobsCount: number;
    totalJobsCount: number;
    settledVolumeCents: number;
    platformFeesCents: number;
    seatsUsed: number;
    seatLimit: number;
    criticalAssets: number;
    unreadMessages: number;
  };
  revenueSparkline: { p: number; v: number }[];
  jobsSparkline: { p: string; active: number; completed: number }[];
  regionalAssetStats: {
    region: string;
    fullRegion: string;
    health: number;
    forecastK: number;
    revenueK: number;
  }[];
  forecastSeries: { month: string; revenue: number; cost: number }[];
  workforceSeries: { quarter: string; headcount: number; turnover: number }[];
  stageCounts: {
    LEAD: number;
    SCHEDULED: number;
    IN_PROGRESS: number;
    COMPLETED: number;
    INVOICED: number;
  };
  openInvoicesCount: number;
}

function SemicircleGauge({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 46;
  const circ = Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative flex flex-col items-center justify-center w-36 h-20">
      <svg viewBox="0 0 120 68" className="w-36 h-20 overflow-visible">
        <defs>
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#00E5FF" />
          </linearGradient>
        </defs>
        <path
          d="M 14 58 A 46 46 0 0 1 106 58"
          fill="none"
          stroke="#1E293B"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 14 58 A 46 46 0 0 1 106 58"
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ filter: "drop-shadow(0 0 8px rgba(0,229,255,0.45))" }}
        />
      </svg>
      <div className="absolute bottom-0 text-center">
        <span className="text-xl font-extrabold text-white">{clamped}%</span>
      </div>
    </div>
  );
}

export default function ExecutiveDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setData(d);
      })
      .catch(() => {});
  }, []);

  const kpis = data?.kpis;
  const stages = [
    { key: "LEAD", label: "Lead", count: data?.stageCounts.LEAD ?? 2, color: "border-slate-600 text-slate-300" },
    { key: "SCHEDULED", label: "Scheduled", count: data?.stageCounts.SCHEDULED ?? 1, color: "border-blue-500/50 text-blue-300" },
    { key: "IN_PROGRESS", label: "Active", count: data?.stageCounts.IN_PROGRESS ?? 2, color: "border-[#00E5FF]/70 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.2)]" },
    { key: "COMPLETED", label: "Done", count: data?.stageCounts.COMPLETED ?? 1, color: "border-purple-500/60 text-purple-300" },
    { key: "INVOICED", label: "Paid", count: data?.stageCounts.INVOICED ?? 2, color: "border-emerald-500/60 text-emerald-300" },
  ];

  return (
    <AppShell
      title="VelaOS Global Operations Dashboard"
      subtitle="Multi-tenant worldwide executive command center — live telemetry, AI concierge & Stripe Connect settlements"
    >
      <div className="space-y-5">
        {/* Quick Executive Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-cyan-500/10 via-[#131A29] to-purple-500/10 border border-cyan-500/20 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Sparkles className="w-4 h-4 text-[#00E5FF]" />
            <span>
              <strong className="text-white">{kpis?.criticalAssets ?? 3}</strong> assets flagged by Predictive AI ·{" "}
              <strong className="text-white">{data?.openInvoicesCount ?? 2}</strong> invoices awaiting Stripe Connect settlement ·{" "}
              <strong className="text-white">{kpis?.unreadMessages ?? 6}</strong> multilingual customer threads active
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/jobs?tab=concierge"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-xs font-semibold text-purple-200 transition-colors"
            >
              <Mic className="w-3.5 h-3.5" /> Launch AI Voice Concierge
            </Link>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-semibold text-[#00E5FF] transition-colors"
            >
              Generate Invoice <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 1. TOP KPI ROW (3 Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 1: Global Revenue */}
          <div className="velaos-card rounded-xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Global Revenue
              </div>
              <div className="text-3xl font-extrabold tracking-tight text-white">
                ${((kpis?.globalRevenueUsd ?? 248600)).toLocaleString()}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                  <ArrowUpRight className="w-3.5 h-3.5" /> +{kpis?.revenueDeltaPct ?? 18.4}%
                </span>
                <span className="text-slate-400">
                  Platform Fees: ${((kpis?.platformFeesCents ?? 112000) / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.revenueSparkline || []}>
                  <defs>
                    <linearGradient id="revSpark" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00E5FF" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#00E5FF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="#00E5FF"
                    strokeWidth={2.4}
                    fill="url(#revSpark)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 2: Operational Efficiency */}
          <div className="velaos-card rounded-xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Operational Efficiency
              </div>
              <div className="text-3xl font-extrabold tracking-tight text-white">
                {kpis?.operationalEfficiency ?? 77}%
              </div>
              <div className="text-xs text-slate-400">
                AI Fleet Health &amp; SLA Compliance across 5 regions
              </div>
            </div>
            <SemicircleGauge value={kpis?.operationalEfficiency ?? 77} />
          </div>

          {/* Card 3: Active Projects / Jobs */}
          <div className="velaos-card rounded-xl p-5 flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Projects / Jobs
              </div>
              <div className="text-3xl font-extrabold tracking-tight text-white">
                {kpis?.activeJobsCount ?? 6}{" "}
                <span className="text-sm font-semibold text-slate-400">
                  / {kpis?.totalJobsCount ?? 8} total
                </span>
              </div>
              <div className="text-xs text-cyan-300 font-medium">
                {kpis?.seatsUsed ?? 8} of {kpis?.seatLimit ?? 25} global seats deployed
              </div>
            </div>
            <div className="w-36 h-20 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.jobsSparkline || []} barGap={2}>
                  <Bar dataKey="active" fill="#00E5FF" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="completed" fill="#A855F7" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 2. CENTER HERO CARD (Full Width): Regional Performance World Map */}
        <WorldPerformanceMap compact />

        {/* 3. BOTTOM ANALYTICS ROW (4 Cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Card 1: Supply Chain / Asset Analytics */}
          <div className="velaos-card rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Asset Analytics
                </h3>
                <p className="text-[11px] text-slate-400">Health Score vs. 90d Cost ($K)</p>
              </div>
              <Link href="/assets" className="text-[11px] text-[#00E5FF] hover:underline">
                Details
              </Link>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.regionalAssetStats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="region" tick={{ fill: "#94A3B8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} width={26} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0B101B", border: "1px solid rgba(0,229,255,0.3)", borderRadius: 8, fontSize: 11 }}
                  />
                  <Bar dataKey="health" name="Health %" fill="#00E5FF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="forecastK" name="90d Cost ($K)" fill="#A855F7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 2: Financial Forecasting */}
          <div className="velaos-card rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Financial Forecasting
                </h3>
                <p className="text-[11px] text-slate-400">Revenue vs. Operating Cost ($K)</p>
              </div>
              <Link href="/billing" className="text-[11px] text-[#00E5FF] hover:underline">
                Ledger
              </Link>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.forecastSeries || []}>
                  <defs>
                    <linearGradient id="fcRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00E5FF" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#00E5FF" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="fcCost" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C026D3" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#C026D3" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "#94A3B8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0B101B", border: "1px solid rgba(0,229,255,0.3)", borderRadius: 8, fontSize: 11 }}
                  />
                  <Area type="monotone" dataKey="revenue" name="Revenue ($K)" stroke="#00E5FF" strokeWidth={2} fill="url(#fcRev)" />
                  <Area type="monotone" dataKey="cost" name="Op. Cost ($K)" stroke="#C026D3" strokeWidth={2} fill="url(#fcCost)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 3: Workforce & HR Overview */}
          <div className="velaos-card rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Workforce &amp; HR Overview
                </h3>
                <p className="text-[11px] text-slate-400">Global Headcount vs. Turnover %</p>
              </div>
              <Link href="/workforce" className="text-[11px] text-[#00E5FF] hover:underline">
                Team
              </Link>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.workforceSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="quarter" tick={{ fill: "#94A3B8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 10 }} axisLine={false} tickLine={false} width={24} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0B101B", border: "1px solid rgba(0,229,255,0.3)", borderRadius: 8, fontSize: 11 }}
                  />
                  <Bar dataKey="headcount" name="Headcount" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="turnover" name="Turnover %" fill="#A855F7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 4: Production / Job Pipeline */}
          <div className="velaos-card rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Production / Job Pipeline
                </h3>
                <p className="text-[11px] text-slate-400">Live multi-region stage flow</p>
              </div>
              <Link href="/jobs" className="text-[11px] text-[#00E5FF] hover:underline">
                Board
              </Link>
            </div>

            <div className="space-y-2.5 my-auto">
              {stages.map((s, idx) => (
                <div key={s.key} className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-lg bg-[#2E254B] border flex items-center justify-center text-xs font-bold shrink-0 ${s.color}`}
                  >
                    {s.count}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-200">{s.label}</span>
                      <span className="text-[10px] text-slate-500">Stage {idx + 1}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#43366D] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#A855F7]"
                        style={{ width: `${Math.min(100, Math.max(18, s.count * 28))}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
