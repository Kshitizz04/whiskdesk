import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  db,
  menuCategories,
  menuItemCustomFields,
  menuItemCustomFieldValues,
  menuItemVariants,
  menuItems,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type MenuCustomFieldType = "text" | "number" | "boolean";
export type MenuCustomValue = string | number | boolean | null;

export type MenuCategoryDto = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
};

export type MenuCustomFieldDto = {
  id: string;
  key: string;
  label: string;
  fieldType: MenuCustomFieldType;
  isRequired: boolean;
  showOnStorefront: boolean;
  showOnWhatsapp: boolean;
  sortOrder: number;
};

export type MenuItemVariantDto = {
  id: string;
  name: string;
  price: string;
  pricingUnit: string;
  sortOrder: number;
  isDefault: boolean;
};

export type MenuItemDto = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  basePrice: string;
  pricingUnit: string;
  prepTimeMinutes: number | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  variants: MenuItemVariantDto[];
  customValues: Record<string, MenuCustomValue>;
};

export type MenuManagementData =
  | {
      status: "authenticated";
      categories: MenuCategoryDto[];
      customFields: MenuCustomFieldDto[];
      items: MenuItemDto[];
    }
  | { status: "unauthenticated" | "missing_tenant"; categories: []; customFields: []; items: [] };

function valueForField(
  field: MenuCustomFieldDto | undefined,
  value: {
    textValue: string | null;
    numberValue: string | null;
    booleanValue: boolean | null;
  },
): MenuCustomValue {
  if (!field) {
    return null;
  }

  if (field.fieldType === "number") {
    return value.numberValue === null ? null : Number(value.numberValue);
  }

  if (field.fieldType === "boolean") {
    return value.booleanValue;
  }

  return value.textValue;
}

export async function getMenuManagementData(): Promise<MenuManagementData> {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", categories: [], customFields: [], items: [] };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", categories: [], customFields: [], items: [] };
  }

  const tenantId = getCurrentTenantId(user);
  const [categoryRows, customFieldRows, itemRows, customValueRows, variantRows] = await Promise.all([
    db
      .select()
      .from(menuCategories)
      .where(eq(menuCategories.tenantId, tenantId))
      .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name)),
    db
      .select()
      .from(menuItemCustomFields)
      .where(eq(menuItemCustomFields.tenantId, tenantId))
      .orderBy(asc(menuItemCustomFields.sortOrder), asc(menuItemCustomFields.label)),
    db
      .select({
        id: menuItems.id,
        categoryId: menuItems.categoryId,
        categoryName: menuCategories.name,
        name: menuItems.name,
        description: menuItems.description,
        basePrice: menuItemVariants.price,
        pricingUnit: menuItemVariants.pricingUnit,
        prepTimeMinutes: menuItems.prepTimeMinutes,
        imageUrl: menuItems.imageUrl,
        sortOrder: menuItems.sortOrder,
        isActive: menuItems.isActive,
      })
      .from(menuItems)
      .innerJoin(
        menuCategories,
        and(eq(menuItems.categoryId, menuCategories.id), eq(menuCategories.tenantId, tenantId)),
      )
      .leftJoin(
        menuItemVariants,
        and(
          eq(menuItemVariants.tenantId, tenantId),
          eq(menuItemVariants.menuItemId, menuItems.id),
          eq(menuItemVariants.isDefault, true),
        ),
      )
      .where(eq(menuItems.tenantId, tenantId))
      .orderBy(asc(menuCategories.sortOrder), asc(menuItems.sortOrder), asc(menuItems.name)),
    db
      .select({
        menuItemId: menuItemCustomFieldValues.menuItemId,
        fieldId: menuItemCustomFieldValues.fieldId,
        textValue: menuItemCustomFieldValues.textValue,
        numberValue: menuItemCustomFieldValues.numberValue,
        booleanValue: menuItemCustomFieldValues.booleanValue,
      })
      .from(menuItemCustomFieldValues)
      .where(eq(menuItemCustomFieldValues.tenantId, tenantId)),
    db
      .select({
        id: menuItemVariants.id,
        menuItemId: menuItemVariants.menuItemId,
        name: menuItemVariants.name,
        price: menuItemVariants.price,
        pricingUnit: menuItemVariants.pricingUnit,
        sortOrder: menuItemVariants.sortOrder,
        isDefault: menuItemVariants.isDefault,
      })
      .from(menuItemVariants)
      .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.isActive, true)))
      .orderBy(desc(menuItemVariants.isDefault), asc(menuItemVariants.sortOrder), asc(menuItemVariants.name)),
  ]);

  const itemCounts = new Map<string, number>();

  for (const item of itemRows) {
    itemCounts.set(item.categoryId, (itemCounts.get(item.categoryId) ?? 0) + 1);
  }

  const customFields: MenuCustomFieldDto[] = customFieldRows.map((field) => ({
    id: field.id,
    key: field.key,
    label: field.label,
    fieldType: field.fieldType,
    isRequired: field.isRequired,
    showOnStorefront: field.showOnStorefront,
    showOnWhatsapp: field.showOnWhatsapp,
    sortOrder: field.sortOrder,
  }));
  const customFieldsById = new Map(customFields.map((field) => [field.id, field]));
  const valuesByItemId = new Map<string, Record<string, MenuCustomValue>>();
  const variantsByItemId = new Map<string, MenuItemVariantDto[]>();

  for (const variant of variantRows) {
    const itemVariants = variantsByItemId.get(variant.menuItemId) ?? [];
    itemVariants.push({
      id: variant.id,
      name: variant.name,
      price: variant.price,
      pricingUnit: variant.pricingUnit,
      sortOrder: variant.sortOrder,
      isDefault: variant.isDefault,
    });
    variantsByItemId.set(variant.menuItemId, itemVariants);
  }

  for (const value of customValueRows) {
    const field = customFieldsById.get(value.fieldId);

    if (!field) {
      continue;
    }

    const itemValues = valuesByItemId.get(value.menuItemId) ?? {};
    itemValues[value.fieldId] = valueForField(field, value);
    valuesByItemId.set(value.menuItemId, itemValues);
  }

  return {
    status: "authenticated",
    categories: categoryRows.map((category) => ({
      id: category.id,
      name: category.name,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      itemCount: itemCounts.get(category.id) ?? 0,
    })),
    customFields,
    items: itemRows.map((item) => {
      const variants = variantsByItemId.get(item.id) ?? [];
      const defaultVariant = variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;

      return {
        id: item.id,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        name: item.name,
        description: item.description,
        basePrice: defaultVariant?.price ?? item.basePrice ?? "0.00",
        pricingUnit: defaultVariant?.pricingUnit ?? item.pricingUnit ?? "piece",
        prepTimeMinutes: item.prepTimeMinutes,
        imageUrl: item.imageUrl,
        sortOrder: item.sortOrder,
        isActive: item.isActive,
        variants,
        customValues: valuesByItemId.get(item.id) ?? {},
      };
    }),
  };
}
