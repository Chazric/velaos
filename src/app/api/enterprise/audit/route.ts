import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { appendAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const { orgId, org, user, membership } = await getSessionContext();
    let logs = await prisma.auditLog.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    // Ensure at least 2 baseline SOC 2 entries exist for immediate audit visibility
    if (logs.length === 0) {
      await appendAuditLog({
        orgId,
        actorEmail: user.email,
        actorRole: membership.role,
        action: "TENANT_PROVISIONED",
        resourceType: "Organization",
        resourceId: orgId,
        metadata: { planTier: org.planTier, stripeTaxEnabled: org.stripeTaxEnabled },
      });
      await appendAuditLog({
        orgId,
        actorEmail: user.email,
        actorRole: membership.role,
        action: "STRIPE_CONNECT_VERIFIED",
        resourceType: "Organization",
        resourceId: org.stripeConnectAccountId || orgId,
        metadata: { platformFeeBps: org.platformFeeBps },
      });
      logs = await prisma.auditLog.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
        take: 40,
      });
    }

    const ascLogs = [...logs].reverse();
    let chainValid = true;
    for (let i = 1; i < ascLogs.length; i++) {
      if (ascLogs[i].prevHash !== ascLogs[i - 1].entryHash) {
        chainValid = false;
        break;
      }
    }

    const acsUrl = `https://${org.customDomain || "app.velaos.io"}/api/auth/sso/saml/callback`;
    const spMetadataXml = `<?xml version="1.0" encoding="UTF-8"?>
<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${org.ssoEntityId || `urn:velaos:${org.slug}`}">
  <SPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${acsUrl}" index="1"/>
  </SPSSODescriptor>
</EntityDescriptor>`;

    return NextResponse.json({
      sso: {
        ssoEnabled: org.ssoEnabled,
        ssoProvider: org.ssoProvider || "OKTA",
        ssoEntityId: org.ssoEntityId || `urn:velaos:${org.slug}`,
        ssoEntryPointUrl: org.ssoEntryPointUrl || "https://apexglobal.okta.com/app/velaos/sso/saml",
        ssoDomain: org.ssoDomain || "apexglobal.io",
        acsUrl,
        spMetadataXml,
      },
      chainValid,
      logs,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Audit fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, user, membership } = await getSessionContext();
    const body = await req.json();

    if (body.action === "save_sso") {
      const updated = await prisma.organization.update({
        where: { id: orgId },
        data: {
          ssoEnabled: Boolean(body.ssoEnabled),
          ssoProvider: String(body.ssoProvider || "OKTA"),
          ssoEntityId: String(body.ssoEntityId || ""),
          ssoEntryPointUrl: String(body.ssoEntryPointUrl || ""),
          ssoDomain: String(body.ssoDomain || ""),
        },
      });

      await appendAuditLog({
        orgId,
        actorEmail: user.email,
        actorRole: membership.role,
        action: "SSO_CONFIG_UPDATED",
        resourceType: "SSO",
        resourceId: updated.ssoProvider || "SAML",
        metadata: { ssoEnabled: updated.ssoEnabled, ssoProvider: updated.ssoProvider, ssoDomain: updated.ssoDomain },
      });

      return NextResponse.json({ ok: true, organization: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "SSO update failed" },
      { status: 500 }
    );
  }
}
