"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CreditCard,
  Cpu,
  Briefcase,
  FileText,
  Users,
  Sparkles,
  Home,
  Globe,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Building2,
  Plus,
  Languages,
  Mic,
  Rocket,
  PhoneCall,
  ShieldCheck,
  Crown,
  Smartphone,
} from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/lib/plans";

interface SessionData {
  user: { id: string; name: string; email: string; preferredLocale: string };
  organization: { id: string; name: string; planTier: string; platformFeeBps: number; defaultCurrency: string };
  membership: { role: string; title: string };
  availableOrganizations: { id: string; name: string; slug: string; planTier: string; role: string }[];
}

const BUSINESS_OS_NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Finance & Billing", href: "/billing", icon: CreditCard },
  { label: "Equipment & Assets", href: "/assets", icon: Cpu },
  { label: "Operations & Jobs", href: "/jobs", icon: Briefcase },
  { label: "Sales & Invoices", href: "/invoices", icon: FileText },
  { label: "Workforce & HR", href: "/workforce", icon: Users },
  { label: "AI Analytics", href: "/analytics", icon: Sparkles },
];

const WORKSPACE_NAV = [
  { label: "Home", href: "/", icon: Home },
  { label: "14-Day Pilot Audit", href: "/pilot", icon: Rocket },
  { label: "Enterprise Suite", href: "/enterprise", icon: Crown },
  { label: "Phone & WhatsApp AI", href: "/channels", icon: PhoneCall },
  { label: "Tax & W-8BEN", href: "/compliance", icon: ShieldCheck },
  { label: "Mobile Field PWA", href: "/field", icon: Smartphone },
  { label: "Global Map", href: "/map", icon: Globe },
  { label: "AI Voice Concierge", href: "/jobs?tab=concierge", icon: Mic },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function AppShell({
  title = "VelaOS Global Operations Dashboard",
  subtitle,
  children,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [session, setSession] = useState<SessionData | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgTier, setNewOrgTier] = useState("PROFESSIONAL");
  const [uiLang, setUiLang] = useState("en");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setSession(d);
      })
      .catch(() => {});
  }, []);

  async function handleSwitchOrg(orgId: string) {
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "switch_org", orgId }),
    });
    window.location.reload();
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_org", name: newOrgName, planTier: newOrgTier }),
    });
    setCreateOrgOpen(false);
    setNewOrgName("");
    window.location.reload();
  }

  return (
    <div className="min-h-screen bg-[#2E254B] text-[#F8FAFC] flex">
      {/* Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 w-64 bg-[#6573BA] border-r border-cyan-200/25 flex flex-col shadow-[4px_0_24px_rgba(30,24,64,0.22)]">
        {/* Brand Logo */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/15">
          <div className="relative w-9 h-9 rounded-lg bg-gradient-to-br from-[#00E5FF] via-[#06B6D4] to-[#A855F7] p-[1px] glow-cyan">
            <div className="w-full h-full rounded-[7px] bg-[#3B3060] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                <path
                  d="M4 5L12 19L20 5"
                  stroke="url(#velaGrad)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="8" r="2.2" fill="#00E5FF" />
                <defs>
                  <linearGradient id="velaGrad" x1="4" y1="5" x2="20" y2="19" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#00E5FF" />
                    <stop offset="1" stopColor="#A855F7" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-[#99F6FF] bg-clip-text text-transparent">
              VelaOS
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#A5F8FF] font-semibold">
              Global AI OS
            </div>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/90">
              Business OS
            </div>
            <nav className="space-y-1">
              {BUSINESS_OS_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                      active
                        ? "bg-[#4A589E]/90 text-white border border-white/45 shadow-[0_0_16px_rgba(255,255,255,0.16)]"
                        : "text-white hover:text-white hover:bg-[#5361A8]/75 border border-transparent"
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-white shadow-[0_0_10px_#FFFFFF]" />
                    )}
                    <Icon className="w-4 h-4 text-white" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/90">
              Workspace
            </div>
            <nav className="space-y-1">
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href && item.label !== "Home" && item.label !== "Tasks" && item.label !== "Graphs";
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                      active
                        ? "bg-[#4A589E]/90 text-white border border-white/45"
                        : "text-white hover:text-white hover:bg-[#5361A8]/75 border border-transparent"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-white" />
                    <span>{item.label}</span>
                    {item.label === "AI Voice Concierge" && (
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-[#3B4787]/80 text-white border border-white/45">
                        LIVE
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Active Tenant Footer Card */}
        <div className="p-3 border-t border-cyan-500/10">
          <div className="rounded-xl bg-[#332954]/85 border border-cyan-500/15 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white truncate">
                {session?.organization.name || "Apex Global Industrial"}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-[#00E5FF] border border-cyan-400/30">
                {session?.organization.planTier || "PRO"}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Platform Fee</span>
              <span className="text-cyan-300 font-semibold">
                {((session?.organization.platformFeeBps || 90) / 100).toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 px-6 bg-[#2E254B]/85 backdrop-blur-xl border-b border-cyan-500/15 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-white truncate">{title}</h1>
            {subtitle && <p className="text-xs text-white truncate">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-3">
            {/* Pill-shaped Search Bar */}
            <div className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-white absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs, assets, invoices..."
                className="w-full pl-9 pr-4 py-1.5 rounded-full bg-[#3B3060] border border-cyan-500/25 text-xs text-white placeholder-white/90 focus:outline-none focus:border-[#00E5FF]"
              />
            </div>

            {/* Global Language Switcher */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#3B3060] border border-cyan-500/25 text-xs text-white">
              <Languages className="w-3.5 h-3.5 text-[#00E5FF]" />
              <select
                value={uiLang}
                onChange={(e) => setUiLang(e.target.value)}
                aria-label="Interface Language"
                className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#3B3060] text-white">
                    {l.code.toUpperCase()} · {l.nativeName}
                  </option>
                ))}
              </select>
            </div>

            {/* Notification Bell with Badge */}
            <Link
              href="/jobs"
              className="relative p-2 rounded-full bg-[#3B3060] border border-cyan-500/20 text-slate-300 hover:text-[#00E5FF] transition-colors"
              title="Notifications & Multilingual Inbox"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-to-r from-[#00E5FF] to-[#A855F7] text-[10px] font-bold text-[#1D1536] flex items-center justify-center">
                3
              </span>
            </Link>

            {/* User Profile & Multi-Tenant Switcher Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full bg-[#3B3060] border border-cyan-500/20 hover:border-cyan-400/40 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#00E5FF] to-[#A855F7] flex items-center justify-center text-xs font-bold text-[#1D1536]">
                  {(session?.user.name || "EV")
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <div className="hidden lg:block text-left">
                  <div className="text-xs font-semibold text-white leading-tight">
                    {session?.user.name || "Elena Vance"}
                  </div>
                  <div className="text-[10px] text-cyan-400 leading-tight">
                    {session?.membership.role || "OWNER"}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[#3B3060] border border-cyan-500/25 shadow-2xl p-3 z-50">
                  <div className="pb-2 mb-2 border-b border-purple-300/20">
                    <div className="text-xs font-semibold text-white">{session?.user.name}</div>
                    <div className="text-[11px] text-slate-400">{session?.user.email}</div>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5 px-1">
                    Switch Tenant Organization
                  </div>
                  <div className="space-y-1">
                    {(session?.availableOrganizations || []).map((o) => (
                      <button
                        key={o.id}
                        onClick={() => handleSwitchOrg(o.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                          o.id === session?.organization.id
                            ? "bg-cyan-500/15 text-[#00E5FF] border border-cyan-500/30"
                            : "text-slate-300 hover:bg-[#43366D]/70"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Building2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{o.name}</span>
                        </span>
                        <span className="text-[10px] uppercase font-bold opacity-80">{o.planTier}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      setCreateOrgOpen(true);
                    }}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs font-semibold text-[#00E5FF]"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Tenant Organization
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6">{children}</main>
      </div>

      {/* Create New Tenant Organization Modal */}
      {createOrgOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateOrg}
            className="w-full max-w-md velaos-card rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">Create Multi-Tenant Organization</h2>
            <p className="text-xs text-slate-400">
              Provisions an isolated workspace with dedicated `organization_id` tenant scoping and Stripe Billing tier.
            </p>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Organization Name</label>
              <input
                required
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="e.g. Nordic Marine Engineering AB"
                className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Subscription Tier</label>
              <select
                value={newOrgTier}
                onChange={(e) => setNewOrgTier(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-sm text-white focus:outline-none focus:border-[#00E5FF]"
              >
                <option value="STARTER">Starter — $49/mo (1.5% fee)</option>
                <option value="PROFESSIONAL">Professional — $149/mo (0.9% fee)</option>
                <option value="ENTERPRISE">Enterprise — $499/mo (0.4% fee)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOrgOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-[#43366D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] hover:opacity-95"
              >
                Provision Tenant
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
