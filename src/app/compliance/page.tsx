"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { ShieldCheck, Globe, FileCheck2, Printer, ToggleRight, ToggleLeft } from "lucide-react";
import { formatMoney } from "@/lib/plans";

interface ComplianceData {
  organization: { name: string; stripeTaxEnabled: boolean; taxRegistrationId: string | null };
  taxProfiles: {
    country: string;
    regime: string;
    standardRateBps: number;
    taxIdPrefix: string;
    supportsReverseCharge: boolean;
    contractorTaxForm: string;
    invoiceComplianceNote: string;
  }[];
  contractors: {
    id: string;
    title: string;
    country: string;
    workerType: string;
    taxFormStatus: string;
    onboardingStatus: string;
    user: { name: string; email: string };
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    currency: string;
    subtotalCents: number;
    taxCents: number;
    taxLabel: string;
    taxIdUsed: string | null;
    reverseCharge: boolean;
    customer: { company: string; country: string };
  }[];
}

export default function ComplianceTaxPage() {
  const [data, setData] = useState<ComplianceData | null>(null);
  const [w8Modal, setW8Modal] = useState<{ name: string; markdown: string } | null>(null);

  async function load() {
    const res = await fetch("/api/compliance");
    const d = await res.json();
    if (!d.error) setData(d);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleStripeTax() {
    await fetch("/api/compliance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_stripe_tax" }),
    });
    load();
  }

  async function openW8Ben(membershipId: string) {
    const res = await fetch("/api/compliance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate_w8ben", membershipId }),
    });
    const d = await res.json();
    if (d.markdown) setW8Modal({ name: d.contractor, markdown: d.markdown });
  }

  const taxEnabled = data?.organization.stripeTaxEnabled ?? true;

  return (
    <AppShell
      title="Regional Compliance, Stripe Tax & W-8BEN / VAT Automation"
      subtitle="Automated EU VAT Reverse Charge, UAE TRN, Singapore GST, Mexico IVA, and IRS W-8BEN / W-8BEN-E contractor certificates"
    >
      <div className="space-y-6">
        {/* Stripe Tax Automation Control Banner */}
        <div className="velaos-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-[#00E5FF]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Stripe Tax Automatic Calculation &amp; Tax ID Collection</h2>
              <p className="text-xs text-slate-400">
                Org Registration: <span className="font-mono text-cyan-300">{data?.organization.taxRegistrationId || "US-EIN-84-2910482"}</span> · Wired to `automatic_tax: &#123; enabled: true &#125;` on Stripe Checkout.
              </p>
            </div>
          </div>

          <button
            onClick={toggleStripeTax}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
              taxEnabled
                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
                : "bg-[#43366D] border-purple-300/25 text-slate-400"
            }`}
          >
            {taxEnabled ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
            Stripe Tax: {taxEnabled ? "ENABLED" : "DISABLED"}
          </button>
        </div>

        {/* Supported Global Tax Regimes */}
        <div className="velaos-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-cyan-500/15">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#00E5FF]" /> Active Worldwide VAT / GST / Sales Tax Rules
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#261E40] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Jurisdiction</th>
                  <th className="px-4 py-3">Tax Regime</th>
                  <th className="px-4 py-3">Standard Rate</th>
                  <th className="px-4 py-3">B2B Reverse Charge</th>
                  <th className="px-4 py-3">Contractor Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-300/15/70">
                {(data?.taxProfiles || []).map((t) => (
                  <tr key={t.country} className="hover:bg-[#43366D]/30">
                    <td className="px-4 py-3 font-semibold text-white">{t.country}</td>
                    <td className="px-4 py-3 text-cyan-300">{t.regime}</td>
                    <td className="px-4 py-3 font-bold text-white">{(t.standardRateBps / 100).toFixed(2)}%</td>
                    <td className="px-4 py-3">
                      {t.supportsReverseCharge ? (
                        <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 text-[10px] font-bold">
                          0% with EU/UK VAT ID
                        </span>
                      ) : (
                        <span className="text-slate-500">Standard Invoice Tax</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{t.contractorTaxForm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Two-Column: W-8BEN Contractor Automation & VAT-Formatted Invoices */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* W-8BEN / W-8BEN-E Certificates */}
          <div className="velaos-card rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#A855F7]" /> Automated W-8BEN / W-8BEN-E Contractor Forms
            </h2>
            <p className="text-xs text-slate-400">
              One-click IRS tax-treaty compliance certificates for international contractors.
            </p>
            <div className="space-y-2.5">
              {(data?.contractors || []).map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-[#2E254B]/80 border border-purple-300/20 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{c.user.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {c.country} · {c.taxFormStatus}
                    </div>
                  </div>
                  <button
                    onClick={() => openW8Ben(c.id)}
                    className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 text-xs font-semibold"
                  >
                    Generate W-8BEN PDF
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* VAT / GST Formatted Invoices */}
          <div className="velaos-card rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">VAT / GST / Reverse-Charge Invoice Audit</h2>
            <p className="text-xs text-slate-400">
              Every invoice embeds client Tax IDs and jurisdiction-specific tax formatting for enterprise AP.
            </p>
            <div className="space-y-2.5">
              {(data?.invoices || []).map((inv) => (
                <div
                  key={inv.id}
                  className="p-3.5 rounded-xl bg-[#2E254B]/80 border border-purple-300/20 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {inv.invoiceNumber} · {inv.customer.company}
                    </span>
                    <span className="font-bold text-[#00E5FF]">
                      Tax: {formatMoney(inv.taxCents, inv.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{inv.taxLabel}</span>
                    <span className="font-mono text-slate-300">
                      Tax ID: {inv.taxIdUsed || "N/A"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* W-8BEN Certificate Modal */}
      {w8Modal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl velaos-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">W-8BEN Certificate — {w8Modal.name}</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/20 text-[#00E5FF] text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
                <button onClick={() => setW8Modal(null)} className="text-xs text-slate-400 hover:text-white px-2">
                  Close
                </button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#2E254B] border border-purple-300/20 rounded-xl p-4 leading-relaxed">
              {w8Modal.markdown}
            </pre>
          </div>
        </div>
      )}
    </AppShell>
  );
}
