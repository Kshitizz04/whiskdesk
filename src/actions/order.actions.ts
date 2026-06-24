"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  fulfillmentSlots,
  menuCategories,
  menuItems,
  menuItemVariants,
  orderItems,
  orders,
  paymentAllocations,
  payments,
} from "@/lib/db";
import { assertRegularOrdersEnabled } from "@/lib/features/tenant-feature-access";
import { nextOrderNumber } from "@/lib/document-numbers";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();
const sourceSchema = z.enum(["manual", "phone", "whatsapp", "storefront"]);
const fulfillmentModeSchema = z.enum(["delivery", "pickup", "dine_in"]);
const orderStatusSchema = z.enum(["draft", "confirmed", "in_prep", "ready", "out_for_delivery", "delivered", "cancelled"]);
const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format.");
const optionalTimeSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value ? timeSchema.parse(value) : null));

const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

const addressInputSchema = z.object({
  label: z.string().trim().min(1, "Address label is required.").max(60).default("Home"),
  recipientName: optionalTextSchema(120),
  phone: optionalTextSchema(30),
  line1: z.string().trim().min(1, "Address line 1 is required.").max(200),
  line2: optionalTextSchema(200),
  landmark: optionalTextSchema(160),
  city: optionalTextSchema(100),
  state: optionalTextSchema(100),
  pincode: optionalTextSchema(20),
  deliveryInstructions: optionalTextSchema(500),
  isDefault: z.boolean().default(false),
});

const customerInputSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("existing"),
    customerId: idSchema,
    addressId: idSchema.optional().nullable(),
    newAddress: addressInputSchema.optional().nullable(),
  }),
  z.object({
    mode: z.literal("new"),
    name: z.string().trim().min(1, "Customer name is required.").max(120),
    phone: z.string().trim().min(7, "Customer phone is required.").max(30),
    address: addressInputSchema.optional().nullable(),
  }),
]);

const lineItemInputSchema = z.object({
  categoryId: idSchema,
  menuItemId: idSchema,
  variantId: idSchema,
  quantity: z.coerce.number().int("Quantity must be a whole number.").positive("Quantity must be greater than zero.").max(99999),
  discountAmount: z.coerce.number().min(0).max(99999999).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  customerNote: optionalTextSchema(300),
  kitchenNote: optionalTextSchema(300),
});

const createOrderInputSchema = z.object({
  customer: customerInputSchema,
  source: sourceSchema.default("manual"),
  fulfillmentMode: fulfillmentModeSchema,
  status: orderStatusSchema.default("confirmed"),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Scheduled date is required."),
  slotId: idSchema.optional().nullable(),
  requestedTime: optionalTimeSchema,
  dineInLabel: optionalTextSchema(80),
  partySize: z.coerce.number().int().positive().max(999).optional().nullable(),
  notes: optionalTextSchema(1000),
  internalNotes: optionalTextSchema(1000),
  items: z.array(lineItemInputSchema).min(1, "Add at least one item."),
});

export type CreateOrderInput = z.input<typeof createOrderInputSchema>;

const orderCustomerSnapshotInputSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(1).max(30),
  phoneNormalized: z.string().trim().min(1).max(30),
});

const orderAddressSnapshotInputSchema = addressInputSchema
  .extend({
    id: idSchema.optional(),
  })
  .optional()
  .nullable();

const updateLineItemInputSchema = lineItemInputSchema.extend({
  id: idSchema.optional().nullable(),
  menuItemSnapshot: z
    .object({
      menuItemId: idSchema.optional().nullable(),
      variantId: idSchema.optional().nullable(),
      itemName: z.string().trim().min(1).max(180),
      variantName: optionalTextSchema(120),
      categoryName: optionalTextSchema(120),
      prepTimeMinutes: z.coerce.number().int().min(0).max(1440).optional().nullable(),
      customFields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
    })
    .optional()
    .nullable(),
  selectedOptionsSnapshot: z
    .array(
      z.object({
        groupName: z.string().trim().min(1).max(120),
        optionName: z.string().trim().min(1).max(120),
        priceDelta: optionalTextSchema(30),
      }),
    )
    .optional()
    .nullable(),
});

