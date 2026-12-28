import OpenAI from "openai";
import { Asset, Customer, DocumentType, Invoice, Job, MaintenanceRecord, Organization } from "@prisma/client";
import { formatMoney, getLanguageMeta } from "./plans";
import { getVoicePreset } from "./voices";

const apiKey = process.env.OPENAI_API_KEY || "";
const isOpenAIConfigured = Boolean(apiKey && apiKey.startsWith("sk-"));
const openai = isOpenAIConfigured ? new OpenAI({ apiKey }) : null;
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

export interface PredictiveMaintenanceResult {
  healthScore: number;
  status: "OPERATIONAL" | "MAINTENANCE_DUE" | "IN_SERVICE" | "CRITICAL";
  predictedNextService: Date;
  forecast90DayCost: number;
  aiSummary: string;
}

export async function analyzeAssetMaintenance(
  asset: Asset,
  records: MaintenanceRecord[]
): Promise<PredictiveMaintenanceResult> {
  const avgServiceCost =
    records.length > 0
      ? records.reduce((s, r) => s + r.cost, 0) / records.length
      : Math.max(1200, asset.purchaseCost * 0.015);

  const lastServiceHours =
    records.length > 0 ? Math.max(...records.map((r) => r.usageHoursAtService)) : Math.max(0, asset.usageHours - 250);
  const hoursSinceService = Math.max(0, asset.usageHours - lastServiceHours);
  const utilizationRatio = hoursSinceService / Math.max(100, asset.serviceIntervalHours);

  if (openai) {
    try {
      const resp = await openai.chat.completions.create({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are VelaOS Predictive Maintenance AI. Output strict JSON with keys: healthScore (integer 0-100), daysUntilService (integer 1-90), forecast90DayCost (number USD), aiSummary (concise 1-2 sentence technical insight).",
          },
          {
            role: "user",
            content: JSON.stringify({
              name: asset.name,
              category: asset.category,
              purchaseCost: asset.purchaseCost,
              usageHours: asset.usageHours,
              serviceIntervalHours: asset.serviceIntervalHours,
              hoursSinceService,
              historicalServiceCount: records.length,
              avgServiceCost,
            }),
          },
        ],
      });
      const parsed = JSON.parse(resp.choices[0]?.message?.content || "{}");
      const score = Math.min(100, Math.max(10, Number(parsed.healthScore) || 75));
      const days = Math.min(90, Math.max(1, Number(parsed.daysUntilService) || 14));
      return {
        healthScore: score,
        status: score < 45 ? "CRITICAL" : score < 70 ? "MAINTENANCE_DUE" : "OPERATIONAL",
        predictedNextService: new Date(Date.now() + days * 86400000),
        forecast90DayCost: Math.round(Number(parsed.forecast90DayCost) || avgServiceCost * 1.4),
        aiSummary: String(parsed.aiSummary || "Telemetry analyzed via VelaOS AI."),
      };
    } catch {
      // Fall through to deterministic engineering model
    }
  }

  // Deterministic engineering model fallback
  const baseHealth = Math.round(Math.max(22, Math.min(98, 100 - utilizationRatio * 55)));
  const remainingHours = Math.max(12, asset.serviceIntervalHours - hoursSinceService);
  const predictedDays = Math.max(2, Math.min(75, Math.round(remainingHours / 12)));
  const riskMultiplier = baseHealth < 45 ? 2.1 : baseHealth < 70 ? 1.45 : 1.05;
  const forecast90DayCost = Math.round(avgServiceCost * riskMultiplier);
  const status =
    baseHealth < 45 ? "CRITICAL" : baseHealth < 70 ? "MAINTENANCE_DUE" : "OPERATIONAL";

  const aiSummary =
    status === "CRITICAL"
      ? `CRITICAL: ${hoursSinceService}h logged since last service (${Math.round(utilizationRatio * 100)}% of ${asset.serviceIntervalHours}h interval). Immediate preventive overhaul recommended to avoid unplanned downtime.`
      : status === "MAINTENANCE_DUE"
        ? `Service interval approaching (${hoursSinceService}/${asset.serviceIntervalHours}h). Schedule preventive maintenance within ${predictedDays} days; estimated 90-day operating cost $${forecast90DayCost.toLocaleString()}.`
        : `Asset operating within nominal telemetry envelope (${baseHealth}/100). Next scheduled PM window in ~${predictedDays} days.`;

  return {
    healthScore: baseHealth,
    status,
    predictedNextService: new Date(Date.now() + predictedDays * 86400000),
    forecast90DayCost,
    aiSummary,
  };
}

