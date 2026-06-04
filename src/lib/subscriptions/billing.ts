import type { SubscriptionBillingCycle, SubscriptionFrequency, SubscriptionPriceMode } from "@/lib/subscriptions/subscription-options";

export type BillingBreakdownLine = {
  kind: "cycle" | "remainder";
  periodStartDate: string;
  periodEndDate: string;
  scheduledServiceCount: number;
  calculatedBaseAmount: number;
  finalBaseAmount: number;
  discountAmount: number;
  discountedBaseAmount: number;
  taxAmount: number;
  totalAmount: number;
};

export type BillingEstimate = {
  billingCycle: SubscriptionBillingCycle;
  calculatedBaseAmount: number;
  discountedBaseAmount: number;
  discountAmount: number;
  effectivePerServiceAmount: number;
  finalBaseAmount: number;
  lines: BillingBreakdownLine[];
  overriddenBaseAmount: number | null;
  perServiceAmount: number;
  priceMode: SubscriptionPriceMode;
  scheduledServiceCount: number;
  taxAmount: number;
  taxRate: number;
  totalAmount: number;
};

export type BillingEstimateInput = {
  billingCycle: SubscriptionBillingCycle;
  daysOfWeek: number[];
  discountAmount: number;
  endDate: string;
  frequency: SubscriptionFrequency;
  overriddenBaseAmount: number | null;
  perServiceAmount: number;
  priceMode: SubscriptionPriceMode;
  startDate: string;
  taxRate: number;
};

const dayMs = 86_400_000;
const mondayFirstDays = [1, 2, 3, 4, 5, 6, 0];

export function utcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export function dateString(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function addDays(value: Date, days: number) {
  const next = new Date(value);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function addMonthsClamped(value: Date, months: number, preferredDay = value.getUTCDate()) {
  const target = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + months, 1));
  target.setUTCDate(Math.min(preferredDay, daysInMonth(target.getUTCFullYear(), target.getUTCMonth())));
  return target;
}

