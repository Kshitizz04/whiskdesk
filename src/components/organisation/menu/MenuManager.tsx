"use client";

import {
  ArrowDown,
  ArrowUp,
  Archive,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImageIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  createCategory,
  createCustomField,
  createMenuItem,
  deleteCategory,
  deleteCustomField,
  deleteMenuItem,
  setCategoryActive,
  setMenuItemActive,
  updateCategory,
  updateCustomField,
  updateMenuItem,
  type CategoryInput,
  type CustomFieldInput,
  type MenuItemInput,
} from "@/actions/menu.actions";
import { ImageUpload } from "@/components/media/ImageUpload";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Toggle } from "@/components/ui/toggle";
import useIsDesktop from "@/hooks/useIsDesktop";
import type {
  MenuCategoryDto,
  MenuCustomFieldDto,
  MenuCustomFieldType,
  MenuItemDto,
} from "@/lib/menu/menu-data";
import type { OrganisationMenuSection } from "@/lib/navigation/organisation-nav";
import { cn, formatINR } from "@/lib/utils";

type MenuManagerProps = {
  categories: MenuCategoryDto[];
  customFields: MenuCustomFieldDto[];
  items: MenuItemDto[];
  section: OrganisationMenuSection;
};

type DrawerState =
  | { kind: "category"; category: MenuCategoryDto | null }
  | { kind: "field"; field: MenuCustomFieldDto | null }
  | { kind: "item"; item: MenuItemDto | null }
  | null;

type DeleteState =
  | { kind: "category"; category: MenuCategoryDto }
  | { kind: "field"; field: MenuCustomFieldDto }
  | { kind: "item"; item: MenuItemDto }
  | null;

type CategoryFormState = {
  name: string;
  sortOrder: string;
  isActive: boolean;
};

type FieldFormState = {
  key: string;
  label: string;
  fieldType: MenuCustomFieldType;
  isRequired: boolean;
  showOnStorefront: boolean;
  showOnWhatsapp: boolean;
  sortOrder: string;
};

type ItemVariantFormState = {
  id?: string;
  name: string;
  price: string;
  pricingUnit: string;
};

type ItemFormState = {
  categoryId: string;
  name: string;
  description: string;
  variants: ItemVariantFormState[];
  prepTimeMinutes: string;
  sortOrder: string;
  isActive: boolean;
  customValues: Record<string, string | boolean>;
};

const fieldTypeOptions: ComboboxOption[] = [
  { label: "Text", value: "text" },
  { label: "Number", value: "number" },
  { label: "Yes / no", value: "boolean" },
];

const basePricingUnitOptions: ComboboxOption[] = [
  { label: "Piece", value: "piece" },
  { label: "Box", value: "box" },
  { label: "Dozen", value: "dozen" },
  { label: "Kg", value: "kg" },
  { label: "Tray", value: "tray" },
  { label: "Serving", value: "serving" },
];

function fieldKeyFromLabel(label: string) {
  const key = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return /^[a-z]/.test(key) ? key : key ? `field_${key}` : "";
}

