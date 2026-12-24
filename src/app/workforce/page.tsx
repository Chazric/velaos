"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { UserPlus, CheckCircle2, Clock, AlertTriangle, ShieldCheck, XCircle } from "lucide-react";

interface Member {
  id: string;
  role: string;
  title: string;
  workerType: string;
  payType: string;
  payRate: number;
  currency: string;
  region: string;
  country: string;
  onboardingStatus: string;
  taxFormStatus: string;
  idExpiresAt: string | null;
  insuranceExpiresAt: string | null;
  user: { name: string; email: string };
  assignedJobs: { id: string; jobCode: string }[];
}

interface TimeLog {
  id: string;
  workDate: string;
  hours: number;
  notes: string | null;
  status: string;
  membership: { user: { name: string }; payRate: number; currency: string };
  job: { jobCode: string; title: string } | null;
}

export default function WorkforcePage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [seats, setSeats] = useState({ used: 0, limit: 25 });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    title: "Field Systems Engineer",
    role: "CONTRACTOR",
    workerType: "INTL_CONTRACTOR",
    payType: "HOURLY",
    payRate: "110",
    currency: "USD",
    region: "Europe",
    country: "Germany",
  });
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/workforce");
    const d = await res.json();
    if (!d.error) {
      setMembers(d.memberships || []);
      setTimeLogs(d.timeLogs || []);
      setSeats({ used: d.seatsUsed, limit: d.seatLimit });
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/workforce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Could not add member");
      return;
    }
    setShowAdd(false);
    setForm({ ...form, name: "", email: "" });
    load();
  }

  async function handleReviewTimeLog(timeLogId: string, status: "APPROVED" | "REJECTED") {
    await fetch("/api/workforce", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "review_timelog", timeLogId, status }),
    });
    load();
  }

  async function handleVerifyOnboarding(membershipId: string) {
    await fetch("/api/workforce", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_onboarding", membershipId }),
    });
    load();
  }

  function daysUntil(dateStr: string | null) {
    if (!dateStr) return 999;
    return Math.round((new Date(dateStr).getTime() - Date.now()) / 86400000);
  }

  return (
    <AppShell
      title="Workforce & Global Contractor Management"
      subtitle="W-2 employees, 1099 & international contractors, compliance onboarding, and time-log approvals"
    >
      <div className="space-y-6">
        {/* Top Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">Active Global Seats</div>
            <div className="text-2xl font-extrabold text-white mt-1">
              {seats.used} <span className="text-sm font-normal text-slate-400">/ {seats.limit}</span>
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">W-2 Employees</div>
            <div className="text-2xl font-extrabold text-[#00E5FF] mt-1">
              {members.filter((m) => m.workerType === "W2_EMPLOYEE").length}
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4">
            <div className="text-xs text-slate-400">1099 &amp; Intl Contractors</div>
            <div className="text-2xl font-extrabold text-[#A855F7] mt-1">
              {members.filter((m) => m.workerType !== "W2_EMPLOYEE").length}
            </div>
          </div>
          <div className="velaos-card rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">Pending Time Logs</div>
              <div className="text-2xl font-extrabold text-amber-400 mt-1">
                {timeLogs.filter((t) => t.status === "PENDING").length}
              </div>
            </div>
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold hover:opacity-95"
            >
              <UserPlus className="w-4 h-4" /> Add Member
            </button>
          </div>
        </div>

        {/* Directory & Onboarding Compliance Table */}
        <div className="velaos-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-cyan-500/15 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Global Directory &amp; Compliance Checklist</h2>
              <p className="text-xs text-slate-400">
                Tax forms (W-2 / W-9 / W-8BEN), ID &amp; liability insurance expiration tracking
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#261E40] text-slate-400 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Classification &amp; Role</th>
                  <th className="px-4 py-3">Region</th>
                  <th className="px-4 py-3">Pay Profile</th>
                  <th className="px-4 py-3">Tax &amp; Insurance Compliance</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-300/15/70">
                {members.map((m) => {
                  const insDays = daysUntil(m.insuranceExpiresAt);
                  const idDays = daysUntil(m.idExpiresAt);
                  const expiringSoon = insDays < 30 || idDays < 30;
                  return (
                    <tr key={m.id} className="hover:bg-[#43366D]/30">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{m.user.name}</div>
                        <div className="text-[11px] text-slate-400">{m.title} · {m.user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 font-semibold text-[10px]">
                          {m.role}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {m.workerType.replace(/_/g, " ")}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        <div>{m.country}</div>
                        <div className="text-[11px] text-slate-500">{m.region}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">
                        {m.currency} {m.payRate.toLocaleString()}
                        <span className="text-[10px] text-slate-400 font-normal">
                          /{m.payType === "HOURLY" ? "hr" : "mo"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-200">{m.taxFormStatus}</div>
                        <div className={`text-[11px] flex items-center gap-1 mt-0.5 ${expiringSoon ? "text-amber-400" : "text-slate-400"}`}>
                          {expiringSoon && <AlertTriangle className="w-3 h-3" />}
                          {insDays < 0
                            ? `Insurance EXPIRED (${Math.abs(insDays)}d ago)`
                            : `Insurance: ${insDays}d · ID: ${idDays}d`}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m.onboardingStatus === "VERIFIED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold text-[11px]">
                            <ShieldCheck className="w-3.5 h-3.5" /> Verified
                          </span>
                        ) : (
                          <button
                            onClick={() => handleVerifyOnboarding(m.id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 font-semibold text-[11px]"
                          >
                            Verify Docs ({m.onboardingStatus})
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Time-Log Approvals */}
        <div className="velaos-card rounded-xl p-5">
          <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#00E5FF]" /> Shift &amp; Time-Log Approvals
          </h2>
          <div className="space-y-2.5">
            {timeLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#2E254B]/80 border border-purple-300/20"
              >
                <div>
                  <div className="text-xs font-semibold text-white">
                    {log.membership.user.name} ·{" "}
                    <span className="text-[#00E5FF]">{log.hours} hrs</span>{" "}
                    {log.job && <span className="text-slate-400">on {log.job.jobCode} ({log.job.title})</span>}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {new Date(log.workDate).toLocaleDateString()} — {log.notes || "Field service shift"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {log.status === "PENDING" ? (
                    <>
                      <button
                        onClick={() => handleReviewTimeLog(log.id, "APPROVED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleReviewTimeLog(log.id, "REJECTED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        log.status === "APPROVED"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-rose-500/15 text-rose-400"
                      }`}
                    >
                      {log.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add Member Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddMember} className="w-full max-w-lg velaos-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Add Global Employee or Contractor</h2>
            {error && <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">{error}</div>}
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input placeholder="Job Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <select value={form.workerType} onChange={(e) => setForm({ ...form, workerType: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white">
                <option value="W2_EMPLOYEE">W-2 Employee</option>
                <option value="CONTRACTOR_1099">1099 Contractor</option>
                <option value="INTL_CONTRACTOR">International Contractor</option>
              </select>
              <input type="number" placeholder="Pay Rate" value={form.payRate} onChange={(e) => setForm({ ...form, payRate: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <input placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold">Onboard Member</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
