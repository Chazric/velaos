import { PlanTier } from "@prisma/client";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd: number;
  seatLimit: number;
  platformFeeBps: number; // 150 = 1.5%, 90 = 0.9%, 40 = 0.4%
  feeLabel: string;
  badge?: string;
  features: string[];
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  STARTER: {
    tier: "STARTER",
    name: "Starter",
    tagline: "Essential global operations for growing teams",
    monthlyPriceUsd: 49,
    annualMonthlyPriceUsd: 39,
    seatLimit: 5,
    platformFeeBps: 150,
    feeLabel: "1.5%",
    features: [
      "Up to 5 team members & contractors",
      "Job pipeline tracking & CRM",
      "Multi-currency invoicing & hosted payment links",
      "Stripe Connect automated payouts (1.5% platform fee)",
    ],
  },
  PROFESSIONAL: {
    tier: "PROFESSIONAL",
    name: "Professional",
    tagline: "Full AI operating system for multi-region corporations",
    monthlyPriceUsd: 149,
    annualMonthlyPriceUsd: 119,
    seatLimit: 25,
    platformFeeBps: 90,
    feeLabel: "0.9%",
    badge: "Most Popular",
    features: [
      "Up to 25 team members & international contractors",
      "AI Voice & Chat Customer Concierge (6+ languages)",
      "AI Predictive Maintenance & 90-day cost forecasting",
      "One-click AI Paperwork, e-signatures & PDF export",
      "0.9% platform transaction fee on Stripe Connect",
    ],
  },
  ENTERPRISE: {
    tier: "ENTERPRISE",
    name: "Enterprise",
    tagline: "Unlimited worldwide scale, API access & custom AI",
    monthlyPriceUsd: 499,
    annualMonthlyPriceUsd: 399,
    seatLimit: 9999,
    platformFeeBps: 40,
    feeLabel: "0.4%",
    badge: "Global Scale",
    features: [
      "Unlimited seats & global subsidiary tenants",
      "Custom AI voice agents, ERP webhooks & REST API",
      "Dedicated regional SLAs, SSO & audit logs",
      "Custom Enterprise pricing ($499–$2,000+/mo)",
      "Lowest 0.4% platform transaction fee",
    ],
  },
};

export function calculatePlatformFeeCents(totalCents: number, feeBps: number): number {
  return Math.round((totalCents * feeBps) / 10000);
}

export function formatMoney(centsOrAmount: number, currency = "USD", isCents = true): string {
  const amount = isCents ? centsOrAmount / 100 : centsOrAmount;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", speechLocale: "en-US" },
  { code: "es", name: "Spanish", nativeName: "Español", speechLocale: "es-ES" },
  { code: "fr", name: "French", nativeName: "Français", speechLocale: "fr-FR" },
  { code: "de", name: "German", nativeName: "Deutsch", speechLocale: "de-DE" },
  { code: "ar", name: "Arabic", nativeName: "العربية", speechLocale: "ar-SA" },
  { code: "zh", name: "Mandarin", nativeName: "中文", speechLocale: "zh-CN" },
] as const;

export function getLanguageMeta(code: string) {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}
