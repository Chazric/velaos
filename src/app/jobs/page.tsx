"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import {
  Briefcase,
  MessageSquare,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  Plus,
  Globe,
  ArrowRight,
  Bot,
} from "lucide-react";
import { SUPPORTED_LANGUAGES, getLanguageMeta } from "@/lib/plans";
import {
  VOICE_PRESETS,
  VoicePresetId,
  getSavedVoicePresetId,
  getVoicePreset,
  playVelaVoice,
  saveVoicePresetId,
} from "@/lib/voices";

interface JobItem {
  id: string;
  jobCode: string;
  title: string;
  description: string;
  stage: string;
  region: string;
  estimatedValue: number;
  currency: string;
  notes: string | null;
  customer: { id: string; name: string; company: string; preferredLanguage: string };
  assignedMembership: { user: { name: string } } | null;
  asset: { name: string; serialNumber: string } | null;
}

interface CustomerItem {
  id: string;
  name: string;
  company: string;
  country: string;
  region: string;
  preferredLanguage: string;
  currency: string;
}

interface MessageItem {
  id: string;
  customerId: string;
  senderType: "OPERATOR" | "CUSTOMER" | "AI_AGENT";
  senderName: string;
  originalLanguage: string;
  originalText: string;
  translatedLanguage: string;
  translatedText: string;
  createdAt: string;
}

const STAGES = [
  { key: "LEAD", label: "Lead" },
  { key: "SCHEDULED", label: "Scheduled" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "COMPLETED", label: "Completed" },
  { key: "INVOICED", label: "Invoiced" },
];

function JobsAndConciergeInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "concierge" ? "concierge" : "pipeline";

  const [tab, setTab] = useState<"pipeline" | "concierge">(initialTab);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [chatMode, setChatMode] = useState<"CUSTOMER_TO_AI" | "OPERATOR">("CUSTOMER_TO_AI");
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);

  // Voice Concierge state (SpeechRecognition + SpeechSynthesis / OpenAI TTS)
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceId, setVoiceId] = useState<VoicePresetId>("executive");
  const [replyLanguage, setReplyLanguage] = useState<string>("auto");
  const [voiceStatus, setVoiceStatus] = useState("Ready — click Speak or type a message");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Create Job Modal
  const [showAddJob, setShowAddJob] = useState(false);
  const [jobForm, setJobForm] = useState({
    title: "",
    description: "",
    customerId: "",
    region: "North America",
    estimatedValue: "25000",
    currency: "USD",
  });

  async function loadJobs() {
    const res = await fetch("/api/jobs");
    const d = await res.json();
    if (!d.error) {
      setJobs(d.jobs || []);
      setCustomers(d.customers || []);
      if (!selectedCustomerId && d.customers?.length) {
        setSelectedCustomerId(d.customers[0].id);
        setJobForm((f) => ({ ...f, customerId: d.customers[0].id }));
      }
    }
  }

  async function loadMessages(custId?: string) {
    const target = custId || selectedCustomerId;
    if (!target) return;
    const res = await fetch(`/api/messages?customerId=${encodeURIComponent(target)}`);
    const d = await res.json();
    if (!d.error) setMessages(d.messages || []);
  }

  useEffect(() => {
    setVoiceId(getSavedVoicePresetId());
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedCustomerId) loadMessages(selectedCustomerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomerId]);

  const activeCustomer = customers.find((c) => c.id === selectedCustomerId);

  function handleVoiceChange(next: VoicePresetId) {
    setVoiceId(next);
    saveVoicePresetId(next);
  }

  function speakText(text: string, langCode: string, overrideVoice?: VoicePresetId) {
    if (!voiceEnabled || typeof window === "undefined") return;
    const chosenVoice = overrideVoice ?? voiceId;
    void playVelaVoice({
      text,
      langCode,
      voiceId: chosenVoice,
      onStart: () => setVoiceStatus(`AI Concierge (${getVoicePreset(chosenVoice).shortLabel}) is speaking...`),
      onEnd: () => setVoiceStatus("Ready — click Speak or type a message"),
    });
  }

  function toggleMicrophone() {
    if (typeof window === "undefined") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus("Browser microphone API unavailable — type below and AI will still speak replies!");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      setVoiceStatus("Stopped listening");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = activeCustomer ? getLanguageMeta(activeCustomer.preferredLanguage).speechLocale : "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setIsListening(true);
      setVoiceStatus(`Listening in ${activeCustomer ? getLanguageMeta(activeCustomer.preferredLanguage).name : "English"}...`);
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setIsListening(false);
      if (transcript) {
        setInputText(transcript);
        sendMessage(transcript);
      }
    };
    rec.onerror = () => {
      setIsListening(false);
      setVoiceStatus("Microphone permission needed or unavailable — you can type anytime.");
    };
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    rec.start();
  }

  async function sendMessage(overrideText?: string) {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend || !selectedCustomerId) return;
    setSending(true);
    setInputText("");
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: selectedCustomerId,
        text: textToSend,
        senderMode: chatMode,
        voiceId,
        replyLanguage,
      }),
    });
    const d = await res.json();
    await loadMessages(selectedCustomerId);
    setSending(false);

    if (d.speechText) {
      speakText(d.speechText, d.speechLang || activeCustomer?.preferredLanguage || "en");
    }
  }

  async function advanceStage(job: JobItem) {
    const idx = STAGES.findIndex((s) => s.key === job.stage);
    const nextStage = STAGES[(idx + 1) % STAGES.length].key;
    await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: job.id, stage: nextStage }),
    });
    loadJobs();
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(jobForm),
    });
    setShowAddJob(false);
    setJobForm({ ...jobForm, title: "", description: "" });
    loadJobs();
  }

  return (
    <AppShell
      title="Operations, Job Pipeline & AI Voice Customer Concierge"
      subtitle="Global job board (Lead → Invoiced) + real-time multilingual voice & chat conversations with customers"
    >
      <div className="space-y-5">
        {/* Top Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-[#3B3060] border border-cyan-500/20 p-1">
            <button
              onClick={() => setTab("pipeline")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                tab === "pipeline" ? "bg-[#00E5FF] text-[#1D1536]" : "text-slate-400 hover:text-white"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" /> Job Pipeline Board ({jobs.length})
            </button>
            <button
              onClick={() => setTab("concierge")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                tab === "concierge"
                  ? "bg-gradient-to-r from-[#00E5FF] to-[#A855F7] text-[#1D1536]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> AI Voice &amp; Multilingual Customer Concierge
            </button>
          </div>

          <button
            onClick={() => setShowAddJob(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-[#00E5FF]"
          >
            <Plus className="w-4 h-4" /> New Global Job
          </button>
        </div>

        {tab === "pipeline" ? (
          /* KANBAN PIPELINE BOARD */
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
            {STAGES.map((stage) => {
              const stageJobs = jobs.filter((j) => j.stage === stage.key);
              return (
                <div key={stage.key} className="velaos-card rounded-xl p-3 flex flex-col gap-3 min-h-[420px]">
                  <div className="flex items-center justify-between pb-2 border-b border-purple-300/20">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      {stage.label}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-[#00E5FF]">
                      {stageJobs.length}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1">
                    {stageJobs.map((job) => (
                      <div
                        key={job.id}
                        className="rounded-xl bg-[#2E254B]/90 border border-purple-300/20 hover:border-cyan-500/35 p-3 space-y-2 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#00E5FF]">{job.jobCode}</span>
                          <span className="text-slate-400">{job.region}</span>
                        </div>
                        <div className="text-xs font-semibold text-white leading-snug">{job.title}</div>
                        <div className="text-[11px] text-slate-400">{job.customer.company}</div>
                        <div className="flex items-center justify-between pt-1 border-t border-purple-300/20/80">
                          <span className="text-xs font-bold text-emerald-400">
                            {job.currency} {job.estimatedValue.toLocaleString()}
                          </span>
                          <button
                            onClick={() => advanceStage(job)}
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-cyan-300 hover:text-white"
                            title="Advance to next pipeline stage"
                          >
                            Next <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* LIVE AI VOICE & MULTILINGUAL CUSTOMER CONCIERGE */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Customer List Sidebar */}
            <div className="lg:col-span-4 velaos-card rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#00E5FF]" /> Global Customer Threads
                </h2>
                <span className="text-[10px] text-cyan-400">6 Languages</span>
              </div>
              <div className="space-y-2">
                {customers.map((c) => {
                  const active = c.id === selectedCustomerId;
                  const lang = getLanguageMeta(c.preferredLanguage);
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCustomerId(c.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        active
                          ? "bg-cyan-500/12 border-cyan-400/40"
                          : "bg-[#2E254B]/60 border-purple-300/20 hover:border-purple-300/25"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{c.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/30">
                          {lang.code.toUpperCase()} · {lang.nativeName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{c.company}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{c.country} · {c.currency}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Conversation + Voice Controls */}
            <div className="lg:col-span-8 velaos-card rounded-xl flex flex-col h-[580px] overflow-hidden">
              {/* Header */}
              <div className="px-5 py-3.5 border-b border-cyan-500/15 flex flex-wrap items-center justify-between gap-3 bg-[#261E40]/80">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#00E5FF]" />
                    {activeCustomer ? `${activeCustomer.name} — ${activeCustomer.company}` : "Select Customer"}
                  </div>
                  <div className="text-[11px] text-slate-400">{voiceStatus}</div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setVoiceEnabled((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                      voiceEnabled
                        ? "bg-cyan-500/15 border-cyan-400/40 text-[#00E5FF]"
                        : "bg-[#43366D] border-purple-300/25 text-slate-400"
                    }`}
                  >
                    {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    {voiceEnabled ? "Voice Replies ON" : "Voice Muted"}
                  </button>

                  <select
                    value={voiceId}
                    onChange={(e) => handleVoiceChange(e.target.value as VoicePresetId)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2E254B] border border-cyan-500/35 text-xs text-cyan-200 font-semibold"
                    title="AI Voice Persona"
                  >
                    {VOICE_PRESETS.map((v) => (
                      <option key={v.id} value={v.id}>
                        Voice: {v.shortLabel}
                      </option>
                    ))}
                  </select>

                  <select
                    value={replyLanguage}
                    onChange={(e) => setReplyLanguage(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2E254B] border border-cyan-500/35 text-xs text-slate-200 font-semibold"
                    title="Reply Language"
                  >
                    <option value="auto">Lang: Auto</option>
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        Lang: {l.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={chatMode}
                    onChange={(e) => setChatMode(e.target.value as "CUSTOMER_TO_AI" | "OPERATOR")}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2E254B] border border-purple-500/35 text-xs text-purple-200 font-semibold"
                  >
                    <option value="CUSTOMER_TO_AI">Talk as Customer → AI Voice Replies</option>
                    <option value="OPERATOR">Reply as Operator (Auto-Translate)</option>
                  </select>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {messages.map((m) => {
                  const isCustomer = m.senderType === "CUSTOMER";
                  const isAI = m.senderType === "AI_AGENT";
                  return (
                    <div key={m.id} className={`flex flex-col ${isCustomer ? "items-start" : "items-end"}`}>
                      <div className="text-[10px] text-slate-400 mb-1 flex items-center gap-1.5">
                        {isAI && <Sparkles className="w-3 h-3 text-[#A855F7]" />}
                        <span className="font-semibold text-slate-300">{m.senderName}</span>
                        <span>· {m.originalLanguage.toUpperCase()} → {m.translatedLanguage.toUpperCase()}</span>
                      </div>
                      <div
                        className={`max-w-[82%] rounded-2xl p-3.5 space-y-2 border ${
                          isCustomer
                            ? "bg-[#3B3060] border-purple-300/25 text-slate-100"
                            : isAI
                              ? "bg-gradient-to-br from-purple-900/40 to-cyan-900/30 border-purple-400/35 text-white"
                              : "bg-cyan-500/15 border-cyan-400/35 text-white"
                        }`}
                      >
                        <div className="text-xs leading-relaxed">
                          {isCustomer ? m.originalText : m.translatedText}
                        </div>
                        <div className="pt-2 border-t border-white/10 text-[11px] text-cyan-200/80 flex items-center justify-between gap-3">
                          <span>
                            <strong>{isCustomer ? "English Translation:" : "Operator Copy (EN):"}</strong>{" "}
                            {isCustomer ? m.translatedText : m.originalText}
                          </span>
                          <button
                            onClick={() =>
                              speakText(
                                isCustomer ? m.originalText : m.translatedText,
                                isCustomer ? m.originalLanguage : m.translatedLanguage
                              )
                            }
                            className="p-1 rounded-md hover:bg-white/10 text-[#00E5FF] shrink-0"
                            title="Play spoken audio"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Conversation Prompts + Voice Input Bar */}
              <div className="p-4 border-t border-cyan-500/15 bg-[#261E40]/90 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "What is the live status of our job?",
                    "Can you send our open invoice payment link?",
                    "¿Cuál es el estado de nuestra factura?",
                    "Bonjour, quand arrive le technicien ?",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className="text-[10px] px-2.5 py-1 rounded-full bg-[#43366D]/90 hover:bg-cyan-500/20 border border-purple-300/25 hover:border-cyan-400/40 text-slate-300 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={toggleMicrophone}
                    className={`p-2.5 rounded-xl border font-bold transition-all ${
                      isListening
                        ? "bg-rose-500 text-white border-rose-400 animate-pulse"
                        : "bg-purple-500/20 hover:bg-purple-500/30 border-purple-400/40 text-purple-200"
                    }`}
                    title="Click to talk with VelaOS AI Concierge"
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                  <input
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      chatMode === "CUSTOMER_TO_AI"
                        ? "Speak or type in any language — VelaOS AI will answer & speak back..."
                        : "Type operator reply in English (auto-translates to customer's language)..."
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#2E254B] border border-cyan-500/25 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00E5FF]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold hover:opacity-95"
                  >
                    <Send className="w-3.5 h-3.5" /> {sending ? "..." : "Send"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* New Job Modal */}
      {showAddJob && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateJob} className="w-full max-w-lg velaos-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00E5FF]" /> Create Global Operations Job
            </h2>
            <input required placeholder="Job Title" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
            <textarea placeholder="Scope & field notes" value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" rows={3} />
            <div className="grid grid-cols-3 gap-2">
              <select value={jobForm.customerId} onChange={(e) => setJobForm({ ...jobForm, customerId: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white">
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.company}</option>
                ))}
              </select>
              <input type="number" placeholder="Est. Value" value={jobForm.estimatedValue} onChange={(e) => setJobForm({ ...jobForm, estimatedValue: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white" />
              <select value={jobForm.currency} onChange={(e) => setJobForm({ ...jobForm, currency: e.target.value })} className="px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white">
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
                <option value="SGD">SGD</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddJob(false)} className="px-4 py-2 text-xs text-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#3B82F6] text-[#1D1536] text-xs font-bold">Create Job</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#2E254B]" />}>
      <JobsAndConciergeInner />
    </Suspense>
  );
}
