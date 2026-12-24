"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import {
  Rocket,
  CheckCircle2,
  Circle,
  ArrowRight,
  Clock,
  TrendingUp,
  Sparkles,
  ShieldCheck,
} from "lucide-react";

interface PilotStep {
  id: string;
  phase: string;
  title: string;
  description: string;
  href: string;
  completed: boolean;
}

interface PilotData {
  organization: { name: string; planTier: string };
  pilotStatus: string;
  daysRemaining: number;
  auditProgressPct: number;
  checklist: PilotStep[];
  roi: {
    assetsAudited: number;
    flaggedAssetsCount: number;
    contractorsAudited: number;
    multilingualThreads: number;
    projectedDowntimeSavingsUsd: number;
    annualVolumeUsd: number;
    proFeeSavingsUsd: number;
    entFeeSavingsUsd: number;
  };
}

export default function EnterprisePilotPage() {
  const [data, setData] = useState<PilotData | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState("");

  async function load() {
    const res = await fetch("/api/pilot");
    const d = await res.json();
    if (!d.error) setData(d);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleStep(stepId: string) {
    await fetch("/api/pilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_step", stepId }),
    });
    load();
  }

  async function convertToAnnual(planTier: "PROFESSIONAL" | "ENTERPRISE") {
    setConverting(planTier);
    setBannerMsg("");
    const res = await fetch("/api/pilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "convert_annual", planTier }),
    });
    const d = await res.json();
    if (d.checkoutUrl) {
      window.location.href = d.checkoutUrl;
      return;
    }
    setBannerMsg(
      d.message ||
        `Converted pilot to Annual ${planTier === "ENTERPRISE" ? "Enterprise ($399+/mo)" : "Professional ($119/mo)"} contract!`
    );
    await load();
    setConverting(null);
  }

  const roi = data?.roi;

  return (
    <AppShell
      title="14-Day Enterprise Pilot Funnel — Global Ops Audit"
      subtitle="Guided executive audit using live command-center telemetry with one-click conversion to Annual Pro ($119/mo) or Enterprise ($399+/mo)"
    >
      <div className="space-y-6">
        {bannerMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> {bannerMsg}
          </div>
        )}

        {/* Hero Pilot Status Bar */}
        <div className="velaos-card rounded-2xl p-6 bg-gradient-to-r from-cyan-500/10 via-[#131A29] to-purple-500/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-bold text-[#00E5FF]">
                <Rocket className="w-3.5 h-3.5" />
                {data?.pilotStatus === "CONVERTED"
                  ? "ANNUAL ENTERPRISE CONTRACT ACTIVE"
                  : `14-DAY GLOBAL OPS AUDIT · ${data?.daysRemaining ?? 10} DAYS REMAINING`}
              </div>
              <h2 className="text-xl font-extrabold text-white mt-2">
                {data?.organization.name || "Apex Global Industrial"} — Executive Pilot Scorecard
              </h2>
              <p className="text-xs text-slate-400">
                Complete the 4 guided audit milestones below to quantify 90-day operational savings and unlock 20% annual contract pricing.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs text-slate-400">Audit Completion</div>
                <div className="text-3xl font-extrabold text-[#00E5FF]">{data?.auditProgressPct ?? 50}%</div>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-[#2E254B] border border-cyan-500/30 flex flex-col items-center justify-center">
                <Clock className="w-5 h-5 text-[#A855F7]" />
                <span className="text-[11px] font-bold text-white mt-0.5">{data?.daysRemaining ?? 10}d</span>
              </div>
            </div>
          </div>

          <div className="mt-4 h-2 rounded-full bg-[#43366D] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00E5FF] via-[#3B82F6] to-[#A855F7] transition-all"
              style={{ width: `${data?.auditProgressPct ?? 50}%` }}
            />
          </div>
        </div>

        {/* Live ROI Telemetry Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">90-Day Downtime Savings</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">
              ${(roi?.projectedDowntimeSavingsUsd ?? 34200).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              From {roi?.flaggedAssetsCount ?? 3} AI-flagged assets
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Audited Fleet &amp; Workforce</div>
            <div className="text-2xl font-extrabold text-white mt-1">
              {roi?.assetsAudited ?? 12} Assets · {roi?.contractorsAudited ?? 8} Staff
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Multi-region telemetry live</div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Annualized Payment Volume</div>
            <div className="text-2xl font-extrabold text-[#00E5FF] mt-1">
              ${(roi?.annualVolumeUsd ?? 240000).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Stripe Connect multi-currency</div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Annual Fee Split Savings</div>
            <div className="text-2xl font-extrabold text-[#A855F7] mt-1">
              Up to ${(roi?.entFeeSavingsUsd ?? 2640).toLocaleString()}/yr
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">0.4% Enterprise vs. 1.5% Starter</div>
          </div>
        </div>

        {/* 4-Phase Guided Audit Checklist + Annual Conversion Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Guided Checklist */}
          <div className="lg:col-span-7 velaos-card rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#00E5FF]" /> 14-Day Guided Global Ops Audit Checklist
            </h3>
            <div className="space-y-3">
              {(data?.checklist || []).map((step) => (
                <div
                  key={step.id}
                  className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                    step.completed
                      ? "bg-emerald-500/5 border-emerald-500/30"
                      : "bg-[#2E254B]/80 border-purple-300/20 hover:border-cyan-500/35"
                  }`}
                >
                  <button
                    onClick={() => toggleStep(step.id)}
                    className="flex items-start gap-3 text-left flex-1"
                  >
                    {step.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#00E5FF]">
                        {step.phase}
                      </div>
                      <div className={`text-xs font-bold mt-0.5 ${step.completed ? "text-emerald-200 line-through" : "text-white"}`}>
                        {step.title}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{step.description}</p>
                    </div>
                  </button>
                  <Link
                    href={step.href}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#43366D] hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-300 shrink-0"
                  >
                    Inspect <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Direct Annual Contract Conversion Funnel */}
          <div className="lg:col-span-5 space-y-4">
            <div className="velaos-card rounded-2xl p-5 border-cyan-400/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                  Convert to Annual Professional
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                  SAVE 20%
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold text-white">$119</span>
                <span className="text-xs text-slate-400">/mo billed annually ($1,428/yr)</span>
              </div>
              <p className="text-xs text-slate-400">
                Up to 25 global seats, AI Voice &amp; WhatsApp Concierge, Predictive Maintenance, Stripe Tax + VAT automation, and 0.9% platform fee.
              </p>
              <button
                disabled={converting === "PROFESSIONAL"}
                onClick={() => convertToAnnual("PROFESSIONAL")}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-extrabold hover:opacity-95"
              >
                {converting === "PROFESSIONAL" ? "Converting..." : "Convert Pilot → Annual Professional ($119/mo)"}
              </button>
            </div>

            <div className="velaos-card rounded-2xl p-5 border-purple-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A855F7]">
                  Convert to Annual Enterprise
                </span>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 text-[10px] font-bold">
                  GLOBAL SCALE
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold text-white">$399+</span>
                <span className="text-xs text-slate-400">/mo billed annually (custom to $2,000+/mo)</span>
              </div>
              <p className="text-xs text-slate-400">
                Unlimited seats &amp; subsidiary tenants, dedicated Twilio Voice/WhatsApp local numbers, custom ERP APIs, SSO, and lowest 0.4% platform fee.
              </p>
              <div className="text-[11px] text-emerald-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Est. Annual Net ROI: +${((roi?.projectedDowntimeSavingsUsd ?? 34200) * 2).toLocaleString()}/yr
              </div>
              <button
                disabled={converting === "ENTERPRISE"}
                onClick={() => convertToAnnual("ENTERPRISE")}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#3B82F6] text-white text-xs font-extrabold hover:opacity-95"
              >
                {converting === "ENTERPRISE" ? "Converting..." : "Convert Pilot → Annual Enterprise ($399+/mo)"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
