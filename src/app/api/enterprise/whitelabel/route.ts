import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { appendAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const { org } = await getSessionContext();
    return NextResponse.json({
      whiteLabel: {
        brandName: org.brandName || "VelaOS",
        customDomain: org.customDomain || "ops.apexglobal.io",
        primaryColor: org.primaryColor || "#00E5FF",
        secondaryColor: org.secondaryColor || "#A855F7",
        logoUrl: org.logoUrl || "",
      },
      organizationName: org.name,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "White-label fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, user, membership } = await getSessionContext();
    const body = await req.json();

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        brandName: body.brandName ? String(body.brandName).trim() : null,
        customDomain: body.customDomain ? String(body.customDomain).trim().toLowerCase() : null,
        primaryColor: String(body.primaryColor || "#00E5FF"),
        secondaryColor: String(body.secondaryColor || "#A855F7"),
        logoUrl: body.logoUrl ? String(body.logoUrl).trim() : null,
      },
    });

    await appendAuditLog({
      orgId,
      actorEmail: user.email,
      actorRole: membership.role,
      action: "WHITELABEL_UPDATED",
      resourceType: "Organization",
      resourceId: orgId,
      metadata: {
        brandName: updated.brandName,
        customDomain: updated.customDomain,
        primaryColor: updated.primaryColor,
      },
    });

    return NextResponse.json({ ok: true, organization: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "White-label update failed" },
      { status: 500 }
    );
  }
}
