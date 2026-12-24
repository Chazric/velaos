import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { JobStage } from "@prisma/client";

export async function GET() {
  try {
    const { orgId } = await getSessionContext();
    const [jobs, customers, memberships, assets] = await Promise.all([
      prisma.job.findMany({
        where: { orgId },
        include: {
          customer: true,
          assignedMembership: { include: { user: true } },
          asset: true,
          documents: true,
          invoices: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.customer.findMany({ where: { orgId }, orderBy: { company: "asc" } }),
      prisma.membership.findMany({ where: { orgId }, include: { user: true } }),
      prisma.asset.findMany({ where: { orgId }, select: { id: true, name: true, serialNumber: true, region: true } }),
    ]);

    return NextResponse.json({ jobs, customers, memberships, assets });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Jobs fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    const count = await prisma.job.count({ where: { orgId } });
    const jobCode = `VLA-${1041 + count}`;

    const job = await prisma.job.create({
      data: {
        orgId,
        jobCode,
        title: String(body.title || "Enterprise Service Job"),
        description: String(body.description || "Global field service deployment"),
        stage: (body.stage as JobStage) || JobStage.LEAD,
        region: String(body.region || "North America"),
        scheduledDate: body.scheduledDate ? new Date(body.scheduledDate) : new Date(Date.now() + 7 * 86400000),
        estimatedValue: Number(body.estimatedValue) || 15000,
        currency: String(body.currency || "USD"),
        notes: body.notes ? String(body.notes) : null,
        customerId: String(body.customerId),
        assignedMembershipId: body.assignedMembershipId ? String(body.assignedMembershipId) : null,
        assetId: body.assetId ? String(body.assetId) : null,
      },
      include: {
        customer: true,
        assignedMembership: { include: { user: true } },
        asset: true,
      },
    });

    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Job creation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    if (!body.jobId || !body.stage) {
      return NextResponse.json({ error: "jobId and stage are required" }, { status: 400 });
    }

    const stage = body.stage as JobStage;
    const updated = await prisma.job.updateMany({
      where: { id: String(body.jobId), orgId },
      data: {
        stage,
        completedDate: stage === "COMPLETED" ? new Date() : undefined,
      },
    });

    return NextResponse.json({ updated: updated.count, stage });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Stage update failed" },
      { status: 500 }
    );
  }
}
