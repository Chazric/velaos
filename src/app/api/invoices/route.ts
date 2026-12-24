import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { calculatePlatformFeeCents } from "@/lib/plans";
import { computeRegionalInvoiceTax } from "@/lib/tax";
import { createInvoiceStripeConnectCheckout } from "@/lib/stripe";
import { InvoiceStatus } from "@prisma/client";

export async function GET() {
  try {
    const { orgId, org } = await getSessionContext();
    const [invoices, jobs, customers, ledgers] = await Promise.all([
      prisma.invoice.findMany({
        where: { orgId },
        include: { customer: true, job: true, lineItems: true, transactionLedgers: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.job.findMany({ where: { orgId }, include: { customer: true } }),
      prisma.customer.findMany({ where: { orgId } }),
      prisma.transactionLedger.findMany({
        where: { orgId },
        include: { invoice: { include: { customer: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({ invoices, jobs, customers, ledgers, organization: org });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invoices fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId, org } = await getSessionContext();
    const body = await req.json();

    const customerId = String(body.customerId || "");
    const currency = String(body.currency || org.defaultCurrency || "USD").toUpperCase();
    const items: { description: string; quantity: number; unitPrice: number }[] =
      Array.isArray(body.lineItems) && body.lineItems.length > 0
        ? body.lineItems
        : [{ description: String(body.description || "Global Engineering Service"), quantity: 1, unitPrice: Number(body.amount) || 5000 }];

    const lineItemRows = items.map((i) => {
      const qty = Number(i.quantity) || 1;
      const unitCents = Math.round((Number(i.unitPrice) || 0) * 100);
      return {
        orgId,
        description: String(i.description || "Service Item"),
        quantity: qty,
        unitPriceCents: unitCents,
        totalCents: Math.round(qty * unitCents),
      };
    });

    const customer = await prisma.customer.findFirst({ where: { id: customerId, orgId } });
    const subtotalCents = lineItemRows.reduce((s, r) => s + r.totalCents, 0);
    const taxCalc = computeRegionalInvoiceTax({
      subtotalCents,
      country: customer?.country || "United States",
      customerTaxId: customer?.taxId,
    });
    const taxCents = taxCalc.taxCents;
    const totalCents = subtotalCents + taxCents;
    const platformFeeCents = calculatePlatformFeeCents(totalCents, org.platformFeeBps);

    const count = await prisma.invoice.count({ where: { orgId } });
    const invoiceNumber = `INV-2026-${String(842 + count).padStart(4, "0")}`;

    const invoice = await prisma.invoice.create({
      data: {
        orgId,
        invoiceNumber,
        jobId: body.jobId ? String(body.jobId) : null,
        customerId,
        status: InvoiceStatus.SENT,
        currency,
        subtotalCents,
        taxCents,
        taxRateBps: taxCalc.taxRateBps,
        taxLabel: taxCalc.taxLabel,
        taxIdUsed: customer?.taxId || null,
        reverseCharge: taxCalc.reverseCharge,
        complianceNotes: taxCalc.complianceNotes,
        totalCents,
        platformFeeCents,
        dueDate: new Date(Date.now() + 15 * 86400000),
        lineItems: { create: lineItemRows },
      },
      include: { customer: true, job: true, lineItems: true },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invoice creation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    if (body.action === "create_checkout" && body.invoiceId) {
      const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const result = await createInvoiceStripeConnectCheckout({
        invoiceId: String(body.invoiceId),
        orgId,
        appUrl: origin,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Unsupported invoice action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout creation failed" },
      { status: 500 }
    );
  }
}
