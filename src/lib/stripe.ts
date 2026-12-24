import Stripe from "stripe";
import { prisma } from "./prisma";
import { PLAN_CATALOG, calculatePlatformFeeCents } from "./plans";
import { InvoiceStatus, PlanTier } from "@prisma/client";

const stripeKey = process.env.STRIPE_SECRET_KEY || "";
export const isStripeConfigured = Boolean(stripeKey && stripeKey.startsWith("sk_"));

export const stripe = isStripeConfigured
  ? new Stripe(stripeKey, { apiVersion: "2026-02-25.clover" as Stripe.LatestApiVersion })
  : null;

export async function createSubscriptionSession(params: {
  orgId: string;
  tier: PlanTier;
  billingCycle: "monthly" | "annual";
  appUrl: string;
}) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: params.orgId } });
  const plan = PLAN_CATALOG[params.tier];

  if (stripe) {
    const unitAmount =
      params.billingCycle === "annual"
        ? plan.annualMonthlyPriceUsd * 12 * 100
        : plan.monthlyPriceUsd * 100;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: org.stripeCustomerId || undefined,
      automatic_tax: { enabled: org.stripeTaxEnabled },
      tax_id_collection: { enabled: org.stripeTaxEnabled },
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `VelaOS ${plan.name} Plan`,
              description: `${plan.tagline} (${plan.feeLabel} platform transaction fee)`,
            },
            unit_amount: unitAmount,
            recurring: { interval: params.billingCycle === "annual" ? "year" : "month" },
          },
          quantity: 1,
        },
      ],
      metadata: {
        type: "saas_subscription",
        orgId: org.id,
        planTier: params.tier,
      },
      success_url: `${params.appUrl}/billing?upgraded=${params.tier}`,
      cancel_url: `${params.appUrl}/billing?cancelled=1`,
    });

    return { mode: "live", checkoutUrl: session.url, sessionId: session.id };
  }

  // Simulation mode when STRIPE_SECRET_KEY is not set: immediately update tenant plan
  const updated = await prisma.organization.update({
    where: { id: org.id },
    data: {
      planTier: params.tier,
      seatLimit: plan.seatLimit,
      platformFeeBps: plan.platformFeeBps,
      stripeSubscriptionId: `sub_sim_${params.tier.toLowerCase()}_${Date.now()}`,
    },
  });

  return {
    mode: "simulated",
    organization: updated,
    message: `Switched to ${plan.name} (${plan.feeLabel} platform fee) in Stripe sandbox simulation mode.`,
  };
}

export async function createInvoiceStripeConnectCheckout(params: {
  invoiceId: string;
  orgId: string;
  appUrl: string;
}) {
  const invoice = await prisma.invoice.findFirstOrThrow({
    where: { id: params.invoiceId, orgId: params.orgId },
    include: { lineItems: true, customer: true, organization: true },
  });

  const applicationFeeCents = calculatePlatformFeeCents(
    invoice.totalCents,
    invoice.organization.platformFeeBps
  );

  if (stripe && invoice.organization.stripeConnectAccountId) {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: invoice.customer.email,
      automatic_tax: { enabled: invoice.organization.stripeTaxEnabled },
      tax_id_collection: { enabled: invoice.organization.stripeTaxEnabled },
      line_items: invoice.lineItems.map((item) => ({
        price_data: {
          currency: invoice.currency.toLowerCase(),
          product_data: { name: item.description },
          unit_amount: item.unitPriceCents,
        },
        quantity: Math.max(1, Math.round(item.quantity)),
      })),
      payment_intent_data: {
        application_fee_amount: applicationFeeCents,
        transfer_data: {
          destination: invoice.organization.stripeConnectAccountId,
        },
        metadata: {
          orgId: invoice.orgId,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          applicationFeeCents: String(applicationFeeCents),
        },
      },
      metadata: {
        type: "invoice_payment",
        orgId: invoice.orgId,
        invoiceId: invoice.id,
        applicationFeeCents: String(applicationFeeCents),
      },
      success_url: `${params.appUrl}/pay/${invoice.hostedPayToken}?paid=1`,
      cancel_url: `${params.appUrl}/pay/${invoice.hostedPayToken}?cancelled=1`,
    });

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        stripeCheckoutSessionId: session.id,
        platformFeeCents: applicationFeeCents,
      },
    });

    return {
      mode: "live",
      checkoutUrl: session.url,
      hostedPayUrl: `${params.appUrl}/pay/${invoice.hostedPayToken}`,
      applicationFeeCents,
    };
  }

  return {
    mode: "hosted_simulator",
    checkoutUrl: `${params.appUrl}/pay/${invoice.hostedPayToken}`,
    hostedPayUrl: `${params.appUrl}/pay/${invoice.hostedPayToken}`,
    applicationFeeCents,
  };
}