export async function generateAIPaperwork(params: {
  type: DocumentType;
  job: Job;
  customer: Customer;
  org: Organization;
}) {
  const { type, job, customer, org } = params;
  const typeLabels: Record<DocumentType, string> = {
    QUOTE: "Commercial Quote & Proposal",
    WORK_ORDER: "Field Service Work Order",
    SAFETY_CHECKLIST: "ISO/OSHA Safety & LOTO Checklist",
    SERVICE_CONTRACT: "Master Service Contract",
  };

  if (openai) {
    try {
      const resp = await openai.chat.completions.create({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are VelaOS Corporate Paperwork AI. Generate crisp, enterprise-ready markdown documents. Return strict JSON: { title: string, contentMarkdown: string, keyClauses: string[] }.",
          },
          {
            role: "user",
            content: JSON.stringify({
              documentType: typeLabels[type],
              organization: org.name,
              customer: { name: customer.name, company: customer.company, country: customer.country },
              job: {
                code: job.jobCode,
                title: job.title,
                description: job.description,
                notes: job.notes,
                estimatedValue: job.estimatedValue,
                currency: job.currency,
              },
            }),
          },
        ],
      });
      const parsed = JSON.parse(resp.choices[0]?.message?.content || "{}");
      if (parsed.contentMarkdown) {
        return {
          title: String(parsed.title || `${typeLabels[type]} — ${job.jobCode}`),
          contentMarkdown: String(parsed.contentMarkdown),
          structuredJson: { keyClauses: parsed.keyClauses || [], generatedBy: "openai" },
        };
      }
    } catch {
      // Fallback below
    }
  }

  const formattedVal = formatMoney(job.estimatedValue, job.currency, false);
  const dateStr = new Date().toISOString().split("T")[0];
  const title = `${typeLabels[type]} — ${job.jobCode} (${customer.company})`;

  const templates: Record<DocumentType, string> = {
    QUOTE: `# ${typeLabels.QUOTE}
**Document Ref:** ${job.jobCode}-Q | **Date:** ${dateStr}
**Provider:** ${org.name} (${org.headquarters})
**Client:** ${customer.company} — Attn: ${customer.name} (${customer.country})

## 1. Scope of Services
**${job.title}**
${job.description}

> **Field Notes:** ${job.notes || "Standard enterprise deployment and telemetry calibration included."}

## 2. Commercial Summary
- **Estimated Total:** ${formattedVal}
- **Validity:** 30 days from issue date
- **Payment Terms:** Net 15 via VelaOS Hosted Payment Link (Card, ACH/SEPA, Apple Pay)
- **SLA Guarantee:** 24/7 global operations monitoring & 12-month workmanship warranty`,

    WORK_ORDER: `# ${typeLabels.WORK_ORDER}
**Work Order #:** ${job.jobCode}-WO | **Issued:** ${dateStr}
**Client Site:** ${customer.company} (${customer.country} — ${job.region})

## Assignment Brief
**Task:** ${job.title}
${job.description}

## Execution Checklist
- [ ] Verify site access, permits, and client safety briefing
- [ ] Complete primary service & diagnostics: ${job.notes || "Execute full preventive protocol"}
- [ ] Capture telemetry baseline & upload post-service test readings
- [ ] Obtain client digital e-signature upon completion`,

    SAFETY_CHECKLIST: `# ${typeLabels.SAFETY_CHECKLIST}
**Job Code:** ${job.jobCode} | **Region:** ${job.region} | **Date:** ${dateStr}
**Facility:** ${customer.company}

## Mandatory Pre-Work Safety Verification
- [x] Hazard assessment & regional compliance briefing completed
- [x] Lockout/Tagout (LOTO) isolation verified on all primary power/hydraulic feeds
- [x] PPE inspected (arc-flash, fall-arrest, respiratory as applicable)
- [x] Emergency shutoff & local escalation contacts confirmed
- [ ] Post-service torque, pressure, and thermal sign-off recorded

**Special Site Notes:** ${job.notes || "Follow ISO-45001 global field safety standard."}`,

    SERVICE_CONTRACT: `# ${typeLabels.SERVICE_CONTRACT}
**Agreement #:** ${job.jobCode}-MSA | **Effective Date:** ${dateStr}

This Service Agreement is entered into between **${org.name}** ("Provider") and **${customer.company}** ("Client").

## 1. Deliverables & Performance
Provider shall execute **${job.title}**: ${job.description}

## 2. Compensation & Embedded Settlement
Client agrees to pay **${formattedVal}** upon milestone completion via VelaOS multi-currency invoicing.

## 3. Compliance, Liability & Signatures
Both parties agree to international commercial compliance, confidentiality, and digital execution via VelaOS e-signature.`,
  };

  return {
    title,
    contentMarkdown: templates[type],
    structuredJson: {
      jobCode: job.jobCode,
      estimatedValue: job.estimatedValue,
      currency: job.currency,
      generatedBy: "velaos-structured-engine",
    },
  };
}

