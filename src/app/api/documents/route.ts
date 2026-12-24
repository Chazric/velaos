import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { generateAIPaperwork } from "@/lib/ai";
import { DocumentStatus, DocumentType } from "@prisma/client";

export async function GET() {
  try {
    const { orgId } = await getSessionContext();
    const [documents, jobs] = await Promise.all([
      prisma.document.findMany({
        where: { orgId },
        include: { job: { include: { customer: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.job.findMany({
        where: { orgId },
        include: { customer: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({ documents, jobs });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Documents fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org } = await getSessionContext();
    const body = await req.json();

    const jobId = String(body.jobId || "");
    const type = (body.type as DocumentType) || DocumentType.QUOTE;

    const job = await prisma.job.findFirst({
      where: { id: jobId, orgId },
      include: { customer: true },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const generated = await generateAIPaperwork({
      type,
      job,
      customer: job.customer,
      org,
    });

    const doc = await prisma.document.create({
      data: {
        orgId,
        jobId: job.id,
        type,
        title: generated.title,
        contentMarkdown: generated.contentMarkdown,
        structuredJson: generated.structuredJson,
        status: DocumentStatus.DRAFT,
      },
      include: { job: { include: { customer: true } } },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI paperwork generation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    if (!body.documentId || !body.signedBy) {
      return NextResponse.json({ error: "documentId and signedBy are required" }, { status: 400 });
    }

    const updated = await prisma.document.updateMany({
      where: { id: String(body.documentId), orgId },
      data: {
        status: DocumentStatus.SIGNED,
        signedBy: String(body.signedBy),
        signatureDataUrl: body.signatureDataUrl ? String(body.signatureDataUrl) : null,
        signedAt: new Date(),
      },
    });

    return NextResponse.json({ updated: updated.count });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Signature save failed" },
      { status: 500 }
    );
  }
}
