import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processStripeWebhookEvent } from "@/lib/stripe";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const invoice = await prisma.invoice.findUnique({
      where: { hostedPayToken: token },
      include: {
        customer: true,
        organization: true,
        lineItems: true,
        transactionLedgers: true,
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Payment link not found" }, { status: 404 });
    }

    return NextResponse.json({ invoice });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Payment link error" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();
    const paymentMethod = String(body.paymentMethod || "card");

    const invoice = await prisma.invoice.findUnique({
      where: { hostedPayToken: token },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (invoice.status === "PAID") {
      return NextResponse.json({ ok: true, alreadyPaid: true });
    }

    // Route through the same Stripe Connect webhook settlement pipeline
    const result = await processStripeWebhookEvent({
      id: `evt_hosted_${invoice.id}_${Date.now()}`,
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: `pi_hosted_${Date.now()}`,
          metadata: {
            orgId: invoice.orgId,
            invoiceId: invoice.id,
            paymentMethod,
          },
        },
      },
    });

    return NextResponse.json({ ok: true, settlement: result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Payment settlement failed" },
      { status: 500 }
    );
  }
}
