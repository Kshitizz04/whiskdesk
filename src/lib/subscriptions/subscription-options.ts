import {
  subscriptionBillingCycleEnum,
  subscriptionFrequencyEnum,
  subscriptionPriceModeEnum,
  subscriptionServiceSourceEnum,
  subscriptionStatusEnum,
} from "@/lib/db";

export type SubscriptionStatus = (typeof subscriptionStatusEnum.enumValues)[number];
export type SubscriptionBillingCycle = (typeof subscriptionBillingCycleEnum.enumValues)[number];
export type SubscriptionPriceMode = (typeof subscriptionPriceModeEnum.enumValues)[number];
export type SubscriptionFrequency = (typeof subscriptionFrequencyEnum.enumValues)[number];
export type SubscriptionServiceSource = (typeof subscriptionServiceSourceEnum.enumValues)[number];

export const subscriptionStatusOptions = [
  { label: "Active", value: "active" },
  { label: "Paused", value: "paused" },
  { label: "Ended", value: "ended" },
  { label: "Cancelled", value: "cancelled" },
] satisfies { label: string; value: SubscriptionStatus }[];

export const subscriptionBillingCycleOptions = [
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
] satisfies { label: string; value: SubscriptionBillingCycle }[];

export const subscriptionPriceModeOptions = [
  { label: "Fixed cycle price", value: "fixed_cycle_price" },
  { label: "Pay per served service", value: "per_served_service" },
] satisfies { label: string; value: SubscriptionPriceMode }[];

export const subscriptionFrequencyOptions = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "Custom days", value: "custom_days" },
] satisfies { label: string; value: SubscriptionFrequency }[];

export const subscriptionServiceSourceOptions = [
  { label: "Subscription plan", value: "plan" },
  { label: "Recurring product", value: "product" },
] satisfies { label: string; value: SubscriptionServiceSource }[];

export function subscriptionStatusLabel(status: SubscriptionStatus) {
  return subscriptionStatusOptions.find((option) => option.value === status)?.label ?? status;
}

export function subscriptionBillingCycleLabel(cycle: SubscriptionBillingCycle) {
  return subscriptionBillingCycleOptions.find((option) => option.value === cycle)?.label ?? cycle;
}

export function subscriptionPriceModeLabel(mode: SubscriptionPriceMode) {
  return subscriptionPriceModeOptions.find((option) => option.value === mode)?.label ?? mode;
}

export function subscriptionFrequencyLabel(frequency: SubscriptionFrequency) {
  return subscriptionFrequencyOptions.find((option) => option.value === frequency)?.label ?? frequency;
}

export function subscriptionServiceSourceLabel(source: SubscriptionServiceSource) {
  return subscriptionServiceSourceOptions.find((option) => option.value === source)?.label ?? source;
}
