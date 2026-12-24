import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { ALL_TAX_PROFILES, generateW8BenCertificateMarkdown } from "@/lib/tax";

export async function GET() {
  try {
    const { orgId, org } = await getSessionContext();
    const [customers, contractors, invoices] = await Promise.all([
      prisma.customer.findMany({ where: { orgId }, orderBy: { country: "asc" } }),
      prisma.membership.findMany({
        where: { orgId, workerType: { not: "W2_EMPLOYEE" } },
        include: { user: true },
        orderBy: { country: "asc" },
      }),
      prisma.invoice.findMany({
        where: { orgId },
        include: { customer: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      organization: org,
      taxProfiles: ALL_TAX_PROFILES,
      customers,
      contractors,
      invoices,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Compliance fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org } = await getSessionContext();
    const body = await req.json();

    if (body.action === "toggle_stripe_tax") {
      const updated = await prisma.organization.update({
        where: { id: orgId },
        data: { stripeTaxEnabled: !org.stripeTaxEnabled },
      });
      return NextResponse.json({ ok: true, stripeTaxEnabled: updated.stripeTaxEnabled });
    }

    if (body.action === "generate_w8ben" && body.membershipId) {
      const member = await prisma.membership.findFirst({
        where: { id: String(body.membershipId), orgId },
        include: { user: true },
      });
      if (!member) {
        return NextResponse.json({ error: "Contractor not found" }, { status: 404 });
      }
      const markdown = generateW8BenCertificateMarkdown({
        contractorName: member.user.name,
        country: member.country,
        title: member.title,
        orgName: org.name,
        taxFormStatus: member.taxFormStatus,
      });
      return NextResponse.json({ ok: true, contractor: member.user.name, markdown });
    }

    return NextResponse.json({ error: "Unsupported compliance action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Compliance action failed" },
      { status: 500 }
    );
  }
}
