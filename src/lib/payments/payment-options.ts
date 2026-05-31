export const paymentMethodOptions = [
  { label: "UPI", value: "upi" },
  { label: "Cash", value: "cash" },
  { label: "Bank", value: "bank" },
  { label: "Bank transfer", value: "bank_transfer" },
  { label: "Card", value: "card" },
  { label: "Wallet", value: "wallet" },
  { label: "Other", value: "other" },
] as const;

export const paymentStatusOptions = [
  { label: "Pending", value: "pending" },
  { label: "Successful", value: "successful" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
] as const;

export type PaymentMethod = (typeof paymentMethodOptions)[number]["value"];
export type PaymentStatus = (typeof paymentStatusOptions)[number]["value"];

export function paymentMethodLabel(method: PaymentMethod) {
  return paymentMethodOptions.find((option) => option.value === method)?.label ?? method;
}

export function paymentStatusLabel(status: PaymentStatus) {
  return paymentStatusOptions.find((option) => option.value === status)?.label ?? status;
}