const updateOrderInputSchema = createOrderInputSchema.omit({ customer: true, items: true }).extend({
  id: idSchema,
  customerSnapshot: orderCustomerSnapshotInputSchema,
  deliveryAddressSnapshot: orderAddressSnapshotInputSchema,
  items: z.array(updateLineItemInputSchema).min(1, "Add at least one item."),
});

export type UpdateOrderInput = z.input<typeof updateOrderInputSchema>;

type TenantCustomer = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
};

type TenantAddress = {
  id: string;
  label: string;
  recipientName: string | null;
  phone: string | null;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  deliveryInstructions: string | null;
};

type VariantRow = {
  variantId: string;
  variantName: string;
  price: string;
  pricingUnit: string;
  menuItemId: string;
  itemName: string;
  prepTimeMinutes: number | null;
  categoryId: string;
  categoryName: string;
};

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage orders.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return getCurrentTenantId(user);
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) {
    return digits;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

function toMoneyValue(value: number) {
  return value.toFixed(2);
}

function errorText(error: unknown) {
  const messages: string[] = [];

  if (error instanceof Error) {
    messages.push(error.message);

    const cause = (error as Error & { cause?: unknown }).cause;

    if (cause instanceof Error) {
      messages.push(cause.message);
    }
  }

  return messages.join(" ");
}

function isUniqueOrderNumberError(error: unknown) {
  return errorText(error).includes("orders_tenant_order_number_idx");
}

async function getExistingCustomer(tenantId: string, customerId: string): Promise<TenantCustomer> {
  const [customer] = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      phoneNormalized: customers.phoneNormalized,
    })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    throw new Error("Customer was not found for this tenant.");
  }

  return customer;
}

async function getExistingAddress(tenantId: string, customerId: string, addressId: string): Promise<TenantAddress> {
  const [address] = await db
    .select({
      id: customerAddresses.id,
      label: customerAddresses.label,
      recipientName: customerAddresses.recipientName,
      phone: customerAddresses.phone,
      line1: customerAddresses.line1,
      line2: customerAddresses.line2,
      landmark: customerAddresses.landmark,
      city: customerAddresses.city,
      state: customerAddresses.state,
      pincode: customerAddresses.pincode,
      deliveryInstructions: customerAddresses.deliveryInstructions,
    })
    .from(customerAddresses)
    .where(
      and(
        eq(customerAddresses.tenantId, tenantId),
        eq(customerAddresses.customerId, customerId),
        eq(customerAddresses.id, addressId),
      ),
    )
    .limit(1);

  if (!address) {
    throw new Error("Address was not found for this customer.");
  }

  return address;
}

async function getTenantSlot(tenantId: string, slotId: string | null | undefined) {
  if (!slotId) {
    return null;
  }

  const [slot] = await db
    .select({
      id: fulfillmentSlots.id,
      name: fulfillmentSlots.name,
      startTime: fulfillmentSlots.startTime,
      endTime: fulfillmentSlots.endTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.id, slotId), eq(fulfillmentSlots.isActive, true)))
    .limit(1);

  if (!slot) {
    throw new Error("Fulfillment slot was not found for this tenant.");
  }

  return slot;
}

