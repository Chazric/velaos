"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Sparkles, TrendingUp, ShieldAlert } from "lucide-react";

export default function AnalyticsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setData(d);
      })
      .catch(() => {});
  }, []);

  return (
    <AppShell
      title="VelaOS AI Analytics & Global Forecasting"
      subtitle="Predictive cost curves, multi-region margin intelligence, and AI operational insights"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="velaos-card rounded-xl p-5">
            <h2 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00E5FF]" /> 6-Month Revenue vs. Operating Cost Forecast ($K)
            </h2>
            <p className="text-xs text-slate-400 mb-4">AI-projected global enterprise margin expansion</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.forecastSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#0B101B", border: "1px solid rgba(0,229,255,0.3)", borderRadius: 8 }} />
                  <Area type="monotone" dataKey="revenue" name="Revenue ($K)" stroke="#00E5FF" strokeWidth={2.5} fill="#00E5FF" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="cost" name="Operating Cost ($K)" stroke="#A855F7" strokeWidth={2.5} fill="#A855F7" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="velaos-card rounded-xl p-5">
            <h2 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A855F7]" /> Regional Revenue &amp; Asset Health Comparison
            </h2>
            <p className="text-xs text-slate-400 mb-4">Cross-border performance across 5 operating theaters</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.regionalAssetStats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="region" tick={{ fill: "#94A3B8", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#0B101B", border: "1px solid rgba(0,229,255,0.3)", borderRadius: 8 }} />
                  <Bar dataKey="revenueK" name="Pipeline Revenue ($K)" fill="#00E5FF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="health" name="Avg Health Score" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="velaos-card rounded-xl p-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#00E5FF] shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 space-y-1">
            <div className="font-bold text-white">Executive AI Recommendation</div>
            <p>
              Preventive servicing on flagged APAC &amp; Middle East assets is projected to save <strong>$34,200</strong> in unplanned downtime over the next 90 days. Enabling the AI Voice &amp; Chat Concierge across all 6 languages reduced average customer response latency from 4.2 hours to under 8 seconds.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
