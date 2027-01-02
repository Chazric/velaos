"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Check, CreditCard, ShieldCheck, ArrowUpRight, Zap, RotateCcw } from "lucide-react";
import { formatMoney } from "@/lib/plans";
import {
  AppleProductInfo,
  fetchAppleProducts,
  getAppleProductId,
  isNativeIosApp,
  purchaseApplePlan,
  restoreAppleSubscriptions,
} from "@/lib/appleIap";
import {
  GoogleProductInfo,
  fetchGoogleProducts,
  getGoogleProductId,
  isNativeAndroidApp,
  openGoogleManageSubscriptions,
  purchaseGooglePlan,
  restoreGoogleSubscriptions,
} from "@/lib/googlePlayIap";

interface PlanDef {
  tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE";
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd: number;
  seatLimit: number;
  platformFeeBps: number;
  feeLabel: string;
  badge?: string;
  features: string[];
}

interface BillingData {
  organization: {
    name: string;
    planTier: string;
    seatLimit: number;
    platformFeeBps: number;
    stripeConnectAccountId: string | null;
    stripeConnectOnboarded: boolean;
  };
  plans: PlanDef[];
  seatsUsed: number;
  monthlyVolumeCents: number;
  totalPlatformFeesCents: number;
  totalNetMerchantCents: number;
  ledgers: {
    id: string;
    grossAmountCents: number;
    stripeFeeCents: number;
    applicationFeeCents: number;
    netMerchantCents: number;
    currency: string;
    paymentMethod: string;
    createdAt: string;
    invoice: { invoiceNumber: string; customer: { company: string } };
  }[];
}

