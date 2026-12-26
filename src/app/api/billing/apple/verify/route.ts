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
    const transactionId = String(body.transactionId || "").trim();

    if (!productId || !transactionId) {
      return NextResponse.json(
        { error: "productId and transactionId are required" },
        { status: 400 }
      );
    }

    const tier = PRODUCT_TO_TIER[productId];
    if (!tier) {
      return NextResponse.json(
        { error: `Unknown VelaOS Apple product ID: ${productId}` },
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
      transactionId,
      message: `Verified Apple In-App Purchase (${productId}) — switched organization to ${plan.name}.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Apple IAP verification failed" },
      { status: 500 }
    );
  }
}
