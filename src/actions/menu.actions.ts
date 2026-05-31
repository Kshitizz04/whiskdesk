"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  db,
  mediaAssets,
  menuCategories,
  menuItemCustomFields,
  menuItemCustomFieldValues,
  menuItemVariants,
  menuItems,
} from "@/lib/db";
import { mediaDeleteAfter } from "@/lib/media/cleanup";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const menuPaths = [
  "/organisation/menu",
  "/organisation/menu/items",
  "/organisation/menu/categories",
  "/organisation/menu/custom-fields",
];

const idSchema = z.string().uuid();
const sortOrderSchema = z.coerce.number().int().min(0).max(9999);
const fieldTypeSchema = z.enum(["text", "number", "boolean"]);

const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(80),
  sortOrder: sortOrderSchema,
  isActive: z.boolean(),
});

const customFieldInputSchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Field key is required.")
    .max(60)
    .regex(/^[a-z][a-z0-9_]*$/, "Field key must start with a letter and use letters, numbers, or underscores."),
  label: z.string().trim().min(1, "Field label is required.").max(80),
  fieldType: fieldTypeSchema,
  isRequired: z.boolean(),
  showOnStorefront: z.boolean(),
  showOnWhatsapp: z.boolean(),
  sortOrder: sortOrderSchema,
});

const menuItemInputSchema = z.object({
  categoryId: idSchema,
  name: z.string().trim().min(1, "Item name is required.").max(120),
  description: z.string().trim().max(500).nullable(),
  basePrice: z.coerce.number().positive("Price must be greater than zero.").max(99999999),
  pricingUnit: z.string().trim().min(1, "Pricing unit is required.").max(40),
  prepTimeMinutes: z.coerce.number().int().min(0).max(1440).nullable(),
  sortOrder: sortOrderSchema,
  isActive: z.boolean(),
  customValues: z.record(idSchema, z.unknown()),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;
export type CustomFieldInput = z.input<typeof customFieldInputSchema>;
export type MenuItemInput = z.input<typeof menuItemInputSchema>;

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage menu data.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return getCurrentTenantId(user);
}

function revalidateMenu() {
  for (const path of menuPaths) {
    revalidatePath(path);
  }
}

function toMoneyValue(value: number) {
  return value.toFixed(2);
}

async function assertTenantCategory(tenantId: string, categoryId: string) {
  const [category] = await db
    .select({ id: menuCategories.id })
    .from(menuCategories)
    .where(and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, categoryId)))
    .limit(1);

  if (!category) {
    throw new Error("Category was not found for this tenant.");
  }
}

async function queueMenuItemImagesForDeletion(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  tenantId: string,
  itemIds: string[],
) {
  if (itemIds.length === 0) {
    return;
  }

  await tx
    .update(mediaAssets)
    .set({
      status: "pending_delete",
      deleteAfter: mediaDeleteAfter(),
      deletedAt: null,
      deleteError: null,
    })
    .where(
      and(
        eq(mediaAssets.tenantId, tenantId),
        eq(mediaAssets.ownerType, "menu_item"),
        inArray(mediaAssets.ownerId, itemIds),
        eq(mediaAssets.usage, "menu_item_image"),
        isNull(mediaAssets.deletedAt),
      ),
    );
}

async function getTenantCustomFields(tenantId: string) {
  return db
    .select({
      id: menuItemCustomFields.id,
      fieldType: menuItemCustomFields.fieldType,
      isRequired: menuItemCustomFields.isRequired,
      label: menuItemCustomFields.label,
    })
    .from(menuItemCustomFields)
    .where(eq(menuItemCustomFields.tenantId, tenantId));
}

type NormalizedCustomFieldValue = {
  fieldId: string;
  textValue: string | null;
  numberValue: string | null;
  booleanValue: boolean | null;
};

function normalizeCustomFieldValues(
  fields: Awaited<ReturnType<typeof getTenantCustomFields>>,
  rawValues: Record<string, unknown>,
): NormalizedCustomFieldValue[] {
  return fields.flatMap<NormalizedCustomFieldValue>((field) => {
    const rawValue = rawValues[field.id];

    if (field.fieldType === "text") {
      const value = typeof rawValue === "string" ? rawValue.trim() : "";

      if (!value) {
        if (field.isRequired) {
          throw new Error(`${field.label} is required.`);
        }

        return [];
      }

      return [{ fieldId: field.id, textValue: value, numberValue: null, booleanValue: null }];
    }

    if (field.fieldType === "number") {
      if (rawValue === "" || rawValue === null || rawValue === undefined) {
        if (field.isRequired) {
          throw new Error(`${field.label} is required.`);
        }

        return [];
      }

      const value = Number(rawValue);

      if (!Number.isFinite(value)) {
        throw new Error(`${field.label} must be a number.`);
      }

      return [
        {
          fieldId: field.id,
          textValue: null,
          numberValue: toMoneyValue(value),
          booleanValue: null,
        },
      ];
    }

    if (typeof rawValue !== "boolean") {
      if (field.isRequired) {
        throw new Error(`${field.label} is required.`);
      }

      return [];
    }

    return [{ fieldId: field.id, textValue: null, numberValue: null, booleanValue: rawValue }];
  });
}

