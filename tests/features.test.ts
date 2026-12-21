import { describe, expect, it } from "vitest";

import {
  getDictionary,
  getDirection,
  isLocale,
  translate,
} from "@/lib/i18n";
import { PLANS, getPlanAmount } from "@/lib/plans";

describe("i18n", () => {
  it("exposes the same keys for every locale", () => {
    const baseKeys = Object.keys(getDictionary("fr")).sort();

    expect(Object.keys(getDictionary("en")).sort()).toEqual(baseKeys);
    expect(Object.keys(getDictionary("ar")).sort()).toEqual(baseKeys);
  });

  it("translates and interpolates in fr, en and ar", () => {
    expect(translate("fr", "nav.jobs")).toBe("Offres");
    expect(translate("en", "nav.jobs")).toBe("Jobs");
    expect(translate("ar", "nav.jobs")).toBe("الوظائف");

    expect(translate("fr", "jobs.subtitle", { count: 40 })).toContain("40 offres");
    expect(translate("en", "premium.expires", { date: "31/12/2026" })).toContain("31/12/2026");
    expect(translate("ar", "market.inWilayas", { count: 12 })).toContain("12");
  });

  it("switches text direction for Arabic only", () => {
    expect(getDirection("fr")).toBe("ltr");
    expect(getDirection("en")).toBe("ltr");
    expect(getDirection("ar")).toBe("rtl");
  });

  it("validates locale codes", () => {
    expect(isLocale("fr")).toBe(true);
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });
});

describe("premium plans", () => {
  it("defines two paid plans with yearly discounts", () => {
    expect(PLANS.map((plan) => plan.id)).toEqual(["pro", "proPlus"]);

    for (const plan of PLANS) {
      expect(plan.yearly).toBeLessThan(plan.monthly * 12);
      expect(plan.monthly).toBeGreaterThan(0);
    }
  });

  it("computes plan amounts from the billing interval", () => {
    expect(getPlanAmount("pro", "month")).toBe(1500);
    expect(getPlanAmount("pro", "year")).toBe(15000);
    expect(getPlanAmount("proPlus", "month")).toBe(2900);
    expect(getPlanAmount("proPlus", "year")).toBe(29000);
  });
});
