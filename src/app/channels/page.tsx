"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { PhoneCall, MessageCircle, Volume2, Globe, Code2, Send, CheckCircle2 } from "lucide-react";
import { SUPPORTED_LANGUAGES } from "@/lib/plans";
import {
  VOICE_PRESETS,
  VoicePresetId,
  getSavedVoicePresetId,
  getVoicePreset,
  playVelaVoice,
  saveVoicePresetId,
} from "@/lib/voices";

interface CustomerRef {
  id: string;
  name: string;
  company: string;
  country: string;
  phone: string | null;
  preferredLanguage: string;
}

const REGIONAL_NUMBERS = [
  { region: "North America (US)", voice: "+1 (888) 555-0199", whatsapp: "whatsapp:+14155238886", lang: "EN / ES" },
  { region: "Europe (Germany / France)", voice: "+49 69 9001 8840", whatsapp: "whatsapp:+496990018840", lang: "DE / FR / EN" },
  { region: "Middle East (UAE)", voice: "+971 4 390 9900", whatsapp: "whatsapp:+97143909900", lang: "AR / EN" },
  { region: "Asia-Pacific (Singapore)", voice: "+65 6789 4400", whatsapp: "whatsapp:+6567894400", lang: "ZH / EN" },
];

export default function VoiceWhatsAppChannelsPage() {
  const [customers, setCustomers] = useState<CustomerRef[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [channel, setChannel] = useState<"voice" | "whatsapp">("voice");
  const [voiceId, setVoiceId] = useState<VoicePresetId>("executive");
  const [replyLanguage, setReplyLanguage] = useState<string>("auto");
  const [inputText, setInputText] = useState("Bonjour, pouvez-vous confirmer notre facture et la date d'inspection ?");
  const [loading, setLoading] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [lastResponse, setLastResponse] = useState<any>(null);

  useEffect(() => {
    setVoiceId(getSavedVoicePresetId());
    fetch("/api/jobs")
      .then((r) => r.json())
      .then((d) => {
        if (d.customers?.length) {
          setCustomers(d.customers);
          setSelectedCustomerId(d.customers[1]?.id || d.customers[0].id);
        }
      })
      .catch(() => {});
  }, []);

  function handleVoiceChange(next: VoicePresetId) {
    setVoiceId(next);
    saveVoicePresetId(next);
  }

  function speakReply(text: string, langCode: string, overrideVoice?: VoicePresetId) {
    void playVelaVoice({ text, langCode, voiceId: overrideVoice ?? voiceId });
  }

  async function runChannelTest(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    setLoading(true);
    const endpoint =
      channel === "voice" ? "/api/channels/twilio/voice" : "/api/channels/twilio/whatsapp";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        customerId: selectedCustomerId,
        SpeechResult: inputText,
        Body: inputText,
        voiceId,
        replyLanguage,
      }),
    });
    const d = await res.json();
    setLastResponse(d);
    setLoading(false);

    if (channel === "voice" && d.replyInCustomerLanguage) {
      speakReply(d.replyInCustomerLanguage, d.replyLanguage || "en");
    }
  }

  return (
    <AppShell
      title="Voice AI Phone & WhatsApp Business Channels"
      subtitle="Twilio Voice & WhatsApp Business webhooks wired to the 6-language VelaOS AI Customer Concierge"
    >
      <div className="space-y-6">
        {/* Global Local Numbers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {REGIONAL_NUMBERS.map((n) => (
            <div key={n.region} className="velaos-card rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#00E5FF]" /> {n.region}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
                  LIVE
                </span>
              </div>
              <div className="text-xs text-cyan-300 font-mono">{n.voice}</div>
              <div className="text-[11px] text-slate-400 font-mono truncate">{n.whatsapp}</div>
              <div className="text-[10px] text-purple-300 font-semibold">Languages: {n.lang}</div>
            </div>
          ))}
        </div>

        {/* Interactive Twilio Voice & WhatsApp Webhook Simulator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={runChannelTest} className="lg:col-span-6 velaos-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Live Twilio Voice &amp; WhatsApp Simulator</h2>
              <div className="inline-flex rounded-lg bg-[#2E254B] border border-cyan-500/20 p-1">
                <button
                  type="button"
                  onClick={() => setChannel("voice")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold ${
                    channel === "voice" ? "bg-[#00E5FF] text-[#1D1536]" : "text-slate-400"
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" /> Twilio Voice
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("whatsapp")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold ${
                    channel === "whatsapp" ? "bg-emerald-400 text-[#1D1536]" : "text-slate-400"
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Simulate Inbound Caller / Client</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.company} ({c.preferredLanguage.toUpperCase()} · {c.country})
                  </option>
                ))}
              </select>
            </div>

            {channel === "voice" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">AI Voice Persona</label>
                  <div className="flex gap-1.5">
                    <select
                      value={voiceId}
                      onChange={(e) => handleVoiceChange(e.target.value as VoicePresetId)}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                    >
                      {VOICE_PRESETS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        speakReply(
                          getVoicePreset(voiceId).sampleLine,
                          replyLanguage === "auto" ? "en" : replyLanguage,
                          voiceId
                        )
                      }
                      className="px-2.5 py-2 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-xs text-[#00E5FF] font-semibold shrink-0"
                      title="Preview selected voice"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Reply Language</label>
                  <select
                    value={replyLanguage}
                    onChange={(e) => setReplyLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white"
                  >
                    <option value="auto">Auto (Caller&apos;s Language)</option>
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} ({l.code.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {channel === "voice" ? "Caller Spoken Transcript (SpeechResult)" : "WhatsApp Inbound Message (Body)"}
              </label>
              <textarea
                rows={3}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#2E254B] border border-cyan-500/25 text-xs text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Bonjour, pouvez-vous confirmer notre facture ?",
                "مرحباً، متى موعد فحص التوربين الغازي؟",
                "您好，2号冷水机组的维修进度如何？",
                "Guten Tag, wann kommt der Techniker nach Frankfurt?",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setInputText(sample)}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-[#43366D] hover:bg-cyan-500/20 text-slate-300 border border-purple-300/25"
                >
                  {sample}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#A855F7] text-[#1D1536] text-xs font-extrabold flex items-center justify-center gap-2 hover:opacity-95"
            >
              <Send className="w-3.5 h-3.5" />
              {loading
                ? "Executing Live Webhook..."
                : channel === "voice"
                  ? "Simulate Inbound Phone Call (Play Spoken Reply)"
                  : "Simulate Inbound WhatsApp Message"}
            </button>
          </form>

          {/* TwiML XML & Spoken AI Response Inspector */}
          <div className="lg:col-span-6 velaos-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#00E5FF]" /> Webhook Response &amp; TwiML Output
              </h2>
              {lastResponse?.replyInCustomerLanguage && (
                <button
                  onClick={() =>
                    speakReply(lastResponse.replyInCustomerLanguage, lastResponse.replyLanguage || "en")
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-xs text-[#00E5FF] font-semibold"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Replay Voice
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-lg bg-[#2E254B] border border-purple-300/20">
                <div className="text-slate-500">Voice Webhook Endpoint</div>
                <div className="font-mono text-[#00E5FF] mt-0.5">/api/channels/twilio/voice</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#2E254B] border border-purple-300/20">
                <div className="text-slate-500">WhatsApp Webhook Endpoint</div>
                <div className="font-mono text-emerald-400 mt-0.5">/api/channels/twilio/whatsapp</div>
              </div>
            </div>

            {lastResponse ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-400/30 space-y-1.5">
                  <div className="text-[11px] font-bold text-purple-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Persisted to Customer Inbox ({lastResponse.replyLanguage?.toUpperCase()})
                  </div>
                  <div className="text-xs text-white">{lastResponse.replyInCustomerLanguage}</div>
                  <div className="text-[11px] text-slate-400">
                    English Operator Log: {lastResponse.replyInEnglish}
                  </div>
                </div>
                <pre className="p-3.5 rounded-xl bg-[#2E254B] border border-purple-300/20 text-[11px] text-cyan-200 overflow-x-auto font-mono">
                  {lastResponse.twiml}
                </pre>
              </div>
            ) : (
              <div className="p-8 rounded-xl bg-[#2E254B]/60 border border-dashed border-purple-300/20 text-center text-xs text-slate-500">
                Click &ldquo;Simulate Inbound Phone Call&rdquo; or &ldquo;WhatsApp Message&rdquo; to test the live Twilio webhook and hear VelaOS AI answer in the client&apos;s native language.
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