async function getTenantVariants(tenantId: string, variantIds: string[]) {
  const rows = await db
    .select({
      variantId: menuItemVariants.id,
      variantName: menuItemVariants.name,
      price: menuItemVariants.price,
      pricingUnit: menuItemVariants.pricingUnit,
      menuItemId: menuItems.id,
      itemName: menuItems.name,
      prepTimeMinutes: menuItems.prepTimeMinutes,
      categoryId: menuCategories.id,
      categoryName: menuCategories.name,
    })
    .from(menuItemVariants)
    .innerJoin(
      menuItems,
      and(
        eq(menuItems.tenantId, tenantId),
        eq(menuItems.id, menuItemVariants.menuItemId),
        eq(menuItems.isActive, true),
      ),
    )
    .innerJoin(
      menuCategories,
      and(
        eq(menuCategories.tenantId, tenantId),
        eq(menuCategories.id, menuItems.categoryId),
        eq(menuCategories.isActive, true),
      ),
    )
    .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.isActive, true), inArray(menuItemVariants.id, variantIds)));

  return new Map(rows.map((row) => [row.variantId, row]));
}

function lineTotalFor(item: z.output<typeof lineItemInputSchema>, variant: VariantRow) {
  const gross = Number(variant.price) * item.quantity;
  const discounted = Math.max(0, gross - item.discountAmount);
  const taxAmount = discounted * (item.taxRate / 100);
  const lineTotal = discounted + taxAmount;

  return {
    gross,
    taxAmount,
    lineTotal,
  };
}

function addressSnapshot(address: TenantAddress | null) {
  if (!address) {
    return null;
  }

  return {
    id: address.id,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    deliveryInstructions: address.deliveryInstructions,
  };
}

function revalidateOrderPaths(orderId?: string, customerId?: string | null) {
  revalidatePath("/orders");
  revalidatePath("/payments");
  revalidatePath("/prep-board");

  if (orderId) {
    revalidatePath(`/orders/${orderId}`);
  }

  if (customerId) {
    revalidatePath(`/customers/${customerId}`);
  }
}

async function successfulOrderPaymentTotal(tenantId: string, orderId: string) {
  const rows = await db
    .select({ amount: paymentAllocations.amount })
    .from(paymentAllocations)
    .innerJoin(
      payments,
      and(
        eq(payments.tenantId, tenantId),
        eq(payments.id, paymentAllocations.paymentId),
        eq(payments.status, "successful"),
      ),
    )
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.orderId, orderId)));

  return rows.reduce((sum, row) => sum + Number(row.amount), 0);
}

function orderPaymentStatusFor(totalAmount: number, paidAmount: number) {
  if (totalAmount <= 0 || paidAmount >= totalAmount) {
    return "paid" as const;
  }

  if (paidAmount > 0) {
    return "partial" as const;
  }

  return "unpaid" as const;
}

async function refreshOrderPaymentStatus(tenantId: string, orderId: string, totalAmount: number) {
  const paidAmount = await successfulOrderPaymentTotal(tenantId, orderId);
  const paymentStatus = orderPaymentStatusFor(totalAmount, paidAmount);

  await db
    .update(orders)
    .set({ paymentStatus, updatedAt: new Date() })
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)));

  return paymentStatus;
}