export async function createCategory(input: CategoryInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = categoryInputSchema.parse(input);

  const [category] = await db
    .insert(menuCategories)
    .values({ tenantId, ...data })
    .returning({ id: menuCategories.id });

  revalidateMenu();
  return { id: category.id };
}

export async function updateCategory(id: string, input: CategoryInput) {
  const tenantId = await getAuthenticatedTenantId();
  const categoryId = idSchema.parse(id);
  const data = categoryInputSchema.parse(input);

  const [category] = await db
    .update(menuCategories)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, categoryId)))
    .returning({ id: menuCategories.id });

  if (!category) {
    throw new Error("Category was not found for this tenant.");
  }

  revalidateMenu();
  return { id: category.id };
}

export async function setCategoryActive(id: string, isActive: boolean) {
  const tenantId = await getAuthenticatedTenantId();
  const categoryId = idSchema.parse(id);

  const [category] = await db
    .update(menuCategories)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, categoryId)))
    .returning({ id: menuCategories.id });

  if (!category) {
    throw new Error("Category was not found for this tenant.");
  }

  revalidateMenu();
  return { id: category.id };
}

export async function deleteCategory(id: string, confirmation: string) {
  if (confirmation !== "CONFIRM") {
    throw new Error("Type CONFIRM to delete this category.");
  }

  const tenantId = await getAuthenticatedTenantId();
  const categoryId = idSchema.parse(id);

  const category = await db.transaction(async (tx) => {
    const itemRows = await tx
      .select({ id: menuItems.id })
      .from(menuItems)
      .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.categoryId, categoryId)));

    await queueMenuItemImagesForDeletion(
      tx,
      tenantId,
      itemRows.map((item) => item.id),
    );

    const [deletedCategory] = await tx
      .delete(menuCategories)
      .where(and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, categoryId)))
      .returning({ id: menuCategories.id });

    return deletedCategory;
  });

  if (!category) {
    throw new Error("Category was not found for this tenant.");
  }

  revalidateMenu();
  return { id: category.id };
}

export async function createCustomField(input: CustomFieldInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = customFieldInputSchema.parse(input);

  const [field] = await db
    .insert(menuItemCustomFields)
    .values({ tenantId, ...data })
    .returning({ id: menuItemCustomFields.id });

  revalidateMenu();
  return { id: field.id };
}

export async function updateCustomField(id: string, input: CustomFieldInput) {
  const tenantId = await getAuthenticatedTenantId();
  const fieldId = idSchema.parse(id);
  const data = customFieldInputSchema.parse(input);
  const [existingField] = await db
    .select({ fieldType: menuItemCustomFields.fieldType })
    .from(menuItemCustomFields)
    .where(and(eq(menuItemCustomFields.tenantId, tenantId), eq(menuItemCustomFields.id, fieldId)))
    .limit(1);

  if (!existingField) {
    throw new Error("Custom field was not found for this tenant.");
  }

  const [field] = await db
    .update(menuItemCustomFields)
    .set({ ...data, fieldType: existingField.fieldType, updatedAt: new Date() })
    .where(and(eq(menuItemCustomFields.tenantId, tenantId), eq(menuItemCustomFields.id, fieldId)))
    .returning({ id: menuItemCustomFields.id });

  revalidateMenu();
  return { id: field.id };
}

export async function deleteCustomField(id: string) {
  const tenantId = await getAuthenticatedTenantId();
  const fieldId = idSchema.parse(id);

  const [field] = await db
    .delete(menuItemCustomFields)
    .where(and(eq(menuItemCustomFields.tenantId, tenantId), eq(menuItemCustomFields.id, fieldId)))
    .returning({ id: menuItemCustomFields.id });

  if (!field) {
    throw new Error("Custom field was not found for this tenant.");
  }

  revalidateMenu();
  return { id: field.id };
}

