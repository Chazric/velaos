import { prisma } from "../src/lib/prisma";
import { processStripeWebhookEvent } from "../src/lib/stripe";

async function verify() {
  console.log("1. Verifying Prisma multi-tenant queries...");
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: "apex-global" } });
  const [staffCount, assetCount, jobCount, msgCount, invCount] = await Promise.all([
    prisma.membership.count({ where: { orgId: org.id } }),
    prisma.asset.count({ where: { orgId: org.id } }),
    prisma.job.count({ where: { orgId: org.id } }),
    prisma.message.count({ where: { orgId: org.id } }),
    prisma.invoice.count({ where: { orgId: org.id } }),
  ]);
  console.log({ org: org.name, staffCount, assetCount, jobCount, msgCount, invCount });
  if (staffCount < 8 || assetCount < 12) {
    throw new Error("Seed counts below spec!");
  }

  console.log("2. Testing Stripe webhook: checkout.session.completed (SaaS Subscription)...");
  const subResult = await processStripeWebhookEvent({
    id: `evt_test_sub_${Date.now()}`,
    type: "checkout.session.completed",
    data: {
      object: {
        subscription: "sub_test_verified",
        metadata: { type: "saas_subscription", orgId: org.id, planTier: "ENTERPRISE" },
      },
    },
  });
  console.log("Subscription webhook result:", subResult);
  const upgraded = await prisma.organization.findUniqueOrThrow({ where: { id: org.id } });
  if (upgraded.planTier !== "ENTERPRISE" || upgraded.platformFeeBps !== 40) {
    throw new Error("Subscription upgrade webhook failed!");
  }

  // Restore to PROFESSIONAL for clean demo state
  await prisma.organization.update({
    where: { id: org.id },
    data: { planTier: "PROFESSIONAL", seatLimit: 25, platformFeeBps: 90 },
  });

  console.log("3. Testing Stripe webhook: payment_intent.succeeded (Invoice Fee Split)...");
  const openInvoice = await prisma.invoice.findFirstOrThrow({
    where: { orgId: org.id, status: "SENT" },
  });
  const evtId = `evt_test_pi_${Date.now()}`;
  const payResult = await processStripeWebhookEvent({
    id: evtId,
    type: "payment_intent.succeeded",
    data: {
      object: {
        id: `pi_test_${Date.now()}`,
        metadata: { orgId: org.id, invoiceId: openInvoice.id, paymentMethod: "card" },
      },
    },
  });
  console.log("Payment webhook result:", payResult);

  // Verify idempotency
  const dupResult = await processStripeWebhookEvent({
    id: evtId,
    type: "payment_intent.succeeded",
    data: {
      object: {
        id: `pi_test_dup`,
        metadata: { orgId: org.id, invoiceId: openInvoice.id, paymentMethod: "card" },
      },
    },
  });
  console.log("Idempotency check result:", dupResult);
  if (dupResult.action !== "already_settled") {
    throw new Error("Idempotency check failed!");
  }

  // Restore openInvoice so user can also test paying it live in the UI
  await prisma.transactionLedger.deleteMany({ where: { stripeEventId: evtId } });
  await prisma.invoice.update({
    where: { id: openInvoice.id },
    data: { status: "SENT", paidAt: null, stripePaymentIntentId: null },
  });

  console.log("ALL VERIFICATIONS PASSED!");
}

verify()
  .catch((e) => {
    console.error("Verification failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