export async function createOrder(input: CreateOrderInput) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const data = createOrderInputSchema.parse(input);

  if (data.fulfillmentMode === "delivery") {
    const hasAddress =
      data.customer.mode === "existing"
        ? Boolean(data.customer.addressId || data.customer.newAddress)
        : Boolean(data.customer.address);

    if (!hasAddress) {
      throw new Error("Delivery orders require an address.");
    }
  }

  if (data.fulfillmentMode === "dine_in" && !data.dineInLabel) {
    throw new Error("Dine-in orders require a table or dine-in label.");
  }

  const slot = await getTenantSlot(tenantId, data.slotId);
  const variantsById = await getTenantVariants(
    tenantId,
    Array.from(new Set(data.items.map((item) => item.variantId))),
  );

  const normalizedItems = data.items.map((item) => {
    const variant = variantsById.get(item.variantId);

    if (!variant || variant.menuItemId !== item.menuItemId || variant.categoryId !== item.categoryId) {
      throw new Error("One or more order items are no longer available.");
    }

    return { input: item, variant, totals: lineTotalFor(item, variant) };
  });

  const subtotalAmount = normalizedItems.reduce((sum, item) => sum + item.totals.gross, 0);
  const discountAmount = data.items.reduce((sum, item) => sum + item.discountAmount, 0);
  const taxAmount = normalizedItems.reduce((sum, item) => sum + item.totals.taxAmount, 0);
  const totalAmount = normalizedItems.reduce((sum, item) => sum + item.totals.lineTotal, 0);

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const order = await db.transaction(async (tx) => {
        const orderNumber = await nextOrderNumber(tx, tenantId, data.scheduledDate);
        let customer: TenantCustomer;
        let address: TenantAddress | null = null;

        if (data.customer.mode === "existing") {
          customer = await getExistingCustomer(tenantId, data.customer.customerId);

          if (data.customer.newAddress) {
            if (data.customer.newAddress.isDefault) {
              await tx
                .update(customerAddresses)
                .set({ isDefault: false, updatedAt: new Date() })
                .where(and(eq(customerAddresses.tenantId, tenantId), eq(customerAddresses.customerId, customer.id)));
            }

            const [createdAddress] = await tx
              .insert(customerAddresses)
              .values({
                tenantId,
                customerId: customer.id,
                ...data.customer.newAddress,
              })
              .returning({
                id: customerAddresses.id,
                label: customerAddresses.label,
                recipientName: customerAddresses.recipientName,
                phone: customerAddresses.phone,
                line1: customerAddresses.line1,
                line2: customerAddresses.line2,
                landmark: customerAddresses.landmark,
                city: customerAddresses.city,
                state: customerAddresses.state,
                pincode: customerAddresses.pincode,
                deliveryInstructions: customerAddresses.deliveryInstructions,
              });

            address = createdAddress;
          } else if (data.customer.addressId) {
            address = await getExistingAddress(tenantId, customer.id, data.customer.addressId);
          }
        } else {
          const phoneNormalized = normalizePhone(data.customer.phone);
          const [createdCustomer] = await tx
            .insert(customers)
            .values({
              tenantId,
              name: data.customer.name,
              phone: data.customer.phone,
              phoneNormalized,
            })
            .returning({
              id: customers.id,
              name: customers.name,
              phone: customers.phone,
              phoneNormalized: customers.phoneNormalized,
            });

          customer = createdCustomer;

          if (data.customer.address) {
            const [createdAddress] = await tx
              .insert(customerAddresses)
              .values({
                tenantId,
                customerId: customer.id,
                ...data.customer.address,
                isDefault: true,
              })
              .returning({
                id: customerAddresses.id,
                label: customerAddresses.label,
                recipientName: customerAddresses.recipientName,
                phone: customerAddresses.phone,
                line1: customerAddresses.line1,
                line2: customerAddresses.line2,
                landmark: customerAddresses.landmark,
                city: customerAddresses.city,
                state: customerAddresses.state,
                pincode: customerAddresses.pincode,
                deliveryInstructions: customerAddresses.deliveryInstructions,
              });

            address = createdAddress;
          }
        }

        const [createdOrder] = await tx
          .insert(orders)
          .values({
            tenantId,
            orderNumber,
            customerId: customer.id,
            source: data.source,
            fulfillmentMode: data.fulfillmentMode,
            status: data.status,
            scheduledDate: data.scheduledDate,
            slotId: slot?.id ?? null,
            slotName: slot?.name ?? null,
            slotStartTime: slot?.startTime ?? null,
            slotEndTime: slot?.endTime ?? null,
            requestedTime: data.requestedTime,
            customerName: customer.name,
            customerPhone: customer.phone,
            customerPhoneNormalized: customer.phoneNormalized,
            customerSnapshot: {
              id: customer.id,
              name: customer.name,
              phone: customer.phone,
              phoneNormalized: customer.phoneNormalized,
            },
            addressId: address?.id ?? null,
            deliveryAddressSnapshot: addressSnapshot(address),
            dineInLabel: data.fulfillmentMode === "dine_in" ? data.dineInLabel : null,
            partySize: data.fulfillmentMode === "dine_in" ? data.partySize ?? null : null,
            subtotalAmount: toMoneyValue(subtotalAmount),
            discountAmount: toMoneyValue(discountAmount),
            packagingAmount: "0.00",
            deliveryAmount: "0.00",
            taxAmount: toMoneyValue(taxAmount),
            roundingAmount: "0.00",
            totalAmount: toMoneyValue(totalAmount),
            paymentStatus: orderPaymentStatusFor(totalAmount, 0),
            notes: data.notes,
            internalNotes: data.internalNotes,
          })
          .returning({ id: orders.id });

        await tx.insert(orderItems).values(
          normalizedItems.map(({ input: item, variant, totals }) => ({
            tenantId,
            orderId: createdOrder.id,
            menuItemId: variant.menuItemId,
            variantId: variant.variantId,
            categoryId: variant.categoryId,
            itemName: variant.itemName,
            variantName: variant.variantName,
            categoryName: variant.categoryName,
            pricingUnit: variant.pricingUnit,
            quantity: item.quantity.toFixed(3),
            unitPrice: variant.price,
            discountAmount: toMoneyValue(item.discountAmount),
            taxRateSnapshot: toMoneyValue(item.taxRate),
            taxAmount: toMoneyValue(totals.taxAmount),
            lineTotal: toMoneyValue(totals.lineTotal),
            selectedOptionsSnapshot: [],
            menuItemSnapshot: {
              menuItemId: variant.menuItemId,
              variantId: variant.variantId,
              itemName: variant.itemName,
              variantName: variant.variantName,
              categoryName: variant.categoryName,
              prepTimeMinutes: variant.prepTimeMinutes,
            },
            customerNote: item.customerNote,
            kitchenNote: item.kitchenNote,
          })),
        );

        return createdOrder;
      });

      revalidateOrderPaths(order.id);
      return { id: order.id };
    } catch (error) {
      if (attempt < 5 && isUniqueOrderNumberError(error)) {
        continue;
      }

      const message = error instanceof Error ? error.message : "Order could not be saved.";

      if (message.includes("duplicate") || message.includes("customers_tenant_phone_normalized_idx")) {
        throw new Error("A customer with this phone number already exists. Search and select that customer instead.");
      }

      if (message.includes("not found") || message.includes("required") || message.includes("available")) {
        throw error;
      }

      throw new Error("Order could not be saved. Check the details and try again.");
    }
  }

  throw new Error("Order number could not be generated. Try again.");
}

