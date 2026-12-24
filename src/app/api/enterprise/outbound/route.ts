import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { appendAuditLog } from "@/lib/audit";
import { formatMoney } from "@/lib/plans";
import { MessageSender } from "@prisma/client";

export async function GET() {
  try {
    const { orgId } = await getSessionContext();
    const [criticalAssets, openInvoices, contracts, campaigns] = await Promise.all([
      prisma.asset.findMany({
        where: { orgId, healthScore: { lt: 65 } },
        include: { jobs: { include: { customer: true }, take: 1 } },
        orderBy: { healthScore: "asc" },
      }),
      prisma.invoice.findMany({
        where: { orgId, status: { not: "PAID" } },
        include: { customer: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.document.findMany({
        where: { orgId, type: "SERVICE_CONTRACT" },
        include: { job: { include: { customer: true } } },
        take: 5,
      }),
      prisma.outboundCampaign.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const opportunities = [
      ...criticalAssets.map((a) => ({
        id: `asset_${a.id}`,
        triggerType: "CRITICAL_ASSET",
        label: `Asset Health ${a.healthScore}/100 — ${a.name}`,
        customerId: a.jobs[0]?.customer.id || null,
        targetName: a.jobs[0]?.customer.name || "Regional Plant Manager",
        targetCompany: a.jobs[0]?.customer.company || a.location,
        targetLanguage: a.jobs[0]?.customer.preferredLanguage || "en",
        estimatedImpact: `$${a.forecast90DayCost.toLocaleString()} downtime prevented`,
      })),
      ...openInvoices.map((inv) => ({
        id: `inv_${inv.id}`,
        triggerType: "OVERDUE_INVOICE",
        label: `Open Invoice ${inv.invoiceNumber} (${formatMoney(inv.totalCents, inv.currency)})`,
        customerId: inv.customer.id,
        targetName: inv.customer.name,
        targetCompany: inv.customer.company,
        targetLanguage: inv.customer.preferredLanguage,
        estimatedImpact: `${formatMoney(inv.totalCents, inv.currency)} cash collected`,
      })),
      ...contracts.map((doc) => ({
        id: `doc_${doc.id}`,
        triggerType: "CONTRACT_RENEWAL",
        label: `Annual Renewal Opportunity — ${doc.title}`,
        customerId: doc.job.customer.id,
        targetName: doc.job.customer.name,
        targetCompany: doc.job.customer.company,
        targetLanguage: doc.job.customer.preferredLanguage,
        estimatedImpact: "12-month enterprise retainer locked",
      })),
    ];

    return NextResponse.json({ opportunities, campaigns });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Outbound AI fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org, user, membership } = await getSessionContext();
    const body = await req.json();

    const triggerType = String(body.triggerType || "CRITICAL_ASSET");
    const channel = body.channel === "WHATSAPP" ? "WHATSAPP" : "VOICE";
    const targetName = String(body.targetName || "Client Executive");
    const targetCompany = String(body.targetCompany || "Enterprise Client");
    const targetLanguage = String(body.targetLanguage || "en");
    const label = String(body.label || "Operations Update");
    const estimatedImpact = String(body.estimatedImpact || "Revenue protected");

    const scriptEnglish =
      triggerType === "CRITICAL_ASSET"
        ? `Hello ${targetName}, this is the ${org.name} AI Operations Concierge on VelaOS. Our predictive sensors detected an early service alert on ${label}. Would you like me to dispatch our certified regional engineer tomorrow morning to prevent downtime?`
        : triggerType === "OVERDUE_INVOICE"
          ? `Hello ${targetName}, this is ${org.name} via VelaOS. Just a quick courtesy reminder regarding ${label}. I can text you the instant 1-click Stripe Connect payment link right now if helpful.`
          : `Hello ${targetName}, this is ${org.name} on VelaOS. Your ${label} is approaching its renewal window. Locking in an annual renewal today guarantees priority 4-hour SLA coverage and a 10% loyalty discount.`;

    const localizedByLang: Record<string, string> = {
      en: scriptEnglish,
      es: `Hola ${targetName}, le llama el asistente de IA de ${org.name} en VelaOS respecto a ${label}. ¿Desea que confirmemos su ventana de servicio o le enviemos el enlace directo ahora mismo?`,
      fr: `Bonjour ${targetName}, ici l'assistant IA de ${org.name} sur VelaOS au sujet de ${label}. Souhaitez-vous que nous planifiions l'intervention ou vous envoyions le lien direct dès maintenant ?`,
      de: `Guten Tag ${targetName}, hier ist der KI-Assistent von ${org.name} auf VelaOS bezüglich ${label}. Sollen wir den Servicetermin oder den direkten Zahlungslink sofort für Sie auslösen?`,
      ar: `مرحباً ${targetName}، يتحدث إليكم المساعد الذكي لشركة ${org.name} عبر VelaOS بخصوص ${label}. هل ترغبون في تأكيد موعد الصيانة أو استلام رابط الدفع المباشر الآن؟`,
      zh: `您好 ${targetName}，这里是 ${org.name} 的 VelaOS AI 主动服务顾问，致电通知您关于 ${label}。需要我立即为您安排工程师上门或发送一键支付链接吗？`,
    };

    const scriptLocalized = localizedByLang[targetLanguage] || scriptEnglish;

    const campaign = await prisma.outboundCampaign.create({
      data: {
        orgId,
        triggerType,
        channel,
        targetName,
        targetCompany,
        targetLanguage,
        scriptLocalized,
        scriptEnglish,
        status: "DISPATCHED",
        estimatedImpact,
      },
    });

    if (body.customerId) {
      await prisma.message.create({
        data: {
          orgId,
          customerId: String(body.customerId),
          senderType: MessageSender.AI_AGENT,
          senderName: `VelaOS Proactive AI (${channel})`,
          originalLanguage: "en",
          originalText: scriptEnglish,
          translatedLanguage: targetLanguage,
          translatedText: scriptLocalized,
        },
      });
    }

    await appendAuditLog({
      orgId,
      actorEmail: user.email,
      actorRole: membership.role,
      action: `PROACTIVE_OUTBOUND_${channel}`,
      resourceType: "OutboundCampaign",
      resourceId: campaign.id,
      metadata: { triggerType, targetCompany, targetLanguage },
    });

    return NextResponse.json({ ok: true, campaign }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Outbound dispatch failed" },
      { status: 500 }
    );
  }
}
