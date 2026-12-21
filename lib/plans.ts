export type PlanId = "free" | "pro" | "proPlus";
export type BillingInterval = "month" | "year";

export interface PlanDefinition {
  id: Exclude<PlanId, "free">;
  nameKey: "premium.pro" | "premium.proPlus";
  descKey: "premium.proDesc" | "premium.proPlusDesc";
  monthly: number;
  yearly: number;
  highlight?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: "pro",
    nameKey: "premium.pro",
    descKey: "premium.proDesc",
    monthly: 1500,
    yearly: 15000,
    highlight: true,
  },
  {
    id: "proPlus",
    nameKey: "premium.proPlus",
    descKey: "premium.proPlusDesc",
    monthly: 2900,
    yearly: 29000,
  },
];

export function getPlanAmount(plan: Exclude<PlanId, "free">, interval: BillingInterval) {
  const definition = PLANS.find((item) => item.id === plan);
  if (!definition) {
    return 0;
  }

  return interval === "year" ? definition.yearly : definition.monthly;
}
