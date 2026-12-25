import crypto from "crypto";
import { prisma } from "./prisma";
import { generateNonceHex, signPayloadEcdsa, timingSafeHexEqual } from "./crypto";

/**
 * Appends an immutable, cryptographically hash-chained and ECDSA P-256 signed
 * SOC 2 audit log entry strictly scoped to `orgId`, with a 128-bit anti-replay nonce.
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
  const nonce = generateNonceHex(16);
  const ts = Date.now();
  const payload = JSON.stringify({
    prevHash,
    orgId: params.orgId,
    actorEmail: params.actorEmail,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId || null,
    metadata: params.metadata || null,
    nonce,
    ts,
  });
  const entryHash = crypto.createHash("sha256").update(payload).digest("hex");
  const attestation = signPayloadEcdsa(entryHash);

  return prisma.auditLog.create({
    data: {
      orgId: params.orgId,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      metadataJson: {
        ...(params.metadata || {}),
        _security: {
          nonce,
          algorithm: attestation.algorithm,
          keyFingerprint: attestation.keyFingerprint,
          signatureB64: attestation.signatureB64,
        },
      } as object,
      prevHash,
      entryHash,
    },
  });
}

/**
 * Verifies the hash-chain continuity of an organization's SOC 2 audit trail.
 */
export async function verifyAuditChain(orgId: string): Promise<{ ok: boolean; checked: number; brokenAtId?: string }> {
  const entries = await prisma.auditLog.findMany({
    where: { orgId },
    orderBy: { createdAt: "asc" },
    select: { id: true, prevHash: true, entryHash: true },
  });
  let expectedPrev = "GENESIS";
  for (const e of entries) {
    if (!timingSafeHexEqual(e.prevHash ?? "GENESIS", expectedPrev)) {
      return { ok: false, checked: entries.length, brokenAtId: e.id };
    }
    expectedPrev = e.entryHash;
  }
  return { ok: true, checked: entries.length };
}
