import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { generateCustomerConciergeReply, translateText } from "@/lib/ai";
import { MessageSender } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const customerId = req.nextUrl.searchParams.get("customerId");

    const [customers, messages] = await Promise.all([
      prisma.customer.findMany({
        where: { orgId },
        include: {
          jobs: { orderBy: { createdAt: "desc" }, take: 3 },
          invoices: { orderBy: { createdAt: "desc" }, take: 3 },
          _count: { select: { messages: true } },
        },
        orderBy: { company: "asc" },
      }),
      prisma.message.findMany({
        where: { orgId, ...(customerId ? { customerId } : {}) },
        include: { customer: true, job: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return NextResponse.json({ customers, messages });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Messages fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org, user } = await getSessionContext();
    const body = await req.json();

    const customerId = String(body.customerId || "");
    const text = String(body.text || "").trim();
    const senderMode = String(body.senderMode || "OPERATOR"); // OPERATOR | CUSTOMER | CUSTOMER_TO_AI
    const voiceId = body.voiceId ? String(body.voiceId) : undefined;
    const replyLanguage = body.replyLanguage ? String(body.replyLanguage) : undefined;

    if (!customerId || !text) {
      return NextResponse.json({ error: "customerId and text are required" }, { status: 400 });
    }

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, orgId },
      include: {
        jobs: { orderBy: { createdAt: "desc" } },
        invoices: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    // 1. Operator sends reply -> auto-translate to customer's preferred language
    if (senderMode === "OPERATOR") {
      const translated = await translateText(text, customer.preferredLanguage, "en");
      const msg = await prisma.message.create({
        data: {
          orgId,
          customerId: customer.id,
          jobId: customer.jobs[0]?.id || null,
          senderType: MessageSender.OPERATOR,
          senderName: user.name,
          originalLanguage: "en",
          originalText: text,
          translatedLanguage: customer.preferredLanguage,
          translatedText: translated.translatedText,
        },
        include: { customer: true, job: true },
      });
      return NextResponse.json({ message: msg }, { status: 201 });
    }

    // 2. Customer speaks/writes -> auto-detect language, translate to English, and optionally trigger AI Voice & Chat Concierge reply
    const inboundTranslation = await translateText(text, "en");
    const customerMsg = await prisma.message.create({
      data: {
        orgId,
        customerId: customer.id,
        jobId: customer.jobs[0]?.id || null,
        senderType: MessageSender.CUSTOMER,
        senderName: customer.name,
        originalLanguage: inboundTranslation.detectedLanguage,
        originalText: text,
        translatedLanguage: "en",
        translatedText: inboundTranslation.translatedText,
      },
      include: { customer: true, job: true },
    });

    if (senderMode === "CUSTOMER_TO_AI") {
      const recent = await prisma.message.findMany({
        where: { orgId, customerId: customer.id },
        orderBy: { createdAt: "desc" },
        take: 6,
      });

      const aiResp = await generateCustomerConciergeReply({
        customerMessage: text,
        customer,
        jobs: customer.jobs,
        invoices: customer.invoices,
        org,
        voiceId,
        replyLanguage,
        recentHistory: recent.reverse().map((m) => ({
          sender: m.senderType,
          text: m.originalText,
        })),
      });

      const aiMsg = await prisma.message.create({
        data: {
          orgId,
          customerId: customer.id,
          jobId: customer.jobs[0]?.id || null,
          senderType: MessageSender.AI_AGENT,
          senderName: "VelaOS AI Concierge",
          originalLanguage: "en",
          originalText: aiResp.replyInEnglish,
          translatedLanguage: aiResp.customerLanguage,
          translatedText: aiResp.replyInCustomerLanguage,
        },
        include: { customer: true, job: true },
      });

      return NextResponse.json(
        {
          customerMessage: customerMsg,
          aiReply: aiMsg,
          speechText: aiResp.replyInCustomerLanguage,
          speechLang: aiResp.customerLanguage,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ message: customerMsg }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Messaging failed" },
      { status: 500 }
    );
  }
}
