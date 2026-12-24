"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, CreditCard, Building, Smartphone, CheckCircle2, ArrowLeft } from "lucide-react";
import { formatMoney } from "@/lib/plans";

interface HostedInvoice {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  taxLabel?: string;
  taxIdUsed?: string | null;
  reverseCharge?: boolean;
  complianceNotes?: string | null;
  totalCents: number;
  platformFeeCents: number;
  paidAt: string | null;
  customer: { name: string; company: string; email: string; country: string };
  organization: { name: string; platformFeeBps: number; stripeConnectAccountId: string | null };
  lineItems: { id: string; description: string; quantity: number; unitPriceCents: number; totalCents: number }[];
}

export default function HostedPayPage() {
  const params = useParams<{ token: string }>();
  const [invoice, setInvoice] = useState<HostedInvoice | null>(null);
  const [method, setMethod] = useState<"card" | "sepa_debit" | "apple_pay">("card");
  const [paying, setPaying] = useState(false);

  async function load() {
    const res = await fetch(`/api/pay/${params.token}`);
    const d = await res.json();
    if (!d.error) setInvoice(d.invoice);
  }

  useEffect(() => {
    if (params.token) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.token]);

  async function handlePay() {
    setPaying(true);
    await fetch(`/api/pay/${params.token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentMethod: method }),
    });
    await load();
    setPaying(false);
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-[#2E254B] text-white flex items-center justify-center p-6">
        <div className="text-sm text-slate-400">Loading VelaOS Hosted Payment Portal...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#2E254B] text-[#F8FAFC] py-10 px-4 flex flex-col items-center">
      <div className="w-full max-w-xl space-y-5">
        <Link href="/invoices" className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to VelaOS Invoices
        </Link>

        <div className="velaos-card rounded-2xl p-6 space-y-5">
          <div className="flex items-start justify-between border-b border-purple-300/20 pb-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-[#00E5FF] font-bold">
                VelaOS Hosted Payment Link
              </div>
              <h1 className="text-xl font-extrabold text-white mt-1">{invoice.organization.name}</h1>
              <p className="text-xs text-slate-400">
                Invoice {invoice.invoiceNumber} · Billed to {invoice.customer.company}
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-extrabold text-white">
                {formatMoney(invoice.totalCents, invoice.currency)}
              </div>
              <span
                className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  invoice.status === "PAID"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-cyan-500/15 text-[#00E5FF]"
                }`}
              >
                {invoice.status}
              </span>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2 text-xs">
            {invoice.lineItems.map((li) => (
              <div key={li.id} className="flex items-center justify-between py-1.5 border-b border-purple-300/20/60">
                <span className="text-slate-300">
                  {li.description} <span className="text-slate-500">× {li.quantity}</span>
                </span>
                <span className="font-semibold text-white">{formatMoney(li.totalCents, invoice.currency)}</span>
              </div>
            ))}
            <div className="flex justify-between text-slate-400 pt-1">
              <span>{invoice.taxLabel || "Regional Tax"}</span>
              <span>{formatMoney(invoice.taxCents, invoice.currency)}</span>
            </div>
            {invoice.taxIdUsed && (
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Client Tax / VAT ID</span>
                <span className="font-mono text-cyan-300">{invoice.taxIdUsed}</span>
              </div>
            )}
            {invoice.complianceNotes && (
              <div className="text-[11px] text-slate-400 bg-[#2E254B] border border-purple-300/20 rounded-lg p-2.5 mt-1">
                {invoice.complianceNotes}
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold text-white pt-1">
              <span>Total Due</span>
              <span className="text-[#00E5FF]">{formatMoney(invoice.totalCents, invoice.currency)}</span>
            </div>
          </div>

          {invoice.status === "PAID" ? (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold text-white">Payment Settled via Stripe Connect</div>
                <div className="text-emerald-300/90 mt-0.5">
                  Platform fee ({formatMoney(invoice.platformFeeCents, invoice.currency)}) routed automatically; merchant payout recorded in Transaction Ledger.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="text-xs font-semibold text-slate-300">Select Global Payment Method</div>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: "card", label: "Corporate Card", icon: CreditCard },
                  { id: "sepa_debit", label: "ACH / SEPA", icon: Building },
                  { id: "apple_pay", label: "Apple Pay", icon: Smartphone },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMethod(opt.id as "card" | "sepa_debit" | "apple_pay")}
                      className={`p-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
                        active
                          ? "bg-cyan-500/15 border-[#00E5FF] text-white"
                          : "bg-[#2E254B] border-purple-300/20 text-slate-400 hover:border-purple-300/25"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? "text-[#00E5FF]" : "text-slate-400"}`} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                disabled={paying}
                onClick={handlePay}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-sm font-extrabold hover:opacity-95 transition-opacity"
              >
                {paying
                  ? "Processing Stripe Connect Settlement..."
                  : `Pay ${formatMoney(invoice.totalCents, invoice.currency)} Now`}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                Protected by Stripe Connect · Automated {(invoice.organization.platformFeeBps / 100).toFixed(1)}% platform fee split
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
