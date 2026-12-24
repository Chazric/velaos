"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { FileText, Sparkles, ExternalLink, Printer, PenTool, Plus, CheckCircle2 } from "lucide-react";
import { formatMoney } from "@/lib/plans";

interface DocItem {
  id: string;
  type: string;
  title: string;
  contentMarkdown: string;
  status: string;
  signedBy: string | null;
  signedAt: string | null;
  job: { jobCode: string; customer: { company: string; name: string } };
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  platformFeeCents: number;
  hostedPayToken: string;
  customer: { id: string; name: string; company: string };
  lineItems: { id: string; description: string; quantity: number; totalCents: number }[];
}

interface JobRef {
  id: string;
  jobCode: string;
  title: string;
  estimatedValue: number;
  currency: string;
  customer: { id: string; company: string };
}

export default function InvoicesAndPaperworkPage() {
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [jobs, setJobs] = useState<JobRef[]>([]);
  const [orgFeeBps, setOrgFeeBps] = useState(90);

  // AI Paperwork generator controls
  const [selectedJobId, setSelectedJobId] = useState("");
  const [docType, setDocType] = useState("QUOTE");
  const [generating, setGenerating] = useState(false);

  // Document viewer + e-signature canvas
  const [activeDoc, setActiveDoc] = useState<DocItem | null>(null);
  const [signerName, setSignerName] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  // Create invoice modal
  const [showCreateInv, setShowCreateInv] = useState(false);
  const [invJobId, setInvJobId] = useState("");

  async function loadAll() {
    const [dRes, iRes] = await Promise.all([fetch("/api/documents"), fetch("/api/invoices")]);
    const [dData, iData] = await Promise.all([dRes.json(), iRes.json()]);
    if (!dData.error) {
      setDocs(dData.documents || []);
      setJobs(dData.jobs || []);
      if (!selectedJobId && dData.jobs?.length) {
        setSelectedJobId(dData.jobs[0].id);
        setInvJobId(dData.jobs[0].id);
      }
    }
    if (!iData.error) {
      setInvoices(iData.invoices || []);
      setOrgFeeBps(iData.organization?.platformFeeBps || 90);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleGenerateDoc() {
    if (!selectedJobId) return;
    setGenerating(true);
    const res = await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: selectedJobId, type: docType }),
    });
    const d = await res.json();
    setGenerating(false);
    await loadAll();
    if (d.document) setActiveDoc(d.document);
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    const job = jobs.find((j) => j.id === invJobId);
    if (!job) return;
    await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: job.id,
        customerId: job.customer.id,
        currency: job.currency,
        lineItems: [
          { description: `${job.jobCode} — ${job.title}`, quantity: 1, unitPrice: job.estimatedValue },
        ],
      }),
    });
    setShowCreateInv(false);
    loadAll();
  }

  function startDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = "#00E5FF";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setDrawing(true);
  }

  function moveDraw(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!drawing || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  async function saveSignature() {
    if (!activeDoc || !signerName.trim()) return;
    const signatureDataUrl = canvasRef.current?.toDataURL("image/png") || "";
    await fetch("/api/documents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: activeDoc.id, signedBy: signerName, signatureDataUrl }),
    });
    setSignerName("");
    setActiveDoc(null);
    loadAll();
  }

  return (
    <AppShell
      title="AI Paperwork Generator & Stripe Connect Invoicing"
      subtitle="One-click AI quotes, work orders, safety checklists & contracts + multi-currency invoices with automated platform fee split"
    >
      <div className="space-y-6">
        {/* AI Paperwork Generator Bar */}
        <div className="velaos-card rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00E5FF]" /> One-Click AI Paperwork Engine
              </h2>
              <p className="text-xs text-slate-400">
                Generates enterprise quotes, work orders, safety checklists, and service contracts directly from job notes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.jobCode} · {j.customer.company}
                  </option>
                ))}
              </select>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
              >
                <option value="QUOTE">Commercial Quote</option>
                <option value="WORK_ORDER">Field Work Order</option>
                <option value="SAFETY_CHECKLIST">Safety &amp; LOTO Checklist</option>
                <option value="SERVICE_CONTRACT">Service Contract (MSA)</option>
              </select>
              <button
                disabled={generating}
                onClick={handleGenerateDoc}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#A855F7] text-[#1D1536] text-xs font-bold hover:opacity-95"
              >
                <Sparkles className="w-3.5 h-3.5" /> {generating ? "Generating..." : "Generate with AI"}
              </button>
            </div>
          </div>

          {/* Generated Documents List */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {docs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => setActiveDoc(doc)}
                className="cursor-pointer rounded-xl bg-[#2E254B]/80 border border-purple-300/20 hover:border-cyan-400/40 p-3.5 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-[#00E5FF]">{doc.type.replace(/_/g, " ")}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      doc.status === "SIGNED"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white line-clamp-2">{doc.title}</div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{doc.job.customer.company}</span>
                  <span className="text-cyan-300 inline-flex items-center gap-1">
                    <PenTool className="w-3 h-3" /> {doc.signedBy ? `Signed: ${doc.signedBy}` : "Sign / PDF"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Multi-Currency Invoices & Stripe Connect Fee Split */}
        <div className="velaos-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-cyan-500/15 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#00E5FF]" /> Multi-Currency Invoices &amp; Hosted Payment Links
              </h2>
              <p className="text-xs text-slate-400">
                Active SaaS Platform Fee Split: <strong className="text-[#00E5FF]">{(orgFeeBps / 100).toFixed(1)}%</strong> routed via Stripe Connect `application_fee_amount`
              </p>
            </div>
            <button
              onClick={() => setShowCreateInv(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Create Invoice from Job
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#261E40] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Platform Fee ({(orgFeeBps / 100).toFixed(1)}%)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Hosted Payment Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-300/15/70">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#43366D]/30">
                    <td className="px-4 py-3 font-bold text-white">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 text-slate-300">
                      <div>{inv.customer.company}</div>
                      <div className="text-[10px] text-slate-500">{inv.lineItems.length} line item(s)</div>
                    </td>
                    <td className="px-4 py-3 font-bold text-white">{formatMoney(inv.totalCents, inv.currency)}</td>
                    <td className="px-4 py-3 font-semibold text-[#A855F7]">
                      {formatMoney(inv.platformFeeCents, inv.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          inv.status === "PAID"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-cyan-500/15 text-[#00E5FF]"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/pay/${inv.hostedPayToken}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[#00E5FF] font-semibold text-[11px]"
                      >
                        {inv.status === "PAID" ? "View Receipt" : "Open Pay Link"} <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Document Viewer + E-Signature + PDF Print Modal */}
      {activeDoc && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl velaos-card rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#00E5FF]">{activeDoc.type}</span>
                <h2 className="text-base font-bold text-white">{activeDoc.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#43366D] hover:bg-slate-700 text-xs text-slate-200"
                >
                  <Printer className="w-3.5 h-3.5" /> Export PDF
                </button>
                <button onClick={() => setActiveDoc(null)} className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#2E254B] border border-purple-300/20 rounded-xl p-4 leading-relaxed">
              {activeDoc.contentMarkdown}
            </pre>

            {activeDoc.status === "SIGNED" ? (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Digitally executed by <strong>{activeDoc.signedBy}</strong>
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-purple-300/20">
                <div className="text-xs font-bold text-white">Capture E-Signature</div>
                <input
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Signer Full Name & Title"
                  className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                />
                <canvas
                  ref={canvasRef}
                  width={540}
                  height={110}
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={() => setDrawing(false)}
                  onMouseLeave={() => setDrawing(false)}
                  className="w-full h-28 rounded-xl bg-[#2E254B] border border-dashed border-cyan-500/40 cursor-crosshair"
                />
                <div className="flex justify-end">
                  <button
                    onClick={saveSignature}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold"
                  >
                    Sign &amp; Lock Document
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {showCreateInv && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateInvoice} className="w-full max-w-md velaos-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Generate Multi-Currency Invoice</h2>
            <select
              value={invJobId}
              onChange={(e) => setInvJobId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.jobCode} — {j.customer.company} ({j.currency} {j.estimatedValue.toLocaleString()})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateInv(false)} className="px-4 py-2 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold">Issue Invoice</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
