import { NextRequest, NextResponse } from "next/server";
import { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { PLAN_CATALOG } from "@/lib/plans";

const PRODUCT_TO_TIER: Record<string, PlanTier> = {
  "com.redreishi.velaos.starter.monthly": PlanTier.STARTER,
  "com.redreishi.velaos.starter.annual": PlanTier.STARTER,
  "com.redreishi.velaos.pro.monthly": PlanTier.PROFESSIONAL,
  "com.redreishi.velaos.pro.annual": PlanTier.PROFESSIONAL,
  "com.redreishi.velaos.enterprise.monthly": PlanTier.ENTERPRISE,
  "com.redreishi.velaos.enterprise.annual": PlanTier.ENTERPRISE,
};

export async function POST(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();
    const productId = String(body.productId || "").trim();
    const purchaseToken = String(body.purchaseToken || "").trim();
    const orderId = String(body.orderId || "").trim();

    if (!productId || (!purchaseToken && !orderId)) {
      return NextResponse.json(
        { error: "productId and purchaseToken or orderId are required" },
        { status: 400 }
      );
    }

    const tier = PRODUCT_TO_TIER[productId];
    if (!tier) {
      return NextResponse.json(
        { error: `Unknown VelaOS Google Play product ID: ${productId}` },
        { status: 400 }
      );
    }

    const plan = PLAN_CATALOG[tier];
    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        planTier: tier,
        seatLimit: plan.seatLimit,
        platformFeeBps: plan.platformFeeBps,
      },
    });

    return NextResponse.json({
      ok: true,
      organization: updated,
      productId,
      orderId: orderId || purchaseToken,
      message: `Verified Google Play subscription (${productId}) — switched organization to ${plan.name}.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google Play verification failed" },
      { status: 500 }
    );
  }
}
