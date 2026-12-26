import { Capacitor, registerPlugin } from "@capacitor/core";

export interface AppleProductInfo {
  id: string;
  displayName: string;
  description: string;
  displayPrice: string;
}

export interface ApplePurchaseResult {
  status: "purchased" | "pending" | "cancelled";
  productId?: string;
  transactionId?: string;
  originalTransactionId?: string;
  environment?: "Sandbox" | "Production" | "Xcode";
}

interface VelaStoreKitPlugin {
  getProducts(options: { productIds: string[] }): Promise<{ products: AppleProductInfo[] }>;
  purchase(options: { productId: string }): Promise<ApplePurchaseResult>;
  restorePurchases(): Promise<{
    transactions: Array<{
      productId: string;
      transactionId: string;
      originalTransactionId?: string;
      environment?: "Sandbox" | "Production" | "Xcode";
    }>;
  }>;
}

const VelaStoreKit = registerPlugin<VelaStoreKitPlugin>("VelaStoreKit");

export const VELAOS_APPLE_PRODUCTS: Record<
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

export const ALL_APPLE_PRODUCT_IDS: string[] = Object.values(VELAOS_APPLE_PRODUCTS).flatMap(
  (p) => [p.monthly, p.annual]
);

export function isNativeIosApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios";
  } catch {
    return false;
  }
}

export function getAppleProductId(
  tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
  cycle: "monthly" | "annual"
): string {
  return VELAOS_APPLE_PRODUCTS[tier][cycle];
}

export async function fetchAppleProducts(): Promise<Record<string, AppleProductInfo>> {
  if (!isNativeIosApp()) return {};
  try {
    const res = await VelaStoreKit.getProducts({ productIds: ALL_APPLE_PRODUCT_IDS });
    const map: Record<string, AppleProductInfo> = {};
    for (const p of res.products || []) {
      map[p.id] = p;
    }
    return map;
  } catch {
    return {};
  }
}

export async function purchaseApplePlan(
  tier: "STARTER" | "PROFESSIONAL" | "ENTERPRISE",
  cycle: "monthly" | "annual"
): Promise<{ ok: boolean; message: string }> {
  const productId = getAppleProductId(tier, cycle);
  if (!isNativeIosApp()) {
    return {
      ok: false,
      message: "Apple In-App Purchase is available inside the VelaOS iOS app.",
    };
  }

  const purchase = await VelaStoreKit.purchase({ productId });
  if (purchase.status === "cancelled") {
    return { ok: false, message: "App Store purchase cancelled." };
  }
  if (purchase.status === "pending") {
    return { ok: false, message: "Purchase is pending App Store approval." };
  }

  const verifyRes = await fetch("/api/billing/apple/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: purchase.productId || productId,
      transactionId: purchase.transactionId || "",
      originalTransactionId: purchase.originalTransactionId,
      environment: purchase.environment || "Production",
    }),
  });
  const data = await verifyRes.json();
  if (!verifyRes.ok) {
    return { ok: false, message: data.error || "Could not verify Apple subscription." };
  }
  return {
    ok: true,
    message: data.message || `Activated ${tier} via Apple In-App Purchase.`,
  };
}

export async function restoreAppleSubscriptions(): Promise<{
  ok: boolean;
  restored: number;
  message: string;
}> {
  if (!isNativeIosApp()) {
    return { ok: false, restored: 0, message: "Restore Purchases runs natively on iOS." };
  }
  const res = await VelaStoreKit.restorePurchases();
  const txs = res.transactions || [];
  let restored = 0;
  for (const tx of txs) {
    const r = await fetch("/api/billing/apple/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: tx.productId,
        transactionId: tx.transactionId,
        originalTransactionId: tx.originalTransactionId,
        environment: tx.environment || "Production",
      }),
    });
    if (r.ok) restored += 1;
  }
  return {
    ok: true,
    restored,
    message:
      restored > 0
        ? `Restored ${restored} active Apple subscription(s).`
        : "No active Apple subscriptions found to restore.",
  };
}
