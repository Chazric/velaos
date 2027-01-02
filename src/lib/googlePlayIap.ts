import { Capacitor, registerPlugin } from "@capacitor/core";

export interface GoogleProductInfo {
  id: string;
  displayName: string;
  description: string;
  displayPrice: string;
}

export interface GooglePurchaseResult {
  status: "purchased" | "pending" | "cancelled";
  productId?: string;
  orderId?: string;
  purchaseToken?: string;
}

interface VelaPlayBillingPlugin {
  getProducts(options: { productIds: string[] }): Promise<{ products: GoogleProductInfo[] }>;
  purchase(options: { productId: string }): Promise<GooglePurchaseResult>;
  restorePurchases(): Promise<{
    purchases: Array<{
      productId: string;
      orderId: string;
      purchaseToken: string;
      autoRenewing?: boolean;
    }>;
  }>;
  manageSubscriptions(options?: { productId?: string }): Promise<void>;
}

const VelaPlayBilling = registerPlugin<VelaPlayBillingPlugin>("VelaPlayBilling");

export const VELAOS_GOOGLE_PRODUCTS: Record<
  "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
  { monthly: string; annual: string }
> = {
  STARTER: {
    monthly: "com.redreishi.velaos.starter.monthly",
    annual: "com.redreishi.velaos.starter.annual",
  },
  PROFESSIONAL: {
    monthly: "com.redreishi.velaos.pro.monthly",
    annual: "com.redreishi.velaos.pro.annual",
  },
  ENTERPRISE: {
    monthly: "com.redreishi.velaos.enterprise.monthly",
    annual: "com.redreishi.velaos.enterprise.annual",
  },
};

export const ALL_GOOGLE_PRODUCT_IDS: string[] = Object.values(VELAOS_GOOGLE_PRODUCTS).flatMap(
  (p) => [p.monthly, p.annual]
);

export function isNativeAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}

export function getGoogleProductId(
  tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
  cycle: "monthly" | "annual"
): string {
  return VELAOS_GOOGLE_PRODUCTS[tier][cycle];
}

export async function fetchGoogleProducts(): Promise<Record<string, GoogleProductInfo>> {
  if (!isNativeAndroidApp()) return {};
  try {
    const res = await VelaPlayBilling.getProducts({ productIds: ALL_GOOGLE_PRODUCT_IDS });
    const map: Record<string, GoogleProductInfo> = {};
    for (const p of res.products || []) {
      map[p.id] = p;
    }
    return map;
  } catch {
    return {};
  }
}

export async function purchaseGooglePlan(
  tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
  cycle: "monthly" | "annual"
): Promise<{ ok: boolean; message: string }> {
  const productId = getGoogleProductId(tier, cycle);
  if (!isNativeAndroidApp()) {
    return {
      ok: false,
      message: "Google Play Billing is available inside the VelaOS Android app.",
    };
  }

  const purchase = await VelaPlayBilling.purchase({ productId });
  if (purchase.status === "cancelled") {
    return { ok: false, message: "Google Play purchase cancelled." };
  }
  if (purchase.status === "pending") {
    return { ok: false, message: "Purchase is pending Google Play approval." };
  }

  const verifyRes = await fetch("/api/billing/google/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: purchase.productId || productId,
      orderId: purchase.orderId || "",
      purchaseToken: purchase.purchaseToken || "",
    }),
  });
  const data = await verifyRes.json();
  if (!verifyRes.ok) {
    return { ok: false, message: data.error || "Could not verify Google Play subscription." };
  }
  return {
    ok: true,
    message: data.message || `Activated ${tier} via Google Play Billing.`,
  };
}

export async function restoreGoogleSubscriptions(): Promise<{
  ok: boolean;
  restored: number;
  message: string;
}> {
  if (!isNativeAndroidApp()) {
    return { ok: false, restored: 0, message: "Restore Purchases runs natively on Android." };
  }
  const res = await VelaPlayBilling.restorePurchases();
  const purchases = res.purchases || [];
  let restored = 0;
  for (const p of purchases) {
    const r = await fetch("/api/billing/google/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: p.productId,
        orderId: p.orderId,
        purchaseToken: p.purchaseToken,
      }),
    });
    if (r.ok) restored += 1;
  }
  return {
    ok: true,
    restored,
    message:
      restored > 0
        ? `Restored ${restored} active Google Play subscription(s).`
        : "No active Google Play subscriptions found to restore.",
  };
}

export async function openGoogleManageSubscriptions(productId?: string): Promise<void> {
  if (!isNativeAndroidApp()) return;
  await VelaPlayBilling.manageSubscriptions(productId ? { productId } : {});
}