export default function BillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const [statusMsg, setStatusMsg] = useState("");
  const [loadingTier, setLoadingTier] = useState<string | null>(null);
  const [isIosApp, setIsIosApp] = useState(false);
  const [isAndroidApp, setIsAndroidApp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [appleProducts, setAppleProducts] = useState<Record<string, AppleProductInfo>>({});
  const [googleProducts, setGoogleProducts] = useState<Record<string, GoogleProductInfo>>({});
  const isNativeStoreApp = isIosApp || isAndroidApp;

  async function load() {
    const res = await fetch("/api/billing");
    const d = await res.json();
    if (!d.error) setData(d);
  }

  useEffect(() => {
    load();
    const nativeIos = isNativeIosApp();
    const nativeAndroid = isNativeAndroidApp();
    setIsIosApp(nativeIos);
    setIsAndroidApp(nativeAndroid);
    if (nativeIos) {
      fetchAppleProducts().then(setAppleProducts);
    } else if (nativeAndroid) {
      fetchGoogleProducts().then(setGoogleProducts);
    }
  }, []);

  async function selectPlan(tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE") {
    setLoadingTier(tier);
    setStatusMsg("");
    try {
      if (isIosApp) {
        const result = await purchaseApplePlan(tier, cycle);
        setStatusMsg(result.message);
        if (result.ok) await load();
        return;
      }
      if (isAndroidApp) {
        const result = await purchaseGooglePlan(tier, cycle);
        setStatusMsg(result.message);
        if (result.ok) await load();
        return;
      }
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: tier, billingCycle: cycle }),
      });
      const d = await res.json();
      if (d.checkoutUrl) {
        window.location.href = d.checkoutUrl;
        return;
      }
      setStatusMsg(d.message || `Updated subscription to ${tier}.`);
      await load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Subscription update failed.");
    } finally {
      setLoadingTier(null);
    }
  }

  async function handleRestore() {
    setRestoring(true);
    setStatusMsg("");
    try {
      const result = isAndroidApp
        ? await restoreGoogleSubscriptions()
        : await restoreAppleSubscriptions();
      setStatusMsg(result.message);
      if (result.restored > 0) await load();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not restore purchases.");
    } finally {
      setRestoring(false);
    }
  }

  async function onboardConnect() {
    await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "onboard_connect" }),
    });
    setStatusMsg("Stripe Connect Express merchant account verified & ready for automated fee splits.");
    load();
  }

  const org = data?.organization;

  return (
    <AppShell
      title="Finance, SaaS Subscriptions & Stripe Connect Billing"
      subtitle="Tiered global subscription plans, seat allocation, and automated application_fee_amount transaction ledger"
    >
      <div className="space-y-6">
        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-xs text-cyan-200 flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#00E5FF]" /> {statusMsg}
          </div>
        )}

        {/* Current Plan & Volume KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Current SaaS Plan</div>
            <div className="text-2xl font-extrabold text-[#00E5FF] mt-1">
              {org?.planTier || "PROFESSIONAL"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Platform Fee: {((org?.platformFeeBps || 90) / 100).toFixed(1)}%
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Seat Allocation</div>
            <div className="text-2xl font-extrabold text-white mt-1">
              {data?.seatsUsed ?? 8}{" "}
              <span className="text-sm font-normal text-slate-400">/ {org?.seatLimit ?? 25}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#43366D] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00E5FF] to-[#A855F7]"
                style={{ width: `${Math.min(100, ((data?.seatsUsed || 1) / (org?.seatLimit || 25)) * 100)}%` }}
              />
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Processed Payment Volume</div>
            <div className="text-2xl font-extrabold text-white mt-1">
              {formatMoney(data?.monthlyVolumeCents || 0, "USD")}
            </div>
            <div className="text-[11px] text-emerald-400 mt-0.5 flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" /> Stripe Connect Active
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Platform Fees Captured</div>
            <div className="text-2xl font-extrabold text-[#A855F7] mt-1">
              {formatMoney(data?.totalPlatformFeesCents || 0, "USD")}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Auto-routed via `application_fee_amount`
            </div>
          </div>
        </div>

        {/* Stripe Connect Merchant Status (hidden on native iOS/Android for store billing compliance) */}
        {!isNativeStoreApp && (
        <div className="velaos-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-[#00E5FF]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Stripe Connect Express Merchant Payouts</h2>
              <p className="text-xs text-slate-400">
                {org?.stripeConnectOnboarded
                  ? `Connected Account: ${org.stripeConnectAccountId} — Card, ACH/SEPA & Apple Pay enabled`
                  : "Complete Stripe Connect onboarding to accept multi-currency client invoices."}
              </p>
            </div>
          </div>
          {org?.stripeConnectOnboarded ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" /> Payouts Active
            </span>
          ) : (
            <button
              onClick={onboardConnect}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
            >
              Onboard Stripe Connect
            </button>
          )}
        </div>
        )}

        {/* SaaS Pricing Tiers with Monthly / Annual Toggle */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Corporate Subscription Pricing</h2>
              <p className="text-xs text-slate-400">
                Higher tiers unlock AI Voice &amp; Chat Concierge, Predictive Maintenance, and lower transaction fees.
              </p>
            </div>
            <div className="inline-flex rounded-full bg-[#3B3060] border border-cyan-500/25 p-1">
              <button
                onClick={() => setCycle("monthly")}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  cycle === "monthly" ? "bg-[#00E5FF] text-[#1D1536]" : "text-slate-400 hover:text-white"
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setCycle("annual")}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  cycle === "annual" ? "bg-[#00E5FF] text-[#1D1536]" : "text-slate-400 hover:text-white"
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {(data?.plans || []).map((plan) => {
              const isCurrent = org?.planTier === plan.tier;
              const price = cycle === "annual" ? plan.annualMonthlyPriceUsd : plan.monthlyPriceUsd;
              const appleProd = isIosApp ? appleProducts[getAppleProductId(plan.tier, cycle)] : undefined;
              const googleProd = isAndroidApp ? googleProducts[getGoogleProductId(plan.tier, cycle)] : undefined;
              const storeProd = appleProd || googleProd;
              return (
                <div
                  key={plan.tier}
                  className={`velaos-card rounded-2xl p-6 flex flex-col justify-between ${
                    isCurrent ? "ring-2 ring-[#00E5FF]/70" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                      {plan.badge && (
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-[10px] font-bold text-purple-200 uppercase">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{plan.tagline}</p>

                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="text-4xl font-extrabold text-white">
                        {storeProd?.displayPrice || `$${price}${plan.tier === "ENTERPRISE" && !isNativeStoreApp ? "+" : ""}`}
                      </span>
                      <span className="text-xs text-slate-400">
                        {storeProd ? (cycle === "annual" ? "/ year" : "/ month") : "/ month"}
                      </span>
                    </div>
                    {!isNativeStoreApp && (
                      <div className="mt-1 text-xs font-semibold text-[#00E5FF]">
                        {plan.feeLabel} Stripe Connect platform transaction fee
                      </div>
                    )}

                    <ul className="mt-5 space-y-2.5">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-xs text-slate-300">
                          <Check className="w-4 h-4 text-[#00E5FF] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    disabled={isCurrent || loadingTier === plan.tier}
                    onClick={() => selectPlan(plan.tier)}
                    className={`mt-6 w-full py-2.5 rounded-xl text-xs font-bold transition-all ${
                      isCurrent
                        ? "bg-[#43366D] text-slate-400 cursor-default"
                        : "bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] hover:opacity-95"
                    }`}
                  >
                    {isCurrent
                      ? "Current Active Plan"
                      : loadingTier === plan.tier
                        ? isIosApp
                          ? "Processing with App Store..."
                          : isAndroidApp
                            ? "Processing with Google Play..."
                            : "Updating..."
                        : isIosApp
                          ? `Subscribe via Apple (${cycle === "annual" ? "Annual" : "Monthly"})`
                          : isAndroidApp
                            ? `Subscribe via Google Play (${cycle === "annual" ? "Annual" : "Monthly"})`
                            : `Switch to ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>

          {isIosApp && (
            <div className="mt-5 velaos-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[11px] text-slate-300 space-y-1">
                <p>
                  Auto-renewable subscriptions are billed to your Apple ID account at confirmation of purchase and renew automatically unless canceled at least 24 hours before the end of the current period in iOS Settings.
                </p>
                <div className="flex flex-wrap gap-3 text-[#00E5FF] font-semibold">
                  <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
                  <Link href="/support" className="hover:underline">Support</Link>
                  <a
                    href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    Terms of Use (Apple EULA)
                  </a>
                </div>
              </div>
              <button
                type="button"
                disabled={restoring}
                onClick={handleRestore}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B3060] border border-cyan-500/30 text-cyan-200 text-xs font-semibold hover:bg-[#493B77] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {restoring ? "Restoring..." : "Restore Purchases"}
              </button>
            </div>
          )}

          {isAndroidApp && (
            <div className="mt-5 velaos-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-[11px] text-slate-300 space-y-1">
                <p>
                  Auto-renewable subscriptions are billed to your Google Play account at confirmation of purchase and renew automatically unless canceled in Google Play Subscriptions before the end of the current period.
                </p>
                <div className="flex flex-wrap gap-3 text-[#00E5FF] font-semibold">
                  <button
                    type="button"
                    onClick={() => openGoogleManageSubscriptions()}
                    className="hover:underline"
                  >
                    Manage Subscription
                  </button>
                  <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
                  <Link href="/support" className="hover:underline">Support</Link>
                </div>
              </div>
              <button
                type="button"
                disabled={restoring}
                onClick={handleRestore}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B3060] border border-cyan-500/30 text-cyan-200 text-xs font-semibold hover:bg-[#493B77] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {restoring ? "Restoring..." : "Restore Purchases"}
              </button>
            </div>
          )}
        </div>

        {/* Transaction Ledger (Stripe Connect Fee Splits) */}
        <div className="velaos-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-cyan-500/15">
            <h2 className="text-sm font-bold text-white">Transaction Ledger (Automated Fee Split)</h2>
            <p className="text-xs text-slate-400">
              Every settled invoice records gross payment, Stripe processing fee, VelaOS `application_fee`, and net merchant payout.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#261E40] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Gross Payment</th>
                  <th className="px-4 py-3">Stripe Fee</th>
                  <th className="px-4 py-3">Platform Fee</th>
                  <th className="px-4 py-3 text-right">Net Merchant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-300/15/70">
                {(data?.ledgers || []).map((l) => (
                  <tr key={l.id} className="hover:bg-[#43366D]/30">
                    <td className="px-4 py-3 font-semibold text-white">{l.invoice.invoiceNumber}</td>
                    <td className="px-4 py-3 text-slate-300">{l.invoice.customer.company}</td>
                    <td className="px-4 py-3 uppercase text-[10px] text-cyan-300">{l.paymentMethod}</td>
                    <td className="px-4 py-3 font-semibold text-white">{formatMoney(l.grossAmountCents, l.currency)}</td>
                    <td className="px-4 py-3 text-slate-400">{formatMoney(l.stripeFeeCents, l.currency)}</td>
                    <td className="px-4 py-3 font-semibold text-[#A855F7]">{formatMoney(l.applicationFeeCents, l.currency)}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-400">{formatMoney(l.netMerchantCents, l.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