function inputClasses(className?: string) {
  return cn(
    "min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function textareaClasses(className?: string) {
  return cn(
    "min-h-20 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

function CheckboxRow({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <span className="text-sm font-semibold text-foreground">{label}</span>
    </label>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return <Badge variant={active ? "success" : "muted"}>{active ? "Active" : "Inactive"}</Badge>;
}

function TooltipIconButton({
  children,
  label,
  variant = "outline",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={label} size="icon" type="button" variant={variant} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function categoryFormFrom(category: MenuCategoryDto | null): CategoryFormState {
  return {
    name: category?.name ?? "",
    sortOrder: String(category?.sortOrder ?? 0),
    isActive: category?.isActive ?? true,
  };
}

function fieldFormFrom(field: MenuCustomFieldDto | null): FieldFormState {
  return {
    key: field?.key ?? "",
    label: field?.label ?? "",
    fieldType: field?.fieldType ?? "text",
    isRequired: field?.isRequired ?? false,
    showOnStorefront: field?.showOnStorefront ?? true,
    showOnWhatsapp: field?.showOnWhatsapp ?? true,
    sortOrder: String(field?.sortOrder ?? 0),
  };
}

function newVariantFormState(): ItemVariantFormState {
  return {
    name: "Regular",
    price: "",
    pricingUnit: "piece",
  };
}

function itemFormFrom(
  item: MenuItemDto | null,
  categories: MenuCategoryDto[],
  customFields: MenuCustomFieldDto[],
): ItemFormState {
  const variants =
    item && item.variants.length > 0
      ? item.variants.map((variant) => ({
          id: variant.id,
          name: variant.name,
          price: variant.price,
          pricingUnit: variant.pricingUnit,
        }))
      : [newVariantFormState()];

  return {
    categoryId: item?.categoryId ?? categories.find((category) => category.isActive)?.id ?? categories[0]?.id ?? "",
    name: item?.name ?? "",
    description: item?.description ?? "",
    variants,
    prepTimeMinutes:
      item?.prepTimeMinutes === null || item?.prepTimeMinutes === undefined
        ? ""
        : String(item.prepTimeMinutes),
    sortOrder: String(item?.sortOrder ?? 0),
    isActive: item?.isActive ?? true,
    customValues: Object.fromEntries(
      customFields.map((field) => {
        const value = item?.customValues[field.id];

        if (field.fieldType === "boolean") {
          return [field.id, typeof value === "boolean" ? value : false];
        }

        return [field.id, value === null || value === undefined ? "" : String(value)];
      }),
    ),
  };
}

function compactValue(field: MenuCustomFieldDto, item: MenuItemDto) {
  const value = item.customValues[field.id];

  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (field.fieldType === "boolean") {
    return value ? "Yes" : "No";
  }

  return String(value);
}

export function MenuManager({ categories, customFields, items, section }: MenuManagerProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [deleteState, setDeleteState] = useState<DeleteState>(null);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>(categoryFormFrom(null));
  const [fieldForm, setFieldForm] = useState<FieldFormState>(fieldFormFrom(null));
  const [itemForm, setItemForm] = useState<ItemFormState>(itemFormFrom(null, categories, customFields));
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [confirmText, setConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  console.log("filtered items", items)

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: category.name, value: category.id })),
    [categories],
  );
  const itemsByCategory = useMemo(() => {
    const filteredItems =
      categoryFilter === "all" ? items : items.filter((item) => item.categoryId === categoryFilter);

    return categories
      .map((category) => ({
        category,
        items: filteredItems.filter((item) => item.categoryId === category.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, categoryFilter, items]);

  function closeDrawer() {
    if (pending) {
      return;
    }

    setDrawer(null);
  }

  function openCategoryDrawer(category: MenuCategoryDto | null) {
    setCategoryForm(categoryFormFrom(category));
    setDrawer({ kind: "category", category });
  }

  function openFieldDrawer(field: MenuCustomFieldDto | null) {
    setFieldForm(fieldFormFrom(field));
    setDrawer({ kind: "field", field });
  }

  function openItemDrawer(item: MenuItemDto | null) {
    setItemForm(itemFormFrom(item, categories, customFields));
    setDrawer({ kind: "item", item });
  }

  function pricingUnitOptionsFor(pricingUnit: string) {
    if (pricingUnit && !basePricingUnitOptions.some((option) => option.value === pricingUnit)) {
      return [{ label: pricingUnit, value: pricingUnit }, ...basePricingUnitOptions];
    }

    return basePricingUnitOptions;
  }

  function updateVariant(index: number, patch: Partial<ItemVariantFormState>) {
    setItemForm((form) => ({
      ...form,
      variants: form.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, ...patch } : variant,
      ),
    }));
  }

  function addVariant() {
    setItemForm((form) => ({
      ...form,
      variants: [...form.variants, newVariantFormState()],
    }));
  }

  function removeVariant(index: number) {
    setItemForm((form) => {
      if (form.variants.length === 1) {
        return form;
      }

      return {
        ...form,
        variants: form.variants.filter((_, variantIndex) => variantIndex !== index),
      };
    });
  }

  function moveVariant(index: number, direction: -1 | 1) {
    setItemForm((form) => {
      const nextIndex = index + direction;

      if (nextIndex < 0 || nextIndex >= form.variants.length) {
        return form;
      }

      const variants = [...form.variants];
      const currentVariant = variants[index];
      variants[index] = variants[nextIndex];
      variants[nextIndex] = currentVariant;

      return { ...form, variants };
    });
  }

  async function submitAction(action: () => Promise<unknown>, successMessage: string) {
    setPending(true);

    try {
      await action();
      router.refresh();
      setDrawer(null);
      toast.success(successMessage);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  async function submitDelete(action: () => Promise<unknown>, successMessage: string) {
    setPending(true);
    setDeleteError(null);

    try {
      await action();
      router.refresh();
      setDeleteState(null);
      setConfirmText("");
      toast.success(successMessage);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setDeleteError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  function handleCategorySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: CategoryInput = {
      name: categoryForm.name,
      sortOrder: Number(categoryForm.sortOrder || 0),
      isActive: categoryForm.isActive,
    };
    const editingCategoryId = drawer?.kind === "category" ? drawer.category?.id : null;

    void submitAction(
      () => (editingCategoryId ? updateCategory(editingCategoryId, input) : createCategory(input)),
      editingCategoryId ? "Category updated." : "Category created.",
    );
  }

  function handleFieldSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: CustomFieldInput = {
      key: fieldForm.key,
      label: fieldForm.label,
      fieldType: fieldForm.fieldType,
      isRequired: fieldForm.isRequired,
      showOnStorefront: fieldForm.showOnStorefront,
      showOnWhatsapp: fieldForm.showOnWhatsapp,
      sortOrder: Number(fieldForm.sortOrder || 0),
    };
    const editingFieldId = drawer?.kind === "field" ? drawer.field?.id : null;

    void submitAction(
      () => (editingFieldId ? updateCustomField(editingFieldId, input) : createCustomField(input)),
      editingFieldId ? "Custom field updated." : "Custom field created.",
    );
  }

  function handleItemSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: MenuItemInput = {
      categoryId: itemForm.categoryId,
      name: itemForm.name,
      description: itemForm.description.trim() ? itemForm.description : null,
      variants: itemForm.variants.map((variant) => ({
        ...(variant.id ? { id: variant.id } : {}),
        name: variant.name,
        price: Number(variant.price || 0),
        pricingUnit: variant.pricingUnit,
      })),
      prepTimeMinutes: itemForm.prepTimeMinutes === "" ? null : Number(itemForm.prepTimeMinutes),
      sortOrder: Number(itemForm.sortOrder || 0),
      isActive: itemForm.isActive,
      customValues: itemForm.customValues,
    };
    const editingItemId = drawer?.kind === "item" ? drawer.item?.id : null;

    void submitAction(
      () => (editingItemId ? updateMenuItem(editingItemId, input) : createMenuItem(input)),
      editingItemId ? "Menu item updated." : "Menu item created.",
    );
  }

  const addButton =
    section === "categories" ? (
      <Button onClick={() => openCategoryDrawer(null)} size="sm" type="button">
        <Plus aria-hidden="true" className="size-4" />
        Add category
      </Button>
    ) : section === "custom-fields" ? (
      <Button onClick={() => openFieldDrawer(null)} size="sm" type="button">
        <Plus aria-hidden="true" className="size-4" />
        Add field
      </Button>
    ) : (
      <Button disabled={categories.length === 0} onClick={() => openItemDrawer(null)} size="sm" type="button">
        <Plus aria-hidden="true" className="size-4" />
        Add item
      </Button>
    );

  return (
    <TooltipProvider delayDuration={250}>
      <div className="grid gap-4">
        <div className="flex justify-end">{addButton}</div>

        {section === "items" ? (
          <div className="grid gap-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Toggle
              onPressedChange={() => setCategoryFilter("all")}
              pressed={categoryFilter === "all"}
              type="button"
            >
              <Search aria-hidden="true" className="size-4" />
              All
            </Toggle>
            {categories.map((category) => (
              <Toggle
                key={category.id}
                onPressedChange={() => setCategoryFilter(category.id)}
                pressed={categoryFilter === category.id}
                type="button"
              >
                {category.name}
              </Toggle>
            ))}
          </div>

          {categories.length === 0 ? (
            <EmptyState action={() => openCategoryDrawer(null)} actionLabel="Add category" title="Add a category first" />
          ) : items.length === 0 ? (
            <EmptyState action={() => openItemDrawer(null)} actionLabel="Add item" title="No menu items yet" />
          ) : itemsByCategory.length === 0 ? (
            <EmptyState title="No items in this category" />
          ) : (
            itemsByCategory.map((group) => (
              <section className="grid gap-2" key={group.category.id}>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-foreground">{group.category.name}</h3>
                  <StatusBadge active={group.category.isActive} />
                </div>
                <div className="grid gap-2 xl:grid-cols-2">
                  {group.items.map((item) => (
                    <article className="rounded-lg border border-border bg-card p-3 shadow-sm" key={item.id}>
                      <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] gap-3">
                        <div className="relative size-14 overflow-hidden rounded-md border border-border bg-muted">
                          {item.imageUrl ? (
                            <Image alt={item.name} className="object-cover" fill sizes="56px" src={item.imageUrl} />
                          ) : (
                            <div className="grid size-full place-items-center text-muted-foreground">
                              <ImageIcon aria-hidden="true" className="size-6" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="truncate text-sm font-bold text-foreground">{item.name}</h4>
                            <StatusBadge active={item.isActive} />
                          </div>
                          <p className="mt-1 text-sm font-semibold text-muted-foreground">
                            {formatINR(item.basePrice)} / {item.pricingUnit}
                          </p>
                          {item.description ? (
                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                              {item.description}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex gap-1">
                          <TooltipIconButton label="Edit item" onClick={() => openItemDrawer(item)}>
                            <Edit3 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                          <TooltipIconButton
                            label={item.isActive ? "Hide item" : "Show item"}
                            onClick={() =>
                              void submitDelete(
                                () => setMenuItemActive(item.id, !item.isActive),
                                item.isActive ? "Menu item hidden." : "Menu item shown.",
                              )
                            }
                          >
                            {item.isActive ? (
                              <EyeOff aria-hidden="true" className="size-4" />
                            ) : (
                              <Eye aria-hidden="true" className="size-4" />
                            )}
                          </TooltipIconButton>
                          <TooltipIconButton
                            label="Delete item"
                            onClick={() => setDeleteState({ kind: "item", item })}
                            variant="destructive-outline"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.prepTimeMinutes !== null ? (
                          <Badge variant="muted">{item.prepTimeMinutes} min</Badge>
                        ) : null}
                        {item.variants.length > 1 ? (
                          <Badge variant="outline">{item.variants.length} variants</Badge>
                        ) : null}
                        {customFields.slice(0, 4).map((field) => {
                          const value = compactValue(field, item);

                          return value ? (
                            <Badge key={field.id} variant="outline">
                              {field.label}: {value}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))
          )}
          </div>
        ) : null}

        {section === "categories" ? (
          <div className="grid gap-2">
          {categories.length === 0 ? (
            <EmptyState action={() => openCategoryDrawer(null)} actionLabel="Add category" title="No categories yet" />
          ) : (
            categories.map((category) => (
              <article
                className="grid gap-3 rounded-lg border border-border bg-card p-3 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                key={category.id}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-foreground">{category.name}</h3>
                    <StatusBadge active={category.isActive} />
                  </div>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    {category.itemCount} items | Sort {category.sortOrder}
                  </p>
                </div>
                <div className="flex gap-1">
                  <TooltipIconButton label="Edit category" onClick={() => openCategoryDrawer(category)}>
                    <Edit3 aria-hidden="true" className="size-4" />
                  </TooltipIconButton>
                  <TooltipIconButton
                    label={category.isActive ? "Deactivate category" : "Activate category"}
                    onClick={() =>
                      void submitDelete(
                        () => setCategoryActive(category.id, !category.isActive),
                        category.isActive ? "Category deactivated." : "Category activated.",
                      )
                    }
                  >
                    {category.isActive ? (
                      <Archive aria-hidden="true" className="size-4" />
                    ) : (
                      <Check aria-hidden="true" className="size-4" />
                    )}
                  </TooltipIconButton>
                  <TooltipIconButton
                    label="Delete category"
                    onClick={() => setDeleteState({ kind: "category", category })}
                    variant="destructive-outline"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </TooltipIconButton>
                </div>
              </article>
            ))
          )}
          </div>
        ) : null}

        {section === "custom-fields" ? (
          <div className="grid gap-2">
          {customFields.length === 0 ? (
            <EmptyState action={() => openFieldDrawer(null)} actionLabel="Add field" title="No custom fields yet" />
          ) : (
            customFields.map((field) => (
              <article
                className="grid gap-3 rounded-lg border border-border bg-card p-3 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                key={field.id}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-foreground">{field.label}</h3>
                    <Badge variant="muted">{field.fieldType}</Badge>
                    {field.isRequired ? <Badge variant="warning">Required</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    {field.key} | Sort {field.sortOrder}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline">Storefront {field.showOnStorefront ? "on" : "off"}</Badge>
                    <Badge variant="outline">WhatsApp {field.showOnWhatsapp ? "on" : "off"}</Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <TooltipIconButton label="Edit custom field" onClick={() => openFieldDrawer(field)}>
                    <Edit3 aria-hidden="true" className="size-4" />
                  </TooltipIconButton>
                  <TooltipIconButton
                    label="Delete custom field"
                    onClick={() => setDeleteState({ kind: "field", field })}
                    variant="destructive-outline"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </TooltipIconButton>
                </div>
              </article>
            ))
          )}
          </div>
        ) : null}
      </div>

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        open={drawer !== null}
        onOpenChange={(open) => (open ? undefined : closeDrawer())}
      >
        <DrawerContent className="h-[85dvh] md:h-dvh">
          {drawer?.kind === "category" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleCategorySubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.category ? "Edit category" : "Add category"}</DrawerTitle>
                <DrawerDescription>Group menu items for ordering and WhatsApp browsing.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setCategoryForm((form) => ({ ...form, name: event.target.value }))}
                    required
                    value={categoryForm.name}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input
                    className={inputClasses()}
                    min={0}
                    onChange={(event) => setCategoryForm((form) => ({ ...form, sortOrder: event.target.value }))}
                    type="number"
                    value={categoryForm.sortOrder}
                  />
                </label>
                <CheckboxRow
                  checked={categoryForm.isActive}
                  label="Active"
                  onChange={(isActive) => setCategoryForm((form) => ({ ...form, isActive }))}
                />
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}

          {drawer?.kind === "field" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleFieldSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.field ? "Edit custom field" : "Add custom field"}</DrawerTitle>
                <DrawerDescription>Add item details like eggless, spice level, or serving size.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Label</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => {
                      const label = event.target.value;
                      setFieldForm((form) => ({
                        ...form,
                        label,
                        key: drawer.field ? form.key : fieldKeyFromLabel(label),
                      }));
                    }}
                    required
                    value={fieldForm.label}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Key</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setFieldForm((form) => ({ ...form, key: event.target.value }))}
                    required
                    value={fieldForm.key}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Type</FieldLabel>
                  <Combobox
                    disabled={Boolean(drawer.field)}
                    onValueChange={(fieldType) =>
                      setFieldForm((form) => ({ ...form, fieldType: fieldType as MenuCustomFieldType }))
                    }
                    options={fieldTypeOptions}
                    value={fieldForm.fieldType}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input
                    className={inputClasses()}
                    min={0}
                    onChange={(event) => setFieldForm((form) => ({ ...form, sortOrder: event.target.value }))}
                    type="number"
                    value={fieldForm.sortOrder}
                  />
                </label>
                <CheckboxRow
                  checked={fieldForm.isRequired}
                  label="Required"
                  onChange={(isRequired) => setFieldForm((form) => ({ ...form, isRequired }))}
                />
                <CheckboxRow
                  checked={fieldForm.showOnStorefront}
                  label="Show on storefront"
                  onChange={(showOnStorefront) => setFieldForm((form) => ({ ...form, showOnStorefront }))}
                />
                <CheckboxRow
                  checked={fieldForm.showOnWhatsapp}
                  label="Show on WhatsApp"
                  onChange={(showOnWhatsapp) => setFieldForm((form) => ({ ...form, showOnWhatsapp }))}
                />
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}

          {drawer?.kind === "item" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleItemSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.item ? "Edit item" : "Add item"}</DrawerTitle>
                <DrawerDescription>Set the item details used in orders and customer menus.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                {drawer.item ? (
                  <ImageUpload
                    alt={`${drawer.item.name} image`}
                    label="Item image"
                    ownerId={drawer.item.id}
                    ownerType="menu_item"
                    usage="menu_item_image"
                    value={drawer.item.imageUrl}
                  />
                ) : null}
                <label className="grid gap-1.5">
                  <FieldLabel>Category</FieldLabel>
                  <Combobox
                    onValueChange={(categoryId) => setItemForm((form) => ({ ...form, categoryId }))}
                    options={categoryOptions}
                    searchPlaceholder="Search categories..."
                    value={itemForm.categoryId}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setItemForm((form) => ({ ...form, name: event.target.value }))}
                    required
                    value={itemForm.name}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Description</FieldLabel>
                  <textarea
                    className={textareaClasses()}
                    onChange={(event) => setItemForm((form) => ({ ...form, description: event.target.value }))}
                    value={itemForm.description}
                  />
                </label>
                <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-foreground">Variants</h3>
                    <Button onClick={addVariant} size="sm" type="button" variant="outline">
                      <Plus aria-hidden="true" className="size-4" />
                      Add variant
                    </Button>
                  </div>
                  <div className="grid gap-3">
                    {itemForm.variants.map((variant, index) => (
                      <div className="grid gap-2 rounded-lg border border-border bg-card p-3" key={variant.id ?? index}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase text-muted-foreground">
                              Variant {index + 1}
                            </span>
                            {index === 0 ? <Badge variant="muted">Default</Badge> : null}
                          </div>
                          <div className="flex gap-1">
                            <TooltipIconButton
                              disabled={index === 0}
                              label="Move variant up"
                              onClick={() => moveVariant(index, -1)}
                            >
                              <ArrowUp aria-hidden="true" className="size-4" />
                            </TooltipIconButton>
                            <TooltipIconButton
                              disabled={index === itemForm.variants.length - 1}
                              label="Move variant down"
                              onClick={() => moveVariant(index, 1)}
                            >
                              <ArrowDown aria-hidden="true" className="size-4" />
                            </TooltipIconButton>
                            <TooltipIconButton
                              disabled={itemForm.variants.length === 1}
                              label="Remove variant"
                              onClick={() => removeVariant(index)}
                              variant="destructive-outline"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </TooltipIconButton>
                          </div>
                        </div>
                        <label className="grid gap-1.5">
                          <FieldLabel>Name</FieldLabel>
                          <input
                            className={inputClasses()}
                            onChange={(event) => updateVariant(index, { name: event.target.value })}
                            required
                            value={variant.name}
                          />
                        </label>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="grid gap-1.5">
                            <FieldLabel>Price</FieldLabel>
                            <input
                              className={inputClasses()}
                              min={0}
                              onChange={(event) => updateVariant(index, { price: event.target.value })}
                              required
                              step="0.01"
                              type="number"
                              value={variant.price}
                            />
                          </label>
                          <label className="grid gap-1.5">
                            <FieldLabel>Pricing unit</FieldLabel>
                            <Combobox
                              onValueChange={(pricingUnit) => updateVariant(index, { pricingUnit })}
                              options={pricingUnitOptionsFor(variant.pricingUnit)}
                              value={variant.pricingUnit}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <FieldLabel>Prep time</FieldLabel>
                    <input
                      className={inputClasses()}
                      min={0}
                      onChange={(event) =>
                        setItemForm((form) => ({ ...form, prepTimeMinutes: event.target.value }))
                      }
                      type="number"
                      value={itemForm.prepTimeMinutes}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Sort order</FieldLabel>
                    <input
                      className={inputClasses()}
                      min={0}
                      onChange={(event) => setItemForm((form) => ({ ...form, sortOrder: event.target.value }))}
                      type="number"
                      value={itemForm.sortOrder}
                    />
                  </label>
                </div>
                <CheckboxRow
                  checked={itemForm.isActive}
                  label="Active"
                  onChange={(isActive) => setItemForm((form) => ({ ...form, isActive }))}
                />
                {customFields.length > 0 ? (
                  <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                    <h3 className="text-sm font-bold text-foreground">Custom fields</h3>
                    {customFields.map((field) =>
                      field.fieldType === "boolean" ? (
                        <CheckboxRow
                          checked={Boolean(itemForm.customValues[field.id])}
                          key={field.id}
                          label={`${field.label}${field.isRequired ? " *" : ""}`}
                          onChange={(checked) =>
                            setItemForm((form) => ({
                              ...form,
                              customValues: { ...form.customValues, [field.id]: checked },
                            }))
                          }
                        />
                      ) : (
                        <label className="grid gap-1.5" key={field.id}>
                          <FieldLabel>
                            {field.label}
                            {field.isRequired ? " *" : ""}
                          </FieldLabel>
                          <input
                            className={inputClasses()}
                            onChange={(event) =>
                              setItemForm((form) => ({
                                ...form,
                                customValues: { ...form.customValues, [field.id]: event.target.value },
                              }))
                            }
                            required={field.isRequired}
                            type={field.fieldType === "number" ? "number" : "text"}
                            value={String(itemForm.customValues[field.id] ?? "")}
                          />
                        </label>
                      ),
                    )}
                  </div>
                ) : null}
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}
        </DrawerContent>
      </Drawer>

      <AlertDialog
        open={deleteState !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setDeleteState(null);
            setConfirmText("");
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent className="border-destructive-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">{deleteDialogTitle(deleteState)}</AlertDialogTitle>
            <AlertDialogDescription>{deleteDialogDescription(deleteState)}</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteState?.kind === "category" ? (
            <label className="grid gap-1.5">
              <FieldLabel>Type CONFIRM</FieldLabel>
              <input
                className={inputClasses("border-destructive-border focus:border-destructive")}
                onChange={(event) => setConfirmText(event.target.value)}
                value={confirmText}
              />
            </label>
          ) : null}
          {deleteError ? <p className="text-sm font-semibold text-destructive">{deleteError}</p> : null}
          <AlertDialogFooter>
            <Button
              disabled={pending}
              onClick={() => {
                setDeleteState(null);
                setConfirmText("");
                setDeleteError(null);
              }}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={pending || (deleteState?.kind === "category" && confirmText !== "CONFIRM")}
              onClick={() => {
                if (deleteState?.kind === "category") {
                  void submitDelete(
                    () => deleteCategory(deleteState.category.id, confirmText),
                    "Category deleted.",
                  );
                } else if (deleteState?.kind === "field") {
                  void submitDelete(() => deleteCustomField(deleteState.field.id), "Custom field deleted.");
                } else if (deleteState?.kind === "item") {
                  void submitDelete(() => deleteMenuItem(deleteState.item.id), "Menu item deleted.");
                }
              }}
              type="button"
              variant="destructive"
            >
              {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}

function EmptyState({
  action,
  actionLabel,
  title,
}: {
  action?: () => void;
  actionLabel?: string;
  title: string;
}) {
  return (
    <Empty>
      <EmptyTitle>{title}</EmptyTitle>
      {action && actionLabel ? (
        <Button onClick={action} size="sm" type="button">
          <Plus aria-hidden="true" className="size-4" />
          {actionLabel}
        </Button>
      ) : null}
    </Empty>
  );
}

function FormFooter({
  onCancel,
  pending,
}: {
  onCancel: () => void;
  pending: boolean;
}) {
  return (
    <div className="shrink-0 border-t border-border bg-card p-4">
      <div className="grid grid-cols-2 gap-2">
        <Button disabled={pending} onClick={onCancel} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={pending} type="submit">
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          Save
        </Button>
      </div>
    </div>
  );
}

function deleteDialogTitle(deleteState: DeleteState) {
  if (deleteState?.kind === "category") {
    return `Delete ${deleteState.category.name}`;
  }

  if (deleteState?.kind === "field") {
    return `Delete ${deleteState.field.label}`;
  }

  if (deleteState?.kind === "item") {
    return `Delete ${deleteState.item.name}`;
  }

  return "Delete record";
}

function deleteDialogDescription(deleteState: DeleteState) {
  if (deleteState?.kind === "category") {
    return `This will delete the category and all ${deleteState.category.itemCount} menu items inside it. Deactivating the category is safer if you may need it again. Type CONFIRM to continue.`;
  }

  if (deleteState?.kind === "field") {
    return "Every menu item will lose this piece of information.";
  }

  if (deleteState?.kind === "item") {
    return "This menu item and its custom field values will be removed.";
  }

  return "";
}
