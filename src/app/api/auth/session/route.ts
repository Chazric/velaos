import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionContext, setSessionCookie } from "@/lib/auth";
import { PLAN_CATALOG } from "@/lib/plans";
import { PlanTier } from "@prisma/client";

export async function GET() {
  try {
    const ctx = await getSessionContext();
    const userMemberships = await prisma.membership.findMany({
      where: { userId: ctx.user.id },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      user: {
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        preferredLocale: ctx.user.preferredLocale,
      },
      organization: ctx.org,
      membership: {
        id: ctx.membership.id,
        role: ctx.membership.role,
        title: ctx.membership.title,
      },
      availableOrganizations: userMemberships.map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        planTier: m.organization.planTier,
        role: m.role,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load session" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Switch active organization (strict tenant isolation check)
    if (body.action === "switch_org" && body.orgId) {
      const ctx = await getSessionContext();
      const target = await prisma.membership.findUnique({
        where: { orgId_userId: { orgId: String(body.orgId), userId: ctx.user.id } },
        include: { organization: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Access denied for organization" }, { status: 403 });
      }
      await setSessionCookie({ userId: ctx.user.id, orgId: target.orgId, role: target.role });
      return NextResponse.json({ ok: true, organization: target.organization });
    }

    // Create new organization + owner membership on signup
    if (body.action === "create_org") {
      const ctx = await getSessionContext();
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ error: "Organization name is required" }, { status: 400 });
      }
      const tier: PlanTier = body.planTier && PLAN_CATALOG[body.planTier as PlanTier] ? body.planTier : "STARTER";
      const plan = PLAN_CATALOG[tier];
      const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;

      let ownerUserId = ctx.user.id;
      if (body.ownerEmail && body.ownerName && body.ownerEmail !== ctx.user.email) {
        const existingUser = await prisma.user.findUnique({ where: { email: String(body.ownerEmail) } });
        if (existingUser) {
          ownerUserId = existingUser.id;
        } else {
          const newUser = await prisma.user.create({
            data: {
              email: String(body.ownerEmail),
              name: String(body.ownerName),
              passwordHash: await bcrypt.hash(String(body.password || "VelaOS2026!"), 10),
            },
          });
          ownerUserId = newUser.id;
        }
      }

      const org = await prisma.organization.create({
        data: {
          name,
          slug,
          industry: String(body.industry || "Global Enterprise Services"),
          headquarters: String(body.headquarters || "New York, USA"),
          defaultCurrency: String(body.defaultCurrency || "USD"),
          planTier: tier,
          seatLimit: plan.seatLimit,
          platformFeeBps: plan.platformFeeBps,
        },
      });

      const membership = await prisma.membership.create({
        data: {
          orgId: org.id,
          userId: ownerUserId,
          role: "OWNER",
          title: "Organization Owner",
          workerType: "W2_EMPLOYEE",
          payType: "FLAT_RATE",
          payRate: 12000,
          currency: org.defaultCurrency,
        },
      });

      await setSessionCookie({ userId: ownerUserId, orgId: org.id, role: membership.role });
      return NextResponse.json({ ok: true, organization: org }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Auth error" },
      { status: 500 }
    );
  }
}
