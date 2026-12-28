"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Shield, Key, Globe, Building2, Volume2 } from "lucide-react";
import {
  VOICE_PRESETS,
  VoicePresetId,
  getSavedVoicePresetId,
  getVoicePreset,
  playVelaVoice,
  saveVoicePresetId,
} from "@/lib/voices";

export default function SettingsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [session, setSession] = useState<any>(null);
  const [voiceId, setVoiceId] = useState<VoicePresetId>("executive");
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    setVoiceId(getSavedVoicePresetId());
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setSession(d);
      })
      .catch(() => {});
  }, []);

  function selectVoice(id: VoicePresetId) {
    setVoiceId(id);
    saveVoicePresetId(id);
  }

  function previewVoice(id: VoicePresetId) {
    const preset = getVoicePreset(id);
    setPlayingId(id);
    void playVelaVoice({
      text: preset.sampleLine,
      langCode: "en",
      voiceId: id,
      onEnd: () => setPlayingId(null),
    });
  }

  return (
    <AppShell
      title="Organization & Multi-Tenant Settings"
      subtitle="Tenant isolation (`organization_id`), RBAC policies, AI Voice Personas, Stripe Connect & OpenAI integration status"
    >
      <div className="space-y-5">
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

        {/* AI Voice Persona Selector */}
        <div className="velaos-card rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#00E5FF]" /> Default AI Voice Persona
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose the default voice used across AI Concierge, Twilio Voice calls, and Enterprise Outbound scripts. Works in English or any selected language.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {VOICE_PRESETS.map((v) => {
              const active = voiceId === v.id;
              return (
                <div
                  key={v.id}
                  onClick={() => selectVoice(v.id)}
                  className={`cursor-pointer rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                    active
                      ? "bg-cyan-500/15 border-[#00E5FF] ring-1 ring-[#00E5FF]/40"
                      : "bg-[#2E254B]/80 border-purple-300/20 hover:border-cyan-400/40"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{v.label}</span>
                      {active && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-[#00E5FF]">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{v.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectVoice(v.id);
                      previewVoice(v.id);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B3060] hover:bg-[#493B77] border border-cyan-500/30 text-[11px] font-semibold text-cyan-200"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {playingId === v.id ? "Playing..." : "Preview Voice"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