export function detectLanguageHeuristic(text: string): string {
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[¿¡]|(\b(hola|gracias|factura|equipo|camiones|puede|confirmar|cuando)\b)/i.test(text)) return "es";
  if (/(\b(bonjour|merci|contrat|facture|semaine|pouvons|votre|nous)\b)/i.test(text)) return "fr";
  if (/(\b(guten|bitte|danke|rechnung|wann|können|ankunftszeit|zertifizierung)\b)/i.test(text)) return "de";
  return "en";
}

export async function translateText(
  text: string,
  targetLang: string,
  sourceLang?: string
): Promise<{ detectedLanguage: string; translatedText: string }> {
  const detected = sourceLang || detectLanguageHeuristic(text);
  if (detected === targetLang) {
    return { detectedLanguage: detected, translatedText: text };
  }

  if (openai) {
    try {
      const targetName = getLanguageMeta(targetLang).name;
      const resp = await openai.chat.completions.create({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `Detect the ISO-639-1 language code of the input and translate it accurately into ${targetName} (${targetLang}) for corporate customer support. Return JSON: { "detectedLanguage": "xx", "translatedText": "..." }.`,
          },
          { role: "user", content: text },
        ],
      });
      const parsed = JSON.parse(resp.choices[0]?.message?.content || "{}");
      if (parsed.translatedText) {
        return {
          detectedLanguage: String(parsed.detectedLanguage || detected),
          translatedText: String(parsed.translatedText),
        };
      }
    } catch {
      // Fallback below
    }
  }

  const targetMeta = getLanguageMeta(targetLang);
  return {
    detectedLanguage: detected,
    translatedText: `[${targetMeta.nativeName} Translation] ${text}`,
  };
}

/**
 * Real-time AI Voice & Chat Customer Concierge.
 * Understands the customer's live jobs, invoices, schedule, and org context,
 * and replies naturally in the customer's native language + English operator copy.
 */