export async function updateOrder(input: UpdateOrderInput) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const data = updateOrderInputSchema.parse(input);

  const [existingOrder] = await db
    .select({
      id: orders.id,
      customerId: orders.customerId,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, data.id)))
    .limit(1);

  if (!existingOrder) {
    throw new Error("Order was not found for this tenant.");
  }

  if (data.fulfillmentMode === "delivery" && !data.deliveryAddressSnapshot) {
    throw new Error("Delivery orders require a delivery address snapshot.");
  }

  if (data.fulfillmentMode === "dine_in" && !data.dineInLabel) {
    throw new Error("Dine-in orders require a table or dine-in label.");
  }

  await getExistingCustomer(tenantId, data.customerSnapshot.id);

  if (data.deliveryAddressSnapshot?.id) {
    await getExistingAddress(tenantId, data.customerSnapshot.id, data.deliveryAddressSnapshot.id);
  }

  const slot = await getTenantSlot(tenantId, data.slotId);
  const variantsById = await getTenantVariants(
    tenantId,
    Array.from(new Set(data.items.map((item) => item.variantId))),
  );

  const normalizedItems = data.items.map((item) => {
    const variant = variantsById.get(item.variantId);

    if (!variant || variant.menuItemId !== item.menuItemId || variant.categoryId !== item.categoryId) {
      throw new Error("One or more order items are no longer available.");
    }

    return { input: item, variant, totals: lineTotalFor(item, variant) };
  });

  const subtotalAmount = normalizedItems.reduce((sum, item) => sum + item.totals.gross, 0);
  const discountAmount = data.items.reduce((sum, item) => sum + item.discountAmount, 0);
  const taxAmount = normalizedItems.reduce((sum, item) => sum + item.totals.taxAmount, 0);
  const totalAmount = normalizedItems.reduce((sum, item) => sum + item.totals.lineTotal, 0);

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({
        customerId: data.customerSnapshot.id,
        source: data.source,
        fulfillmentMode: data.fulfillmentMode,
        status: data.status,
        scheduledDate: data.scheduledDate,
        slotId: slot?.id ?? null,
        slotName: slot?.name ?? null,
        slotStartTime: slot?.startTime ?? null,
        slotEndTime: slot?.endTime ?? null,
        requestedTime: data.requestedTime,
        customerName: data.customerSnapshot.name,
        customerPhone: data.customerSnapshot.phone,
        customerPhoneNormalized: data.customerSnapshot.phoneNormalized,
        customerSnapshot: data.customerSnapshot,
        addressId: data.fulfillmentMode === "delivery" ? data.deliveryAddressSnapshot?.id ?? null : null,
        deliveryAddressSnapshot: data.fulfillmentMode === "delivery" ? data.deliveryAddressSnapshot : null,
        dineInLabel: data.fulfillmentMode === "dine_in" ? data.dineInLabel : null,
        partySize: data.fulfillmentMode === "dine_in" ? data.partySize ?? null : null,
        subtotalAmount: toMoneyValue(subtotalAmount),
        discountAmount: toMoneyValue(discountAmount),
        taxAmount: toMoneyValue(taxAmount),
        totalAmount: toMoneyValue(totalAmount),
        notes: data.notes,
        internalNotes: data.internalNotes,
        updatedAt: new Date(),
      })
      .where(and(eq(orders.tenantId, tenantId), eq(orders.id, data.id)));

    await tx.delete(orderItems).where(and(eq(orderItems.tenantId, tenantId), eq(orderItems.orderId, data.id)));

    await tx.insert(orderItems).values(
      normalizedItems.map(({ input: item, variant, totals }) => ({
        tenantId,
        orderId: data.id,
        menuItemId: variant.menuItemId,
        variantId: variant.variantId,
        categoryId: variant.categoryId,
        itemName: item.menuItemSnapshot?.itemName ?? variant.itemName,
        variantName: item.menuItemSnapshot?.variantName ?? variant.variantName,
        categoryName: item.menuItemSnapshot?.categoryName ?? variant.categoryName,
        pricingUnit: variant.pricingUnit,
        quantity: item.quantity.toFixed(3),
        unitPrice: variant.price,
        discountAmount: toMoneyValue(item.discountAmount),
        taxRateSnapshot: toMoneyValue(item.taxRate),
        taxAmount: toMoneyValue(totals.taxAmount),
        lineTotal: toMoneyValue(totals.lineTotal),
        selectedOptionsSnapshot: (item.selectedOptionsSnapshot ?? []).map((option) => ({
          groupName: option.groupName,
          optionName: option.optionName,
          priceDelta: option.priceDelta ?? undefined,
        })),
        menuItemSnapshot: item.menuItemSnapshot ?? {
          menuItemId: variant.menuItemId,
          variantId: variant.variantId,
          itemName: variant.itemName,
          variantName: variant.variantName,
          categoryName: variant.categoryName,
          prepTimeMinutes: variant.prepTimeMinutes,
        },
        customerNote: item.customerNote,
        kitchenNote: item.kitchenNote,
      })),
    );
  });

  const paymentStatus = await refreshOrderPaymentStatus(tenantId, data.id, totalAmount);
  revalidateOrderPaths(data.id, existingOrder.customerId);
  revalidateOrderPaths(data.id, data.customerSnapshot.id);

  return { id: data.id, paymentStatus };
}

