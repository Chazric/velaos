import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { OnboardingStatus, PayType, Role, TimeLogStatus, WorkerType } from "@prisma/client";

export async function GET() {
  try {
    const { orgId, org } = await getSessionContext();
    const [memberships, timeLogs, jobs] = await Promise.all([
      prisma.membership.findMany({
        where: { orgId },
        include: { user: true, assignedJobs: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.timeLog.findMany({
        where: { orgId },
        include: { membership: { include: { user: true } }, job: true },
        orderBy: { workDate: "desc" },
      }),
      prisma.job.findMany({ where: { orgId }, select: { id: true, jobCode: true, title: true } }),
    ]);

    return NextResponse.json({
      memberships,
      timeLogs,
      jobs,
      seatLimit: org.seatLimit,
      seatsUsed: memberships.length,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Workforce fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org } = await getSessionContext();
    const body = await req.json();

    if (body.action === "log_time") {
      const log = await prisma.timeLog.create({
        data: {
          orgId,
          membershipId: String(body.membershipId),
          jobId: body.jobId ? String(body.jobId) : null,
          workDate: body.workDate ? new Date(body.workDate) : new Date(),
          hours: Number(body.hours) || 8,
          notes: body.notes ? String(body.notes) : null,
          status: TimeLogStatus.PENDING,
        },
        include: { membership: { include: { user: true } }, job: true },
      });
      return NextResponse.json({ timeLog: log }, { status: 201 });
    }

    const currentCount = await prisma.membership.count({ where: { orgId } });
    if (currentCount >= org.seatLimit) {
      return NextResponse.json(
        { error: `Seat limit reached (${org.seatLimit} seats on ${org.planTier}). Upgrade in Finance & Billing.` },
        { status: 403 }
      );
    }

    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    if (!email || !name) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
    }

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash: await bcrypt.hash("VelaOS2026!", 10),
        },
      });
    }

    const membership = await prisma.membership.create({
      data: {
        orgId,
        userId: user.id,
        role: (body.role as Role) || Role.CONTRACTOR,
        title: String(body.title || "Field Specialist"),
        workerType: (body.workerType as WorkerType) || WorkerType.CONTRACTOR_1099,
        payType: (body.payType as PayType) || PayType.HOURLY,
        payRate: Number(body.payRate) || 95,
        currency: String(body.currency || "USD"),
        region: String(body.region || "North America"),
        country: String(body.country || "United States"),
        onboardingStatus: OnboardingStatus.PENDING,
        taxFormStatus: body.workerType === "W2_EMPLOYEE" ? "W-2 Pending" : "W-8BEN / W-9 Pending",
        idExpiresAt: new Date(Date.now() + 365 * 86400000),
        insuranceExpiresAt: new Date(Date.now() + 180 * 86400000),
      },
      include: { user: true },
    });

    return NextResponse.json({ membership }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create team member" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    if (body.action === "review_timelog" && body.timeLogId) {
      const status = body.status === "APPROVED" ? TimeLogStatus.APPROVED : TimeLogStatus.REJECTED;
      const updated = await prisma.timeLog.updateMany({
        where: { id: String(body.timeLogId), orgId },
        data: { status, approvedAt: status === "APPROVED" ? new Date() : null },
      });
      return NextResponse.json({ updated: updated.count, status });
    }

    if (body.action === "verify_onboarding" && body.membershipId) {
      const updated = await prisma.membership.updateMany({
        where: { id: String(body.membershipId), orgId },
        data: {
          onboardingStatus: OnboardingStatus.VERIFIED,
          taxFormStatus: "Verified & Compliant",
        },
      });
      return NextResponse.json({ updated: updated.count });
    }

    return NextResponse.json({ error: "Unsupported patch action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update failed" },
      { status: 500 }
    );
  }
}
