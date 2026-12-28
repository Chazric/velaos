"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import {
  Palette,
  ShieldCheck,
  RefreshCw,
  PhoneOutgoing,
  Volume2,
  Download,
  CheckCircle2,
  KeyRound,
  Building2,
} from "lucide-react";
import {
  VOICE_PRESETS,
  VoicePresetId,
  getSavedVoicePresetId,
  playVelaVoice,
  saveVoicePresetId,
} from "@/lib/voices";

type TabKey = "whitelabel" | "sso_audit" | "erp" | "outbound";

export default function EnterpriseSuitePage() {
  const [tab, setTab] = useState<TabKey>("whitelabel");
  const [toast, setToast] = useState("");
  const [voiceId, setVoiceId] = useState<VoicePresetId>("executive");

  // White-label state
  const [wl, setWl] = useState({
    brandName: "VelaOS",
    customDomain: "ops.apexglobal.io",
    primaryColor: "#00E5FF",
    secondaryColor: "#A855F7",
    logoUrl: "",
  });

  // SSO & SOC 2 Audit state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [auditData, setAuditData] = useState<any>(null);
  const [ssoForm, setSsoForm] = useState({
    ssoEnabled: true,
    ssoProvider: "OKTA",
    ssoEntityId: "urn:velaos:apex-global",
    ssoEntryPointUrl: "https://apexglobal.okta.com/app/velaos/sso/saml",
    ssoDomain: "apexglobal.io",
  });

  // ERP state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [erpData, setErpData] = useState<any>(null);
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null);

  // Outbound AI state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [outboundData, setOutboundData] = useState<any>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  async function loadAll() {
    const [wRes, aRes, eRes, oRes] = await Promise.all([
      fetch("/api/enterprise/whitelabel"),
      fetch("/api/enterprise/audit"),
      fetch("/api/enterprise/erp"),
      fetch("/api/enterprise/outbound"),
    ]);
    const [w, a, e, o] = await Promise.all([wRes.json(), aRes.json(), eRes.json(), oRes.json()]);
    if (w.whiteLabel) setWl(w.whiteLabel);
    if (!a.error) {
      setAuditData(a);
      if (a.sso) {
        setSsoForm({
          ssoEnabled: a.sso.ssoEnabled,
          ssoProvider: a.sso.ssoProvider,
          ssoEntityId: a.sso.ssoEntityId,
          ssoEntryPointUrl: a.sso.ssoEntryPointUrl,
          ssoDomain: a.sso.ssoDomain,
        });
      }
    }
    if (!e.error) setErpData(e);
    if (!o.error) setOutboundData(o);
  }

  useEffect(() => {
    setVoiceId(getSavedVoicePresetId());
    loadAll();
  }, []);

  async function saveWhiteLabel(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/enterprise/whitelabel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(wl),
    });
    setToast("White-label branding & custom domain saved + logged to SOC 2 audit trail.");
    loadAll();
  }

  async function saveSso(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/enterprise/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_sso", ...ssoForm }),
    });
    setToast("Enterprise SSO (SAML / Okta / Azure AD) settings saved & audited.");
    loadAll();
  }

  async function connectOrSyncErp(provider: string, action: "connect" | "sync") {
    setSyncingProvider(provider);
    await fetch("/api/enterprise/erp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, provider }),
    });
    setToast(
      action === "connect"
        ? `Connected ${provider} accounting ledger.`
        : `Two-way sync completed with ${provider} (invoices, VAT/GST splits & contractor payouts).`
    );
    await loadAll();
    setSyncingProvider(null);
  }

  function handleVoiceChange(next: VoicePresetId) {
    setVoiceId(next);
    saveVoicePresetId(next);
  }

  function speakScript(text: string, lang: string) {
    void playVelaVoice({ text, langCode: lang, voiceId });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function dispatchOutbound(opp: any, channel: "VOICE" | "WHATSAPP") {
    setDispatchingId(opp.id);
    const res = await fetch("/api/enterprise/outbound", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...opp, channel }),
    });
    const d = await res.json();
    setToast(`Proactive AI ${channel} dispatched to ${opp.targetName} (${opp.targetCompany}).`);
    if (channel === "VOICE" && d.campaign?.scriptLocalized) {
      speakScript(d.campaign.scriptLocalized, d.campaign.targetLanguage || "en");
    }
    await loadAll();
    setDispatchingId(null);
  }

  function downloadAuditJson() {
    const blob = new Blob([JSON.stringify(auditData?.logs || [], null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "velaos-soc2-audit-trail.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      title="VelaOS Enterprise Suite"
      subtitle="White-label portals, SAML/Okta/Azure AD SSO + SOC 2 audit trail, 2-way ERP sync, and proactive outbound AI voice agent"
    >
      <div className="space-y-5">
        {toast && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
          </div>
        )}

        {/* Enterprise Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: "whitelabel", label: "White-Label & Domains", icon: Palette },
            { key: "sso_audit", label: "SSO & SOC 2 Audit Trail", icon: ShieldCheck },
            { key: "erp", label: "2-Way ERP Sync (SAP/NetSuite/QB/Xero)", icon: RefreshCw },
            { key: "outbound", label: "Proactive Outbound AI Agent", icon: PhoneOutgoing },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key as TabKey)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] border-transparent"
                    : "bg-[#3B3060] border-cyan-500/20 text-slate-300 hover:border-cyan-400/40"
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: WHITE-LABEL PORTALS */}
        {tab === "whitelabel" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={saveWhiteLabel} className="lg:col-span-7 velaos-card rounded-xl p-6 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#00E5FF]" /> White-Label Branding &amp; Custom Domain
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Portal Brand Name</label>
                  <input
                    value={wl.brandName}
                    onChange={(e) => setWl({ ...wl, brandName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Custom Domain (CNAME → edge.velaos.io)</label>
                  <input
                    value={wl.customDomain}
                    onChange={(e) => setWl({ ...wl, customDomain: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Primary Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={wl.primaryColor}
                      onChange={(e) => setWl({ ...wl, primaryColor: e.target.value })}
                      className="w-10 h-9 rounded bg-transparent border border-purple-300/25"
                    />
                    <input
                      value={wl.primaryColor}
                      onChange={(e) => setWl({ ...wl, primaryColor: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Secondary Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={wl.secondaryColor}
                      onChange={(e) => setWl({ ...wl, secondaryColor: e.target.value })}
                      className="w-10 h-9 rounded bg-transparent border border-purple-300/25"
                    />
                    <input
                      value={wl.secondaryColor}
                      onChange={(e) => setWl({ ...wl, secondaryColor: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-extrabold"
              >
                Save White-Label Portal Config
              </button>
            </form>

            <div className="lg:col-span-5 velaos-card rounded-xl p-6 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Branded Client Portal Preview
              </div>
              <div
                className="rounded-2xl p-5 bg-[#2E254B] border space-y-3"
                style={{ borderColor: `${wl.primaryColor}55` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold" style={{ color: wl.primaryColor }}>
                    {wl.brandName || "VelaOS"}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    https://{wl.customDomain || "ops.yourcompany.com"}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Customers see your corporate brand on hosted Stripe Connect invoices, AI Voice Concierge greetings, and PDF contracts.
                </p>
                <div
                  className="w-full py-2 rounded-lg text-center text-xs font-bold text-[#1D1536]"
                  style={{ background: `linear-gradient(90deg, ${wl.primaryColor}, ${wl.secondaryColor})` }}
                >
                  Branded Pay Link &amp; Client Portal CTA
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SSO & SOC 2 AUDIT TRAIL */}
        {tab === "sso_audit" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={saveSso} className="lg:col-span-6 velaos-card rounded-xl p-5 space-y-3.5">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#00E5FF]" /> Enterprise SSO (SAML 2.0 / Okta / Azure AD)
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={ssoForm.ssoProvider}
                    onChange={(e) => setSsoForm({ ...ssoForm, ssoProvider: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                  >
                    <option value="OKTA">Okta SAML 2.0</option>
                    <option value="AZURE_AD">Microsoft Entra ID (Azure AD)</option>
                    <option value="SAML_GENERIC">Custom SAML 2.0 IdP</option>
                  </select>
                  <input
                    placeholder="Verified Corporate Domain"
                    value={ssoForm.ssoDomain}
                    onChange={(e) => setSsoForm({ ...ssoForm, ssoDomain: e.target.value })}
                    className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                  />
                </div>
                <input
                  placeholder="IdP Entity ID"
                  value={ssoForm.ssoEntityId}
                  onChange={(e) => setSsoForm({ ...ssoForm, ssoEntityId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
                />
                <input
                  placeholder="IdP SSO Entry Point URL"
                  value={ssoForm.ssoEntryPointUrl}
                  onChange={(e) => setSsoForm({ ...ssoForm, ssoEntryPointUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white font-mono"
                />
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={ssoForm.ssoEnabled}
                    onChange={(e) => setSsoForm({ ...ssoForm, ssoEnabled: e.target.checked })}
                  />
                  Enforce SSO login for all users on @{ssoForm.ssoDomain}
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
                >
                  Save SSO Configuration
                </button>
              </form>

              <div className="lg:col-span-6 velaos-card rounded-xl p-5 space-y-3">
                <div className="text-xs font-bold text-white">SAML 2.0 Service Provider Metadata XML</div>
                <pre className="p-3 rounded-xl bg-[#2E254B] border border-purple-300/20 text-[10px] text-cyan-200 font-mono overflow-x-auto">
                  {auditData?.sso?.spMetadataXml || "Loading SAML metadata..."}
                </pre>
              </div>
            </div>

            {/* Hash-Chained SOC 2 Audit Trail */}
            <div className="velaos-card rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-cyan-500/15 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" /> Immutable SOC 2 Audit Trail (SHA-256 Hash Chain)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Chain Integrity:{" "}
                    <span className="text-emerald-400 font-bold">
                      {auditData?.chainValid ? "VERIFIED INTACT" : "CHECK REQUIRED"}
                    </span>
                  </p>
                </div>
                <button
                  onClick={downloadAuditJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#43366D] hover:bg-slate-700 text-xs text-cyan-300 font-semibold"
                >
                  <Download className="w-3.5 h-3.5" /> Export SOC 2 JSON
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#261E40] text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Resource</th>
                      <th className="px-4 py-3">SHA-256 Entry Hash</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-300/15/70">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(auditData?.logs || []).map((log: any) => (
                      <tr key={log.id} className="hover:bg-[#43366D]/30">
                        <td className="px-4 py-2.5 text-slate-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-white">
                          {log.actorEmail} <span className="text-[10px] text-cyan-400">({log.actorRole})</span>
                        </td>
                        <td className="px-4 py-2.5 font-bold text-[#00E5FF]">{log.action}</td>
                        <td className="px-4 py-2.5 text-slate-300">{log.resourceType}</td>
                        <td className="px-4 py-2.5 font-mono text-[10px] text-purple-300">
                          {String(log.entryHash).slice(0, 22)}...
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TWO-WAY ERP & ACCOUNTING SYNC */}
        {tab === "erp" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(erpData?.providers || []).map((p: any) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const conn = (erpData?.connections || []).find((c: any) => c.provider === p.id);
                return (
                  <div key={p.id} className="velaos-card rounded-xl p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <Building2 className="w-5 h-5 text-[#00E5FF]" />
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            conn ? "bg-emerald-500/15 text-emerald-400" : "bg-[#43366D] text-slate-400"
                          }`}
                        >
                          {conn ? "CONNECTED" : "AVAILABLE"}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white mt-2">{p.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">{p.subtitle}</p>
                      {conn && (
                        <div className="text-[10px] text-cyan-300 mt-2 font-mono">
                          Code: {conn.companyCode} · {conn.recordsSynced} synced
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {!conn ? (
                        <button
                          disabled={syncingProvider === p.id}
                          onClick={() => connectOrSyncErp(p.id, "connect")}
                          className="w-full py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-[#00E5FF]"
                        >
                          Connect {p.id}
                        </button>
                      ) : (
                        <button
                          disabled={syncingProvider === p.id}
                          onClick={() => connectOrSyncErp(p.id, "sync")}
                          className="w-full py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-extrabold"
                        >
                          {syncingProvider === p.id ? "Syncing..." : "Run 2-Way GL Sync"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="velaos-card rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Recent Two-Way ERP Sync Ledger</h3>
              {(erpData?.events || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Connect SAP, NetSuite, QuickBooks, or Xero above and click &ldquo;Run 2-Way GL Sync&rdquo; to push settled Stripe Connect invoices, VAT/GST splits, and contractor payouts.
                </p>
              ) : (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(erpData?.events || []).map((ev: any) => (
                    <div key={ev.id} className="p-3 rounded-xl bg-[#2E254B] border border-purple-300/20 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-[#00E5FF]">{ev.erpConnection?.provider}</span>{" "}
                        <span className="text-slate-200">— {ev.summary}</span>
                      </div>
                      <span className="text-[10px] text-emerald-400 font-bold shrink-0">
                        {ev.recordsCount} records · {ev.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PROACTIVE OUTBOUND AI VOICE & RENEWAL AGENT */}
        {tab === "outbound" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 velaos-card rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <PhoneOutgoing className="w-4 h-4 text-[#00E5FF]" /> Live AI Revenue &amp; Alert Triggers
                </h2>
                <select
                  value={voiceId}
                  onChange={(e) => handleVoiceChange(e.target.value as VoicePresetId)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2E254B] border border-cyan-500/35 text-xs text-cyan-200 font-semibold"
                  title="Outbound AI Voice Persona"
                >
                  {VOICE_PRESETS.map((v) => (
                    <option key={v.id} value={v.id}>
                      Voice: {v.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-400">
                VelaOS automatically detects critical assets (&lt;65 health), open invoices, and renewal windows to call or WhatsApp clients in their native language.
              </p>
              <div className="space-y-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(outboundData?.opportunities || []).map((opp: any) => (
                  <div
                    key={opp.id}
                    className="p-4 rounded-xl bg-[#2E254B]/90 border border-purple-300/20 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[#A855F7]">
                        {opp.triggerType.replace(/_/g, " ")} · {opp.targetLanguage.toUpperCase()}
                      </div>
                      <div className="text-xs font-bold text-white mt-0.5">{opp.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {opp.targetName} ({opp.targetCompany}) · <span className="text-emerald-400">{opp.estimatedImpact}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={dispatchingId === opp.id}
                        onClick={() => dispatchOutbound(opp, "VOICE")}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
                      >
                        AI Voice Call
                      </button>
                      <button
                        disabled={dispatchingId === opp.id}
                        onClick={() => dispatchOutbound(opp, "WHATSAPP")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold"
                      >
                        WhatsApp
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 velaos-card rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-white">Dispatched Outbound Campaigns</h2>
              {(outboundData?.campaigns || []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  Trigger an AI Voice Call or WhatsApp outreach on the left to hear VelaOS speak to the client in their native language.
                </p>
              ) : (
                <div className="space-y-3">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(outboundData?.campaigns || []).map((c: any) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-[#2E254B] border border-purple-500/25 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-white">
                          {c.targetName} · {c.channel} ({c.targetLanguage.toUpperCase()})
                        </span>
                        <button
                          onClick={() => speakScript(c.scriptLocalized, c.targetLanguage)}
                          className="text-[#00E5FF] hover:text-white"
                          title="Play spoken script"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-cyan-200">{c.scriptLocalized}</p>
                      <p className="text-[10px] text-slate-400">EN: {c.scriptEnglish}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