export async function createMenuItem(input: MenuItemInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = menuItemInputSchema.parse(input);

  await assertTenantCategory(tenantId, data.categoryId);

  const fields = await getTenantCustomFields(tenantId);
  const customValues = normalizeCustomFieldValues(fields, data.customValues);

  const item = await db.transaction(async (tx) => {
    const [createdItem] = await tx
      .insert(menuItems)
      .values({
        tenantId,
        categoryId: data.categoryId,
        name: data.name,
        description: data.description || null,
        prepTimeMinutes: data.prepTimeMinutes,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      })
      .returning({ id: menuItems.id });

    await tx.insert(menuItemVariants).values({
      tenantId,
      menuItemId: createdItem.id,
      name: "Regular",
      price: toMoneyValue(data.basePrice),
      pricingUnit: data.pricingUnit,
      isDefault: true,
      isActive: data.isActive,
    });

    if (customValues.length > 0) {
      await tx.insert(menuItemCustomFieldValues).values(
        customValues.map((value) => ({
          tenantId,
          menuItemId: createdItem.id,
          ...value,
        })),
      );
    }

    return createdItem;
  });

  revalidateMenu();
  return { id: item.id };
}

export async function updateMenuItem(id: string, input: MenuItemInput) {
  const tenantId = await getAuthenticatedTenantId();
  const itemId = idSchema.parse(id);
  const data = menuItemInputSchema.parse(input);

  await assertTenantCategory(tenantId, data.categoryId);

  const fields = await getTenantCustomFields(tenantId);
  const customValues = normalizeCustomFieldValues(fields, data.customValues);

  const item = await db.transaction(async (tx) => {
    const [updatedItem] = await tx
      .update(menuItems)
      .set({
        categoryId: data.categoryId,
        name: data.name,
        description: data.description || null,
        prepTimeMinutes: data.prepTimeMinutes,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        updatedAt: new Date(),
      })
      .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, itemId)))
      .returning({ id: menuItems.id });

    if (!updatedItem) {
      throw new Error("Menu item was not found for this tenant.");
    }

    const [defaultVariant] = await tx
      .select({ id: menuItemVariants.id })
      .from(menuItemVariants)
      .where(
        and(
          eq(menuItemVariants.tenantId, tenantId),
          eq(menuItemVariants.menuItemId, itemId),
          eq(menuItemVariants.isDefault, true),
        ),
      )
      .limit(1);

    if (defaultVariant) {
      await tx
        .update(menuItemVariants)
        .set({
          price: toMoneyValue(data.basePrice),
          pricingUnit: data.pricingUnit,
          isActive: data.isActive,
          updatedAt: new Date(),
        })
        .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.id, defaultVariant.id)));
    } else {
      await tx.insert(menuItemVariants).values({
        tenantId,
        menuItemId: itemId,
        name: "Regular",
        price: toMoneyValue(data.basePrice),
        pricingUnit: data.pricingUnit,
        isDefault: true,
        isActive: data.isActive,
      });
    }

    await tx
      .delete(menuItemCustomFieldValues)
      .where(
        and(
          eq(menuItemCustomFieldValues.tenantId, tenantId),
          eq(menuItemCustomFieldValues.menuItemId, itemId),
        ),
      );

    if (customValues.length > 0) {
      await tx.insert(menuItemCustomFieldValues).values(
        customValues.map((value) => ({
          tenantId,
          menuItemId: itemId,
          ...value,
        })),
      );
    }

    return updatedItem;
  });

  revalidateMenu();
  return { id: item.id };
}

export async function setMenuItemActive(id: string, isActive: boolean) {
  const tenantId = await getAuthenticatedTenantId();
  const itemId = idSchema.parse(id);

  const [item] = await db
    .update(menuItems)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, itemId)))
    .returning({ id: menuItems.id });

  if (!item) {
    throw new Error("Menu item was not found for this tenant.");
  }

  await db
    .update(menuItemVariants)
    .set({ isActive, updatedAt: new Date() })
    .where(
      and(
        eq(menuItemVariants.tenantId, tenantId),
        eq(menuItemVariants.menuItemId, itemId),
        eq(menuItemVariants.isDefault, true),
      ),
    );

  revalidateMenu();
  return { id: item.id };
}

export async function deleteMenuItem(id: string) {
  const tenantId = await getAuthenticatedTenantId();
  const itemId = idSchema.parse(id);

  const item = await db.transaction(async (tx) => {
    await queueMenuItemImagesForDeletion(tx, tenantId, [itemId]);

    const [deletedItem] = await tx
      .delete(menuItems)
      .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, itemId)))
      .returning({ id: menuItems.id });

    return deletedItem;
  });

  if (!item) {
    throw new Error("Menu item was not found for this tenant.");
  }

  revalidateMenu();
  return { id: item.id };
}