export function compareDateString(left: string, right: string) {
  return left.localeCompare(right);
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function moneyString(value: number) {
  return roundMoney(value).toFixed(2);
}

function daysBetweenInclusive(startDate: string, endDate: string) {
  return Math.floor((utcDate(endDate).getTime() - utcDate(startDate).getTime()) / dayMs) + 1;
}

export function firstSelectedWeekday(daysOfWeek: number[]) {
  const selected = new Set(daysOfWeek);
  return mondayFirstDays.find((day) => selected.has(day)) ?? null;
}

export function isValidFixedStartDate(frequency: SubscriptionFrequency, daysOfWeek: number[], startDate: string) {
  if (frequency !== "custom_days") {
    return true;
  }

  const firstDay = firstSelectedWeekday(daysOfWeek);
  return firstDay !== null && utcDate(startDate).getUTCDay() === firstDay;
}

export function serviceDatesBetween(
  startDate: string,
  endDate: string,
  frequency: SubscriptionFrequency,
  daysOfWeek: number[],
) {
  if (!startDate || !endDate || compareDateString(endDate, startDate) < 0) {
    return [];
  }

  const start = utcDate(startDate);
  const end = utcDate(endDate);

  if (frequency === "daily") {
    return Array.from({ length: daysBetweenInclusive(startDate, endDate) }, (_, index) => dateString(addDays(start, index)));
  }

  if (frequency === "weekly") {
    const dates: string[] = [];
    let cursor = start;
    while (cursor <= end) {
      dates.push(dateString(cursor));
      cursor = addDays(cursor, 7);
    }
    return dates;
  }

  if (frequency === "monthly") {
    const dates: string[] = [];
    let cursor = start;
    const preferredDay = start.getUTCDate();
    while (cursor <= end) {
      dates.push(dateString(cursor));
      cursor = addMonthsClamped(cursor, 1, preferredDay);
    }
    return dates;
  }

  const selectedDays = new Set(daysOfWeek);
  const dates: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    if (selectedDays.has(cursor.getUTCDay())) {
      dates.push(dateString(cursor));
    }
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function nextCycleStart(currentStart: Date, billingCycle: SubscriptionBillingCycle, preferredDay: number) {
  return billingCycle === "weekly" ? addDays(currentStart, 7) : addMonthsClamped(currentStart, 1, preferredDay);
}

export function fixedCycleEndDates(startDate: string, billingCycle: SubscriptionBillingCycle, limit = 18) {
  const start = utcDate(startDate);
  const preferredDay = start.getUTCDate();
  const dates: string[] = [];
  let cursor = start;

  for (let index = 0; index < limit; index += 1) {
    const nextStart = nextCycleStart(cursor, billingCycle, preferredDay);
    dates.push(dateString(addDays(nextStart, -1)));
    cursor = nextStart;
  }

  return dates;
}

export function isValidFixedEndDate(startDate: string, endDate: string, billingCycle: SubscriptionBillingCycle) {
  if (!startDate || !endDate || compareDateString(endDate, startDate) < 0) {
    return false;
  }

  if (billingCycle === "weekly") {
    return daysBetweenInclusive(startDate, endDate) % 7 === 0;
  }

  const start = utcDate(startDate);
  const end = utcDate(endDate);
  const preferredDay = start.getUTCDate();
  let cursor = start;

  while (cursor <= end) {
    const nextStart = addMonthsClamped(cursor, 1, preferredDay);
    const cycleEnd = addDays(nextStart, -1);
    if (dateString(cycleEnd) === endDate) {
      return true;
    }
    cursor = nextStart;
  }

  return false;
}

function cyclePeriods(startDate: string, endDate: string, billingCycle: SubscriptionBillingCycle) {
  const start = utcDate(startDate);
  const end = utcDate(endDate);
  const preferredDay = start.getUTCDate();
  const periods: { kind: "cycle" | "remainder"; periodStartDate: string; periodEndDate: string }[] = [];
  let cursor = start;

  while (cursor <= end) {
    const nextStart = nextCycleStart(cursor, billingCycle, preferredDay);
    const fullCycleEnd = addDays(nextStart, -1);
    const periodEnd = fullCycleEnd <= end ? fullCycleEnd : end;
    periods.push({
      kind: fullCycleEnd <= end ? "cycle" : "remainder",
      periodStartDate: dateString(cursor),
      periodEndDate: dateString(periodEnd),
    });
    cursor = nextStart;
  }

  return periods;
}

function allocateCents(totalAmount: number, weights: number[]) {
  const totalCents = Math.round(roundMoney(totalAmount) * 100);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);

  if (totalCents <= 0 || weightSum <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }

  const raw = weights.map((weight) => (totalCents * weight) / weightSum);
  const floors = raw.map(Math.floor);
  let remaining = totalCents - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((left, right) => right.remainder - left.remainder);

  for (let index = 0; index < order.length && remaining > 0; index += 1) {
    floors[order[index].index] += 1;
    remaining -= 1;
  }

  return floors.map((cents) => cents / 100);
}

export function buildBillingEstimate(input: BillingEstimateInput): BillingEstimate {
  const serviceDates = serviceDatesBetween(input.startDate, input.endDate, input.frequency, input.daysOfWeek);
  const scheduledServiceCount = serviceDates.length;
  const calculatedBaseAmount = roundMoney(input.perServiceAmount * scheduledServiceCount);
  const overriddenBaseAmount = input.overriddenBaseAmount === null ? null : roundMoney(input.overriddenBaseAmount);
  const finalBaseAmount = overriddenBaseAmount ?? calculatedBaseAmount;
  const discountAmount = roundMoney(input.discountAmount);
  const discountedBaseAmount = roundMoney(Math.max(0, finalBaseAmount - discountAmount));
  const taxAmount = roundMoney(discountedBaseAmount * (input.taxRate / 100));
  const totalAmount = roundMoney(discountedBaseAmount + taxAmount);
  const effectivePerServiceAmount = scheduledServiceCount > 0 ? roundMoney(totalAmount / scheduledServiceCount) : 0;
  const periods = cyclePeriods(input.startDate, input.endDate, input.billingCycle);
  const serviceDatesSet = new Set(serviceDates);
  const counts = periods.map((period) =>
    serviceDates.filter(
      (serviceDate) =>
        serviceDatesSet.has(serviceDate) &&
        compareDateString(serviceDate, period.periodStartDate) >= 0 &&
        compareDateString(serviceDate, period.periodEndDate) <= 0,
    ).length,
  );
  const calculatedLineBaseAmounts = allocateCents(calculatedBaseAmount, counts);
  const finalLineBaseAmounts = allocateCents(finalBaseAmount, counts);
  const lineDiscountAmounts = allocateCents(Math.min(discountAmount, finalBaseAmount), finalLineBaseAmounts);
  const discountedLineBaseAmounts = finalLineBaseAmounts.map((amount, index) =>
    roundMoney(Math.max(0, amount - lineDiscountAmounts[index])),
  );
  const lineTaxAmounts = allocateCents(taxAmount, discountedLineBaseAmounts);

  return {
    billingCycle: input.billingCycle,
    calculatedBaseAmount,
    discountedBaseAmount,
    discountAmount,
    effectivePerServiceAmount,
    finalBaseAmount,
    lines: periods.map((period, index) => ({
      ...period,
      scheduledServiceCount: counts[index],
      calculatedBaseAmount: calculatedLineBaseAmounts[index],
      finalBaseAmount: finalLineBaseAmounts[index],
      discountAmount: lineDiscountAmounts[index],
      discountedBaseAmount: discountedLineBaseAmounts[index],
      taxAmount: lineTaxAmounts[index],
      totalAmount: roundMoney(discountedLineBaseAmounts[index] + lineTaxAmounts[index]),
    })),
    overriddenBaseAmount,
    perServiceAmount: roundMoney(input.perServiceAmount),
    priceMode: input.priceMode,
    scheduledServiceCount,
    taxAmount,
    taxRate: roundMoney(input.taxRate),
    totalAmount,
  };
}