export async function refreshOrderCustomerSnapshot(id: string) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const orderId = idSchema.parse(id);

  const [order] = await db
    .select({
      id: orders.id,
      customerId: orders.customerId,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)))
    .limit(1);

  if (!order) {
    throw new Error("Order was not found for this tenant.");
  }

  const customer = await getExistingCustomer(tenantId, order.customerId);

  await db
    .update(orders)
    .set({
      customerName: customer.name,
      customerPhone: customer.phone,
      customerPhoneNormalized: customer.phoneNormalized,
      customerSnapshot: customer,
      updatedAt: new Date(),
    })
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)));

  revalidateOrderPaths(orderId, customer.id);
  return { id: orderId };
}

export async function refreshOrderAddressSnapshot(id: string) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const orderId = idSchema.parse(id);

  const [order] = await db
    .select({
      id: orders.id,
      addressId: orders.addressId,
      customerId: orders.customerId,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)))
    .limit(1);

  if (!order) {
    throw new Error("Order was not found for this tenant.");
  }

  if (!order.addressId) {
    throw new Error("Order does not have a live address link.");
  }

  const address = await getExistingAddress(tenantId, order.customerId, order.addressId);

  await db
    .update(orders)
    .set({ deliveryAddressSnapshot: addressSnapshot(address), updatedAt: new Date() })
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)));

  revalidateOrderPaths(orderId, order.customerId);
  return { id: orderId };
}

