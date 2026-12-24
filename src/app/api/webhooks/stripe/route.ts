import { NextRequest, NextResponse } from "next/server";
import { processStripeWebhookEvent, stripe } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sig = req.headers.get("stripe-signature");
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

    let event: { id: string; type: string; data: { object: Record<string, unknown> } };

    if (stripe && sig && webhookSecret && !webhookSecret.startsWith("whsec_velaos_local")) {
      const verified = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
      event = {
        id: verified.id,
        type: verified.type,
        data: { object: verified.data.object as unknown as Record<string, unknown> },
      };
    } else {
      // Local / test webhook verification
      event = JSON.parse(rawBody);
      if (!event?.id || !event?.type || !event?.data?.object) {
        return NextResponse.json({ error: "Invalid Stripe webhook payload" }, { status: 400 });
      }
    }

    const result = await processStripeWebhookEvent(event);
    return NextResponse.json({ received: true, eventId: event.id, result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook error" },
      { status: 400 }
    );
  }
}
