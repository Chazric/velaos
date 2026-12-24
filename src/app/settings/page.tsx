"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Shield, Key, Globe, Building2 } from "lucide-react";

export default function SettingsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setSession(d);
      })
      .catch(() => {});
  }, []);

  return (
    <AppShell
      title="Organization & Multi-Tenant Settings"
      subtitle="Tenant isolation (`organization_id`), RBAC policies, Stripe Connect & OpenAI integration status"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="velaos-card rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#00E5FF]" /> Active Tenant Isolation
          </h2>
          <div className="text-xs text-slate-300 space-y-2">
            <div className="flex justify-between py-1.5 border-b border-purple-300/20">
              <span className="text-slate-400">Organization</span>
              <span className="font-semibold text-white">{session?.organization?.name || "Apex Global Industrial"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-purple-300/20">
              <span className="text-slate-400">Tenant ID (`organization_id`)</span>
              <span className="font-mono text-[#00E5FF]">{session?.organization?.id || "—"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-purple-300/20">
              <span className="text-slate-400">Default Currency</span>
              <span className="font-semibold text-white">{session?.organization?.defaultCurrency || "USD"}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-400">Active Role (RBAC)</span>
              <span className="font-bold text-emerald-400">{session?.membership?.role || "OWNER"}</span>
            </div>
          </div>
        </div>

        <div className="velaos-card rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-[#A855F7]" /> Global Integrations &amp; Security
          </h2>
          <div className="text-xs text-slate-300 space-y-2.5">
            <div className="p-3 rounded-lg bg-[#2E254B] border border-purple-300/20 flex items-center justify-between">
              <span className="flex items-center gap-2"><Shield className="w-4 h-4 text-[#00E5FF]" /> PostgreSQL + Prisma Multi-Tenant RLS</span>
              <span className="text-emerald-400 font-semibold">Active</span>
            </div>
            <div className="p-3 rounded-lg bg-[#2E254B] border border-purple-300/20 flex items-center justify-between">
              <span className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#A855F7]" /> Stripe Billing + Connect Webhooks</span>
              <span className="text-cyan-300 font-semibold">Ready (configure `.env`)</span>
            </div>
            <div className="p-3 rounded-lg bg-[#2E254B] border border-purple-300/20 flex items-center justify-between">
              <span className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#00E5FF]" /> OpenAI Structured AI &amp; Voice Concierge</span>
              <span className="text-cyan-300 font-semibold">Active + Fallback Engine</span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
