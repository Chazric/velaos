import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateCustomerConciergeReply, translateText } from "@/lib/ai";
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
 * Twilio WhatsApp Business Webhook (`POST /api/channels/twilio/whatsapp`).
 * Accepts Twilio WhatsApp form-encoded callbacks (`Body`, `From`, `ProfileName`) OR JSON from the simulator.
 * Persists multilingual messages and replies via TwiML `<Response><Message>...</Message></Response>`.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let bodyText = "";
    let fromWhatsApp = "";
    let customerId = "";
    let wantsJson = req.headers.get("accept")?.includes("application/json") || false;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      bodyText = String(body.Body || body.text || "").trim();
      fromWhatsApp = String(body.From || "").trim();
      customerId = String(body.customerId || "").trim();
      wantsJson = true;
    } else {
      const form = await req.formData();
      bodyText = String(form.get("Body") || "").trim();
      fromWhatsApp = String(form.get("From") || "").trim();
    }

    if (!bodyText) {
      return NextResponse.json({ error: "Message Body is required" }, { status: 400 });
    }

    const org = await prisma.organization.findFirstOrThrow({ orderBy: { createdAt: "asc" } });
    const cleanedPhone = fromWhatsApp.replace("whatsapp:", "");

    const customer = customerId
      ? await prisma.customer.findFirst({
          where: { id: customerId, orgId: org.id },
          include: { jobs: true, invoices: true },
        })
      : await prisma.customer.findFirst({
          where: {
            orgId: org.id,
            ...(cleanedPhone ? { phone: { contains: cleanedPhone.slice(-7) } } : {}),
          },
          include: { jobs: true, invoices: true },
        }) ||
        (await prisma.customer.findFirst({
          where: { orgId: org.id },
          include: { jobs: true, invoices: true },
        }));

    if (!customer) {
      return NextResponse.json({ error: "No customer found for tenant" }, { status: 404 });
    }

    const inbound = await translateText(bodyText, "en");
    await prisma.message.create({
      data: {
        orgId: org.id,
        customerId: customer.id,
        jobId: customer.jobs[0]?.id || null,
        senderType: MessageSender.CUSTOMER,
        senderName: `${customer.name} (WhatsApp)`,
        originalLanguage: inbound.detectedLanguage,
        originalText: bodyText,
        translatedLanguage: "en",
        translatedText: inbound.translatedText,
      },
    });

    const aiResp = await generateCustomerConciergeReply({
      customerMessage: bodyText,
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
        senderName: "VelaOS AI (WhatsApp Business)",
        originalLanguage: "en",
        originalText: aiResp.replyInEnglish,
        translatedLanguage: aiResp.customerLanguage,
        translatedText: aiResp.replyInCustomerLanguage,
      },
    });

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(aiResp.replyInCustomerLanguage)}</Message>
</Response>`;

    if (wantsJson) {
      return NextResponse.json({
        ok: true,
        channel: "twilio_whatsapp",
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
      { error: error instanceof Error ? error.message : "Twilio WhatsApp webhook error" },
      { status: 500 }
    );
  }
}