export async function refreshOrderItemMenuSnapshot(orderIdInput: string, orderItemIdInput: string) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const orderId = idSchema.parse(orderIdInput);
  const orderItemId = idSchema.parse(orderItemIdInput);

  const [item] = await db
    .select({
      id: orderItems.id,
      menuItemId: orderItems.menuItemId,
      variantId: orderItems.variantId,
      categoryId: orderItems.categoryId,
    })
    .from(orderItems)
    .where(and(eq(orderItems.tenantId, tenantId), eq(orderItems.orderId, orderId), eq(orderItems.id, orderItemId)))
    .limit(1);

  if (!item?.variantId || !item.menuItemId || !item.categoryId) {
    throw new Error("Order item does not have a live menu link.");
  }

  const variants = await getTenantVariants(tenantId, [item.variantId]);
  const variant = variants.get(item.variantId);

  if (!variant || variant.menuItemId !== item.menuItemId || variant.categoryId !== item.categoryId) {
    throw new Error("Menu item is no longer available.");
  }

  await db
    .update(orderItems)
    .set({
      itemName: variant.itemName,
      variantName: variant.variantName,
      categoryName: variant.categoryName,
      menuItemSnapshot: {
        menuItemId: variant.menuItemId,
        variantId: variant.variantId,
        itemName: variant.itemName,
        variantName: variant.variantName,
        categoryName: variant.categoryName,
        prepTimeMinutes: variant.prepTimeMinutes,
      },
    })
    .where(and(eq(orderItems.tenantId, tenantId), eq(orderItems.orderId, orderId), eq(orderItems.id, orderItemId)));

  revalidateOrderPaths(orderId);
  return { id: orderItemId };
}

export async function deleteOrder(id: string) {
  await assertRegularOrdersEnabled();
  const tenantId = await getAuthenticatedTenantId();
  const orderId = idSchema.parse(id);

  const [order] = await db
    .delete(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)))
    .returning({ id: orders.id });

  if (!order) {
    throw new Error("Order was not found for this tenant.");
  }

  revalidateOrderPaths(order.id);
  return { id: order.id };
}