export async function generateCustomerConciergeReply(params: {
  customerMessage: string;
  customer: Customer;
  jobs: Job[];
  invoices: Invoice[];
  org: Organization;
  recentHistory: { sender: string; text: string }[];
  voiceId?: string;
  replyLanguage?: string;
}) {
  const { customerMessage, customer, jobs, invoices, org, recentHistory, voiceId, replyLanguage } = params;
  const detectedLang = detectLanguageHeuristic(customerMessage);
  const customerLang =
    replyLanguage && replyLanguage !== "auto"
      ? replyLanguage
      : detectedLang !== "en"
        ? detectedLang
        : customer.preferredLanguage || "en";
  const langMeta = getLanguageMeta(customerLang);
  const voicePreset = getVoicePreset(voiceId);

  const activeJobsSummary = jobs.map((j) => ({
    code: j.jobCode,
    title: j.title,
    stage: j.stage,
    scheduledDate: j.scheduledDate?.toISOString().split("T")[0],
    estimatedValue: formatMoney(j.estimatedValue, j.currency, false),
  }));

  const invoiceSummary = invoices.map((i) => ({
    number: i.invoiceNumber,
    status: i.status,
    total: formatMoney(i.totalCents, i.currency, true),
    payLink: `/pay/${i.hostedPayToken}`,
  }));

  if (openai) {
    try {
      const resp = await openai.chat.completions.create({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are VelaOS AI Concierge speaking directly with a corporate client of ${org.name}. Adopt this voice persona style: ${voicePreset.promptStyle}. Keep it concise and suitable for spoken voice playback (2-3 sentences max). Use the live job and invoice data provided. Return strict JSON: { "detectedLanguage": "xx", "replyInEnglish": "...", "replyInCustomerLanguage": "..." } where replyInCustomerLanguage is in ${langMeta.name} (${customerLang}).`,
          },
          {
            role: "user",
            content: JSON.stringify({
              customer: { name: customer.name, company: customer.company, preferredLanguage: customerLang },
              activeJobs: activeJobsSummary,
              invoices: invoiceSummary,
              recentHistory: recentHistory.slice(-6),
              latestMessage: customerMessage,
            }),
          },
        ],
      });
      const parsed = JSON.parse(resp.choices[0]?.message?.content || "{}");
      if (parsed.replyInCustomerLanguage) {
        return {
          detectedLanguage: String(parsed.detectedLanguage || customerLang),
          customerLanguage: customerLang,
          replyInEnglish: String(parsed.replyInEnglish || parsed.replyInCustomerLanguage),
          replyInCustomerLanguage: String(parsed.replyInCustomerLanguage),
        };
      }
    } catch {
      // Fallback below
    }
  }

  // Context-aware conversational fallback (natural spoken replies in 6 languages)
  const lower = customerMessage.toLowerCase();
  const primaryJob = jobs[0];
  const openInvoice = invoices.find((i) => i.status !== "PAID") || invoices[0];

  let englishReply = "";
  if (lower.includes("invoice") || lower.includes("pay") || lower.includes("bill") || lower.includes("factura") || lower.includes("facture") || lower.includes("rechnung") || lower.includes("فاتورة") || lower.includes("发票")) {
    englishReply = openInvoice
      ? `Hi ${customer.name}, your invoice ${openInvoice.invoiceNumber} for ${formatMoney(openInvoice.totalCents, openInvoice.currency, true)} is currently ${openInvoice.status}. You can review and pay securely anytime using your VelaOS hosted payment link.`
      : `Hi ${customer.name}, all invoices for ${customer.company} are currently settled. Let me know if you need a new quote or statement.`;
  } else if (lower.includes("schedule") || lower.includes("when") || lower.includes("time") || lower.includes("status") || lower.includes("arrival") || lower.includes("cuando") || lower.includes("quand") || lower.includes("wann") || lower.includes("متى") || lower.includes("几点")) {
    englishReply = primaryJob
      ? `Hello ${customer.name}, your project ${primaryJob.jobCode} (${primaryJob.title}) is currently in ${primaryJob.stage.replace("_", " ")} status${primaryJob.scheduledDate ? ` with a target date of ${primaryJob.scheduledDate.toISOString().split("T")[0]}` : ""}. Our regional operations team is tracking it live and will notify you upon milestone completion.`
      : `Hello ${customer.name}, our global operations desk is ready to schedule your next service window for ${customer.company}. What date works best for your site?`;
  } else {
    englishReply = primaryJob
      ? `Thank you for reaching out, ${customer.name}! I'm the ${org.name} AI Concierge on VelaOS. I see ${primaryJob.jobCode} (${primaryJob.title}) is ${primaryJob.stage.replace("_", " ")}${openInvoice ? ` and invoice ${openInvoice.invoiceNumber} is ${openInvoice.status}` : ""} — how can I assist you right now?`
      : `Welcome ${customer.name}! I'm the ${org.name} AI Concierge on VelaOS. I can help you check job status, schedule technicians, generate quotes, or settle invoices — what would you like to do today?`;
  }

  if (voicePreset.id === "military") {
    englishReply = `Command update for ${customer.name}: ${englishReply} Over.`;
  } else if (voicePreset.id === "southern_sc_woman" || voicePreset.id === "southern_sc_man") {
    englishReply = `Well hey there, ${customer.name} — mighty glad to hear from you. ${englishReply}`;
  } else if (voicePreset.id === "sexy_woman") {
    englishReply = `Hello darling — ${englishReply}`;
  } else if (voicePreset.id === "sexy_man") {
    englishReply = `Good to hear from you, ${customer.name}. ${englishReply}`;
  }

  const localizedGreetings: Record<string, string> = {
    en: englishReply,
    es: `Hola ${customer.name}, soy el asistente de IA de ${org.name} en VelaOS. ${primaryJob ? `Su proyecto ${primaryJob.jobCode} está actualmente en estado ${primaryJob.stage.replace("_", " ")}. ` : ""}${openInvoice ? `La factura ${openInvoice.invoiceNumber} (${formatMoney(openInvoice.totalCents, openInvoice.currency, true)}) está en estado ${openInvoice.status}. ` : ""}¿En qué más podemos ayudarle hoy?`,
    fr: `Bonjour ${customer.name}, je suis l'assistant IA de ${org.name} sur VelaOS. ${primaryJob ? `Votre projet ${primaryJob.jobCode} est actuellement au statut ${primaryJob.stage.replace("_", " ")}. ` : ""}${openInvoice ? `La facture ${openInvoice.invoiceNumber} (${formatMoney(openInvoice.totalCents, openInvoice.currency, true)}) est ${openInvoice.status}. ` : ""}Comment puis-je vous aider aujourd'hui ?`,
    de: `Guten Tag ${customer.name}, ich bin der KI-Assistent von ${org.name} auf VelaOS. ${primaryJob ? `Ihr Projekt ${primaryJob.jobCode} hat derzeit den Status ${primaryJob.stage.replace("_", " ")}. ` : ""}${openInvoice ? `Die Rechnung ${openInvoice.invoiceNumber} (${formatMoney(openInvoice.totalCents, openInvoice.currency, true)}) ist ${openInvoice.status}. ` : ""}Wie kann ich Ihnen weiterhelfen?`,
    ar: `مرحباً ${customer.name}، أنا المساعد الذكي لشركة ${org.name} على منصة VelaOS. ${primaryJob ? `مشروعكم ${primaryJob.jobCode} حالياً في مرحلة ${primaryJob.stage.replace("_", " ")}. ` : ""}${openInvoice ? `الفاتورة ${openInvoice.invoiceNumber} بقيمة ${formatMoney(openInvoice.totalCents, openInvoice.currency, true)} حالتها ${openInvoice.status}. ` : ""}كيف يمكنني مساعدتكم اليوم؟`,
    zh: `您好 ${customer.name}，我是 ${org.name} 的 VelaOS AI 智能顾问。${primaryJob ? `您的项目 ${primaryJob.jobCode} 目前处于 ${primaryJob.stage.replace("_", " ")} 阶段。` : ""}${openInvoice ? `账单 ${openInvoice.invoiceNumber}（${formatMoney(openInvoice.totalCents, openInvoice.currency, true)}）当前状态为 ${openInvoice.status}。` : ""}请问今天有什么可以帮您？`,
  };

  return {
    detectedLanguage: detectedLang,
    customerLanguage: customerLang,
    replyInEnglish: englishReply,
    replyInCustomerLanguage: localizedGreetings[customerLang] || englishReply,
  };
}
