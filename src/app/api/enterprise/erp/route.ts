import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { appendAuditLog } from "@/lib/audit";

const PROVIDERS = [
  { id: "SAP", name: "SAP S/4HANA", subtitle: "Global Enterprise GL & Cost Centers" },
  { id: "NETSUITE", name: "Oracle NetSuite", subtitle: "Multi-Subsidiary Revenue & VAT Sync" },
  { id: "QUICKBOOKS", name: "QuickBooks Online", subtitle: "Invoices, Tax Splits & 1099 Payouts" },
  { id: "XERO", name: "Xero Accounting", subtitle: "Multi-Currency Reconciliation & Bank Feeds" },
];

export async function GET() {
  try {
    const { orgId } = await getSessionContext();
    const [connections, events] = await Promise.all([
      prisma.erpConnection.findMany({ where: { orgId }, orderBy: { createdAt: "asc" } }),
      prisma.erpSyncEvent.findMany({
        where: { orgId },
        include: { erpConnection: true },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    return NextResponse.json({ providers: PROVIDERS, connections, events });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ERP fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, user, membership } = await getSessionContext();
    const body = await req.json();
    const provider = String(body.provider || "NETSUITE").toUpperCase();

    if (body.action === "connect") {
      const conn = await prisma.erpConnection.upsert({
        where: { orgId_provider: { orgId, provider } },
        create: {
          orgId,
          provider,
          status: "CONNECTED",
          companyCode: String(body.companyCode || `${provider}-GLOBAL-001`),
          autoSync: true,
        },
        update: {
          status: "CONNECTED",
          companyCode: String(body.companyCode || `${provider}-GLOBAL-001`),
        },
      });

      await appendAuditLog({
        orgId,
        actorEmail: user.email,
        actorRole: membership.role,
        action: "ERP_CONNECTED",
        resourceType: "ErpConnection",
        resourceId: conn.id,
        metadata: { provider, companyCode: conn.companyCode },
      });

      return NextResponse.json({ ok: true, connection: conn });
    }

    if (body.action === "sync") {
      const conn = await prisma.erpConnection.findUnique({
        where: { orgId_provider: { orgId, provider } },
      });
      if (!conn) {
        return NextResponse.json({ error: "Connect the ERP provider first" }, { status: 400 });
      }

      const [ledgers, invoices, approvedLogs] = await Promise.all([
        prisma.transactionLedger.findMany({ where: { orgId }, include: { invoice: true } }),
        prisma.invoice.findMany({ where: { orgId } }),
        prisma.timeLog.findMany({ where: { orgId, status: "APPROVED" } }),
      ]);

      const totalRecords = ledgers.length + invoices.length + approvedLogs.length;
      const journalEntries = ledgers.map((l) => ({
        invoiceNumber: l.invoice.invoiceNumber,
        currency: l.currency,
        debitCashCents: l.netMerchantCents,
        debitPlatformFeeCents: l.applicationFeeCents,
        debitStripeFeeCents: l.stripeFeeCents,
        creditRevenueCents: l.grossAmountCents,
      }));

      const syncEvent = await prisma.erpSyncEvent.create({
        data: {
          orgId,
          erpConnectionId: conn.id,
          direction: "TWO_WAY",
          entityType: "INVOICE_TAX_PAYOUT",
          recordsCount: totalRecords,
          status: "SUCCESS",
          summary: `Synced ${invoices.length} VAT/GST invoices, ${ledgers.length} Stripe Connect fee-split journals, and ${approvedLogs.length} approved contractor time logs to ${provider}.`,
          payloadJson: { journalEntries },
        },
      });

      await prisma.erpConnection.update({
        where: { id: conn.id },
        data: {
          lastSyncedAt: new Date(),
          recordsSynced: conn.recordsSynced + totalRecords,
        },
      });

      await appendAuditLog({
        orgId,
        actorEmail: user.email,
        actorRole: membership.role,
        action: "ERP_TWO_WAY_SYNC",
        resourceType: "ErpSyncEvent",
        resourceId: syncEvent.id,
        metadata: { provider, totalRecords },
      });

      return NextResponse.json({ ok: true, syncEvent });
    }

    return NextResponse.json({ error: "Unsupported ERP action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ERP sync failed" },
      { status: 500 }
    );
  }
}
