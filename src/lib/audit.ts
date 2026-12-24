import crypto from "crypto";
import { prisma } from "./prisma";

/**
 * Appends an immutable, cryptographically hash-chained SOC 2 audit log entry
 * strictly scoped to `orgId`.
 */
export async function appendAuditLog(params: {
  orgId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}) {
  const latest = await prisma.auditLog.findFirst({
    where: { orgId: params.orgId },
    orderBy: { createdAt: "desc" },
    select: { entryHash: true },
  });

  const prevHash = latest?.entryHash || "GENESIS";
  const payload = JSON.stringify({
    prevHash,
    orgId: params.orgId,
    actorEmail: params.actorEmail,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId || null,
    metadata: params.metadata || null,
    ts: Date.now(),
  });
  const entryHash = crypto.createHash("sha256").update(payload).digest("hex");

  return prisma.auditLog.create({
    data: {
      orgId: params.orgId,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      metadataJson: (params.metadata || {}) as object,
      prevHash,
      entryHash,
    },
  });
}
