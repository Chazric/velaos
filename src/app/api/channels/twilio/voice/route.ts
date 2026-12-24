import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateCustomerConciergeReply, translateText } from "@/lib/ai";
import { getLanguageMeta } from "@/lib/plans";
import { MessageSender } from "@prisma/client";

function escapeXml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Twilio Voice Webhook (`POST /api/channels/twilio/voice`).
 * Accepts Twilio form-encoded callbacks (`SpeechResult`, `From`, `To`, `CallSid`) OR JSON from the simulator.
 * Returns TwiML `<Response><Gather input="speech"><Say>...</Say></Gather></Response>` so global callers
 * can have real-time spoken conversations with VelaOS AI Concierge in their native language.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let speechResult = "";
    let fromNumber = "";
    let customerId = "";
    let wantsJson = req.headers.get("accept")?.includes("application/json") || false;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      speechResult = String(body.SpeechResult || body.text || "").trim();
      fromNumber = String(body.From || "").trim();
      customerId = String(body.customerId || "").trim();
      wantsJson = true;
    } else {
      const form = await req.formData();
      speechResult = String(form.get("SpeechResult") || "").trim();
      fromNumber = String(form.get("From") || "").trim();
    }

    const org = await prisma.organization.findFirstOrThrow({ orderBy: { createdAt: "asc" } });

    const customer = customerId
      ? await prisma.customer.findFirst({
          where: { id: customerId, orgId: org.id },
          include: { jobs: true, invoices: true },
        })
      : await prisma.customer.findFirst({
          where: {
            orgId: org.id,
            ...(fromNumber ? { phone: { contains: fromNumber.slice(-7) } } : {}),
          },
          include: { jobs: true, invoices: true },
        }) ||
        (await prisma.customer.findFirst({
          where: { orgId: org.id },
          include: { jobs: true, invoices: true },
        }));

    if (!customer) {
      const fallbackXml = `<?xml version="1.0" encoding="UTF-8"?><Response><Say>Welcome to VelaOS Global Operations. Please call back shortly.</Say></Response>`;
      return new NextResponse(fallbackXml, { headers: { "Content-Type": "text/xml" } });
    }

    const langMeta = getLanguageMeta(customer.preferredLanguage);

    // Initial greeting if caller just connected (no SpeechResult yet)
    if (!speechResult) {
      const greeting = `Welcome to ${org.name} powered by VelaOS AI. How can I assist you today?`;
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="/api/channels/twilio/voice" method="POST" speechTimeout="auto" language="${langMeta.speechLocale}">
    <Say language="${langMeta.speechLocale}">${escapeXml(greeting)}</Say>
  </Gather>
</Response>`;
      return wantsJson
        ? NextResponse.json({ twiml, reply: greeting, language: customer.preferredLanguage })
        : new NextResponse(twiml, { headers: { "Content-Type": "text/xml" } });
    }

    const inbound = await translateText(speechResult, "en");
    await prisma.message.create({
      data: {
        orgId: org.id,
        customerId: customer.id,
        jobId: customer.jobs[0]?.id || null,
        senderType: MessageSender.CUSTOMER,
        senderName: `${customer.name} (Twilio Voice)`,
        originalLanguage: inbound.detectedLanguage,
        originalText: speechResult,
        translatedLanguage: "en",
        translatedText: inbound.translatedText,
      },
    });

    const aiResp = await generateCustomerConciergeReply({
      customerMessage: speechResult,
      customer,
      jobs: customer.jobs,
      invoices: customer.invoices,
      org,
      recentHistory: [],
    });

    await prisma.message.create({
      data: {
        orgId: org.id,
        customerId: customer.id,
        jobId: customer.jobs[0]?.id || null,
        senderType: MessageSender.AI_AGENT,
        senderName: "VelaOS AI Voice (Twilio)",
        originalLanguage: "en",
        originalText: aiResp.replyInEnglish,
        translatedLanguage: aiResp.customerLanguage,
        translatedText: aiResp.replyInCustomerLanguage,
      },
    });

    const replyLangMeta = getLanguageMeta(aiResp.customerLanguage);
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="/api/channels/twilio/voice" method="POST" speechTimeout="auto" language="${replyLangMeta.speechLocale}">
    <Say language="${replyLangMeta.speechLocale}">${escapeXml(aiResp.replyInCustomerLanguage)}</Say>
  </Gather>
</Response>`;

    if (wantsJson) {
      return NextResponse.json({
        ok: true,
        channel: "twilio_voice",
        customer: { name: customer.name, company: customer.company },
        detectedLanguage: aiResp.detectedLanguage,
        replyLanguage: aiResp.customerLanguage,
        replyInCustomerLanguage: aiResp.replyInCustomerLanguage,
        replyInEnglish: aiResp.replyInEnglish,
        twiml,
      });
    }

    return new NextResponse(twiml, { headers: { "Content-Type": "text/xml" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Twilio Voice webhook error" },
      { status: 500 }
    );
  }
}
