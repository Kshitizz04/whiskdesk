export const orderSourceOptions = [
  { label: "Manual", value: "manual" },
  { label: "Phone", value: "phone" },
  { label: "WhatsApp", value: "whatsapp" },
  { label: "Storefront", value: "storefront" },
] as const;

export const fulfillmentModeOptions = [
  { label: "Delivery", value: "delivery" },
  { label: "Pickup", value: "pickup" },
  { label: "Dine-in", value: "dine_in" },
] as const;

export const orderStatusOptions = [
  { label: "Draft", value: "draft" },
  { label: "Confirmed", value: "confirmed" },
  { label: "In prep", value: "in_prep" },
  { label: "Ready", value: "ready" },
  { label: "Out for delivery", value: "out_for_delivery" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
] as const;

export const orderPaymentStatusOptions = [
  { label: "Unpaid", value: "unpaid" },
  { label: "Partial", value: "partial" },
  { label: "Paid", value: "paid" },
  { label: "Refunded", value: "refunded" },
] as const;

export type OrderSource = (typeof orderSourceOptions)[number]["value"];
export type FulfillmentMode = (typeof fulfillmentModeOptions)[number]["value"];
export type OrderStatus = (typeof orderStatusOptions)[number]["value"];
export type OrderPaymentStatus = (typeof orderPaymentStatusOptions)[number]["value"];

export function orderSourceLabel(source: OrderSource) {
  return orderSourceOptions.find((option) => option.value === source)?.label ?? source;
}

export function fulfillmentModeLabel(mode: FulfillmentMode) {
  return fulfillmentModeOptions.find((option) => option.value === mode)?.label ?? mode;
}

export function orderStatusLabel(status: OrderStatus) {
  return orderStatusOptions.find((option) => option.value === status)?.label ?? status;
}

export function orderPaymentStatusLabel(status: OrderPaymentStatus) {
  return orderPaymentStatusOptions.find((option) => option.value === status)?.label ?? status;
}