/**
 * Shared processor for Stripe webhook events (`checkout.session.completed` & `payment_intent.succeeded`).
 * Idempotent via `stripeEventId` unique constraint on `TransactionLedger`.
 */
export async function processStripeWebhookEvent(event: {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
}) {
  const obj = event.data.object;

  if (event.type === "checkout.session.completed") {
    const metadata = (obj.metadata as Record<string, string>) || {};

    if (metadata.type === "saas_subscription" && metadata.orgId && metadata.planTier) {
      const tier = metadata.planTier as PlanTier;
      const plan = PLAN_CATALOG[tier];
      if (plan) {
        await prisma.organization.update({
          where: { id: metadata.orgId },
          data: {
            planTier: tier,
            seatLimit: plan.seatLimit,
            platformFeeBps: plan.platformFeeBps,
            stripeSubscriptionId: String(obj.subscription || `sub_${event.id}`),
            stripeCustomerId: obj.customer ? String(obj.customer) : undefined,
          },
        });
      }
      return { handled: true, action: "subscription_updated", orgId: metadata.orgId, tier };
    }

    if (metadata.type === "invoice_payment" && metadata.invoiceId && metadata.orgId) {
      return await settleInvoicePayment({
        orgId: metadata.orgId,
        invoiceId: metadata.invoiceId,
        stripeEventId: event.id,
        paymentIntentId: String(obj.payment_intent || `pi_${event.id}`),
        paymentMethod: String(metadata.paymentMethod || "card"),
      });
    }
  }

  if (event.type === "payment_intent.succeeded") {
    const metadata = (obj.metadata as Record<string, string>) || {};
    if (metadata.invoiceId && metadata.orgId) {
      return await settleInvoicePayment({
        orgId: metadata.orgId,
        invoiceId: metadata.invoiceId,
        stripeEventId: event.id,
        paymentIntentId: String(obj.id || `pi_${event.id}`),
        paymentMethod: String(metadata.paymentMethod || "card"),
      });
    }
  }

  return { handled: false, action: "ignored", type: event.type };
}

export async function settleInvoicePayment(params: {
  orgId: string;
  invoiceId: string;
  stripeEventId: string;
  paymentIntentId: string;
  paymentMethod?: string;
}) {
  // Idempotency guard
  const existingLedger = await prisma.transactionLedger.findUnique({
    where: { stripeEventId: params.stripeEventId },
  });
  if (existingLedger) {
    return { handled: true, action: "already_settled", ledgerId: existingLedger.id };
  }

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.invoiceId, orgId: params.orgId },
    include: { organization: true },
  });
  if (!invoice) {
    return { handled: false, action: "invoice_not_found" };
  }

  const grossAmountCents = invoice.totalCents;
  const applicationFeeCents = calculatePlatformFeeCents(
    grossAmountCents,
    invoice.organization.platformFeeBps
  );
  const stripeFeeCents = Math.round(grossAmountCents * 0.029) + 30;
  const netMerchantCents = Math.max(0, grossAmountCents - stripeFeeCents - applicationFeeCents);

  const [updatedInvoice, ledger] = await prisma.$transaction([
    prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
        platformFeeCents: applicationFeeCents,
        stripePaymentIntentId: params.paymentIntentId,
      },
    }),
    prisma.transactionLedger.create({
      data: {
        orgId: invoice.orgId,
        invoiceId: invoice.id,
        grossAmountCents,
        stripeFeeCents,
        applicationFeeCents,
        netMerchantCents,
        currency: invoice.currency,
        paymentMethod: params.paymentMethod || "card",
        stripeEventId: params.stripeEventId,
      },
    }),
  ]);

  if (invoice.jobId) {
    await prisma.job.updateMany({
      where: { id: invoice.jobId, orgId: invoice.orgId },
      data: { stage: "INVOICED" },
    });
  }

  return {
    handled: true,
    action: "invoice_settled",
    invoiceId: updatedInvoice.id,
    ledgerId: ledger.id,
    grossAmountCents,
    applicationFeeCents,
    stripeFeeCents,
    netMerchantCents,
  };
}
