import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { PLAN_CATALOG } from "@/lib/plans";
import { createSubscriptionSession, isStripeConfigured } from "@/lib/stripe";
import { PlanTier } from "@prisma/client";

export async function GET() {
  try {
    const { orgId, org } = await getSessionContext();
    const [seatsUsed, ledgers, invoices] = await Promise.all([
      prisma.membership.count({ where: { orgId } }),
      prisma.transactionLedger.findMany({
        where: { orgId },
        include: { invoice: { include: { customer: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.findMany({ where: { orgId } }),
    ]);

    const monthlyVolumeCents = ledgers.reduce((s, l) => s + l.grossAmountCents, 0);
    const totalPlatformFeesCents = ledgers.reduce((s, l) => s + l.applicationFeeCents, 0);
    const totalNetMerchantCents = ledgers.reduce((s, l) => s + l.netMerchantCents, 0);

    return NextResponse.json({
      organization: org,
      currentPlan: PLAN_CATALOG[org.planTier],
      plans: Object.values(PLAN_CATALOG),
      seatsUsed,
      monthlyVolumeCents,
      totalPlatformFeesCents,
      totalNetMerchantCents,
      totalInvoices: invoices.length,
      ledgers,
      stripeConfigured: isStripeConfigured,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Billing fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    if (body.action === "onboard_connect") {
      const updated = await prisma.organization.update({
        where: { id: orgId },
        data: {
          stripeConnectAccountId: `acct_connect_${orgId.slice(-8)}`,
          stripeConnectOnboarded: true,
        },
      });
      return NextResponse.json({ ok: true, organization: updated });
    }

    const tier = body.planTier as PlanTier;
    if (!tier || !PLAN_CATALOG[tier]) {
      return NextResponse.json({ error: "Invalid planTier" }, { status: 400 });
    }

    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const result = await createSubscriptionSession({
      orgId,
      tier,
      billingCycle: body.billingCycle === "annual" ? "annual" : "monthly",
      appUrl: origin,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Subscription update failed" },
      { status: 500 }
    );
  }
}
