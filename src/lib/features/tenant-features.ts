export type TenantFeatureKey = "regularOrders" | "recurringProducts" | "subscriptionPlans";

export type TenantFeatureSettings = {
  enableRegularOrders: boolean;
  enableRecurringProducts: boolean;
  enableSubscriptionPlans: boolean;
};

export type TenantFeaturePolicy = {
  any?: TenantFeatureKey[];
  all?: TenantFeatureKey[];
};

export const defaultTenantFeatureSettings: TenantFeatureSettings = {
  enableRegularOrders: true,
  enableRecurringProducts: false,
  enableSubscriptionPlans: false,
};

export const tenantFeatureRegistry: Record<
  TenantFeatureKey,
  { label: string; settingKey: keyof TenantFeatureSettings }
> = {
  regularOrders: {
    label: "Regular orders",
    settingKey: "enableRegularOrders",
  },
  recurringProducts: {
    label: "Recurring products",
    settingKey: "enableRecurringProducts",
  },
  subscriptionPlans: {
    label: "Subscription plans",
    settingKey: "enableSubscriptionPlans",
  },
};

export const featurePolicies = {
  orders: { all: ["regularOrders"] },
  prepBoard: { any: ["regularOrders", "recurringProducts", "subscriptionPlans"] },
  subscriptions: { any: ["recurringProducts", "subscriptionPlans"] },
  recurringProducts: { all: ["recurringProducts"] },
  subscriptionPlans: { all: ["subscriptionPlans"] },
} satisfies Record<string, TenantFeaturePolicy>;

export function isTenantFeatureEnabled(
  settings: TenantFeatureSettings,
  feature: TenantFeatureKey,
) {
  return settings[tenantFeatureRegistry[feature].settingKey];
}

export function isTenantFeaturePolicyEnabled(
  settings: TenantFeatureSettings,
  policy?: TenantFeaturePolicy,
) {
  if (!policy) {
    return true;
  }

  if (policy.all?.some((feature) => !isTenantFeatureEnabled(settings, feature))) {
    return false;
  }

  if (policy.any && !policy.any.some((feature) => isTenantFeatureEnabled(settings, feature))) {
    return false;
  }

  return true;
}
