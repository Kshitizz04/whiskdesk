"use client";

import { CalendarDays, Edit3, Eye, EyeOff, Loader2, Plus, Receipt, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";

import {
  createSubscriptionPlan,
  createSubscriptionPlanDayMenu,
  createSubscriptionPlanVariant,
  deleteSubscriptionPlan,
  deleteSubscriptionPlanDayMenu,
  deleteSubscriptionPlanVariant,
  setSubscriptionPlanActive,
  updateSubscriptionPlan,
  updateSubscriptionPlanDayMenu,
  updateSubscriptionPlanVariant,
  type SubscriptionPlanDayMenuInput,
  type SubscriptionPlanInput,
  type SubscriptionPlanVariantInput,
} from "@/actions/subscription-plan.actions";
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
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import useIsDesktop from "@/hooks/useIsDesktop";
import type {
  SubscriptionPlanDayMenuDto,
  SubscriptionPlanDto,
  SubscriptionPlanVariantDto,
} from "@/lib/subscriptions/subscription-plan-data";
import { cn, formatINR } from "@/lib/utils";

type SubscriptionPlansManagerProps = {
  plans: SubscriptionPlanDto[];
};

type DrawerState =
  | { kind: "plan"; plan: SubscriptionPlanDto | null }
  | { kind: "variant"; planId: string; variant: SubscriptionPlanVariantDto | null }
  | { kind: "day-menu"; planId: string; dayMenu: SubscriptionPlanDayMenuDto | null }
  | null;

type DeleteState =
  | { kind: "plan"; plan: SubscriptionPlanDto }
  | { kind: "variant"; variant: SubscriptionPlanVariantDto }
  | { kind: "day-menu"; dayMenu: SubscriptionPlanDayMenuDto }
  | null;

type PlanOptionChoiceForm = {
  id: string;
  label: string;
};

type PlanOptionGroupForm = {
  choices: PlanOptionChoiceForm[];
  id: string;
  maxSelections: string;
  minSelections: string;
  name: string;
  required: boolean;
};

type PlanFormState = {
  description: string;
  isActive: boolean;
  name: string;
  optionGroups: PlanOptionGroupForm[];
  sortOrder: string;
};

type VariantFormState = {
  amount: string;
  isDefault: boolean;
  name: string;
  notes: string;
  sortOrder: string;
};

type DayMenuFormState = {
  dayOfWeek: string;
  isPublished: boolean;
  menuText: string;
  sortOrder: string;
  title: string;
};

const dayOptions = [
  { label: "Sunday", value: "0" },
  { label: "Monday", value: "1" },
  { label: "Tuesday", value: "2" },
  { label: "Wednesday", value: "3" },
  { label: "Thursday", value: "4" },
  { label: "Friday", value: "5" },
  { label: "Saturday", value: "6" },
] satisfies ComboboxOption[];

function planFormFrom(plan: SubscriptionPlanDto | null): PlanFormState {
  return {
    description: plan?.description ?? "",
    isActive: plan?.isActive ?? true,
    name: plan?.name ?? "",
    optionGroups: (plan?.optionGroups ?? []).map((group) => ({
      choices: group.choices.map((choice) => ({
        id: choice.id,
        label: choice.label,
      })),
      id: group.id,
      maxSelections: String(group.maxSelections ?? 1),
      minSelections: String(group.minSelections ?? (group.required ? 1 : 0)),
      name: group.name,
      required: group.required ?? false,
    })),
    sortOrder: String(plan?.sortOrder ?? 0),
  };
}

function newOptionChoice(): PlanOptionChoiceForm {
  return {
    id: crypto.randomUUID(),
    label: "",
  };
}

function newOptionGroup(): PlanOptionGroupForm {
  return {
    choices: [newOptionChoice()],
    id: crypto.randomUUID(),
    maxSelections: "1",
    minSelections: "0",
    name: "",
    required: false,
  };
}

function optionGroupsInput(groups: PlanOptionGroupForm[]): SubscriptionPlanInput["optionGroups"] {
  return groups.map((group) => ({
    choices: group.choices.map((choice) => ({
      id: choice.id,
      label: choice.label,
    })),
    id: group.id,
    maxSelections: group.maxSelections.trim() ? Number(group.maxSelections) : null,
    minSelections: group.minSelections.trim() ? Number(group.minSelections) : null,
    name: group.name,
    required: group.required,
  }));
}

function variantFormFrom(variant: SubscriptionPlanVariantDto | null): VariantFormState {
  return {
    amount: variant?.amount ?? "",
    isDefault: variant?.isDefault ?? false,
    name: variant?.name ?? "",
    notes: variant?.notes ?? "",
    sortOrder: String(variant?.sortOrder ?? 0),
  };
}

function dayMenuFormFrom(dayMenu: SubscriptionPlanDayMenuDto | null): DayMenuFormState {
  return {
    dayOfWeek: String(dayMenu?.dayOfWeek ?? 1),
    isPublished: dayMenu?.isPublished ?? true,
    menuText: dayMenu?.menuText ?? "",
    sortOrder: String(dayMenu?.sortOrder ?? 0),
    title: dayMenu?.title ?? "",
  };
}

function inputClasses(className?: string) {
  return cn(
    "min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function textareaClasses(className?: string) {
  return cn(
    "min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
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

function dayLabel(dayOfWeek: number) {
  return dayOptions.find((option) => option.value === String(dayOfWeek))?.label ?? `Day ${dayOfWeek}`;
}

export function SubscriptionPlansManager({ plans }: SubscriptionPlansManagerProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id ?? "");
  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId],
  );
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [deleteState, setDeleteState] = useState<DeleteState>(null);
  const [planForm, setPlanForm] = useState<PlanFormState>(planFormFrom(null));
  const [variantForm, setVariantForm] = useState<VariantFormState>(variantFormFrom(null));
  const [dayMenuForm, setDayMenuForm] = useState<DayMenuFormState>(dayMenuFormFrom(null));
  const [confirmText, setConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const planOptions: ComboboxOption[] = useMemo(
    () => plans.map((plan) => ({ label: plan.name, value: plan.id })),
    [plans],
  );

  function closeDrawer() {
    if (!pending) {
      setDrawer(null);
    }
  }

  async function submitAction(action: () => Promise<unknown>, successMessage: string, selectResultId = false) {
    setPending(true);

    try {
      const result = (await action()) as { id?: string };
      if (selectResultId && result.id) {
        setSelectedPlanId(result.id);
      }
      router.refresh();
      setDrawer(null);
      toast.success(successMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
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

  function openPlanDrawer(plan: SubscriptionPlanDto | null) {
    setPlanForm(planFormFrom(plan));
    setDrawer({ kind: "plan", plan });
  }

  function openVariantDrawer(planId: string, variant: SubscriptionPlanVariantDto | null) {
    setVariantForm(variantFormFrom(variant));
    setDrawer({ kind: "variant", planId, variant });
  }

  function openDayMenuDrawer(planId: string, dayMenu: SubscriptionPlanDayMenuDto | null) {
    setDayMenuForm(dayMenuFormFrom(dayMenu));
    setDrawer({ kind: "day-menu", planId, dayMenu });
  }

  function addOptionGroup() {
    setPlanForm((form) => ({ ...form, optionGroups: [...form.optionGroups, newOptionGroup()] }));
  }

  function removeOptionGroup(groupId: string) {
    setPlanForm((form) => ({
      ...form,
      optionGroups: form.optionGroups.filter((group) => group.id !== groupId),
    }));
  }

  function updateOptionGroup(groupId: string, patch: Partial<PlanOptionGroupForm>) {
    setPlanForm((form) => ({
      ...form,
      optionGroups: form.optionGroups.map((group) => (group.id === groupId ? { ...group, ...patch } : group)),
    }));
  }

  function addOptionChoice(groupId: string) {
    setPlanForm((form) => ({
      ...form,
      optionGroups: form.optionGroups.map((group) =>
        group.id === groupId ? { ...group, choices: [...group.choices, newOptionChoice()] } : group,
      ),
    }));
  }

  function removeOptionChoice(groupId: string, choiceId: string) {
    setPlanForm((form) => ({
      ...form,
      optionGroups: form.optionGroups.map((group) =>
        group.id === groupId && group.choices.length > 1
          ? { ...group, choices: group.choices.filter((choice) => choice.id !== choiceId) }
          : group,
      ),
    }));
  }

  function updateOptionChoice(groupId: string, choiceId: string, patch: Partial<PlanOptionChoiceForm>) {
    setPlanForm((form) => ({
      ...form,
      optionGroups: form.optionGroups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              choices: group.choices.map((choice) => (choice.id === choiceId ? { ...choice, ...patch } : choice)),
            }
          : group,
      ),
    }));
  }

  function handlePlanSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: SubscriptionPlanInput = {
      description: planForm.description,
      isActive: planForm.isActive,
      name: planForm.name,
      optionGroups: optionGroupsInput(planForm.optionGroups),
      sortOrder: Number(planForm.sortOrder || 0),
    };
    const editingPlanId = drawer?.kind === "plan" ? drawer.plan?.id : null;

    void submitAction(
      () => (editingPlanId ? updateSubscriptionPlan(editingPlanId, input) : createSubscriptionPlan(input)),
      editingPlanId ? "Subscription plan updated." : "Subscription plan created.",
      true,
    );
  }

  function handleVariantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (drawer?.kind !== "variant") {
      return;
    }

    const input: SubscriptionPlanVariantInput = {
      amount: variantForm.amount,
      isDefault: variantForm.isDefault,
      name: variantForm.name,
      notes: variantForm.notes,
      planId: drawer.planId,
      sortOrder: Number(variantForm.sortOrder || 0),
    };
    const editingVariantId = drawer.variant?.id ?? null;

    void submitAction(
      () =>
        editingVariantId
          ? updateSubscriptionPlanVariant(editingVariantId, input)
          : createSubscriptionPlanVariant(input),
      editingVariantId ? "Plan variant updated." : "Plan variant added.",
    );
  }

  function handleDayMenuSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (drawer?.kind !== "day-menu") {
      return;
    }

    const input: SubscriptionPlanDayMenuInput = {
      dayOfWeek: Number(dayMenuForm.dayOfWeek),
      isPublished: dayMenuForm.isPublished,
      menuText: dayMenuForm.menuText,
      planId: drawer.planId,
      sortOrder: Number(dayMenuForm.sortOrder || 0),
      title: dayMenuForm.title,
    };
    const editingDayMenuId = drawer.dayMenu?.id ?? null;

    void submitAction(
      () =>
        editingDayMenuId
          ? updateSubscriptionPlanDayMenu(editingDayMenuId, input)
          : createSubscriptionPlanDayMenu(input),
      editingDayMenuId ? "Day menu updated." : "Day menu added.",
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex justify-end">
        <Button onClick={() => openPlanDrawer(null)} size="sm" type="button">
          <Plus aria-hidden="true" className="size-4" />
          Add plan
        </Button>
      </div>

      {plans.length === 0 ? (
        <Empty>
          <EmptyTitle>No subscription plans yet</EmptyTitle>
          <Button onClick={() => openPlanDrawer(null)} size="sm" type="button">
            <Plus aria-hidden="true" className="size-4" />
            Add plan
          </Button>
        </Empty>
      ) : (
        <div className="grid gap-4">
          <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
            <label className="grid gap-1.5">
              <FieldLabel>Select plan</FieldLabel>
              <Combobox
                onValueChange={setSelectedPlanId}
                options={planOptions}
                placeholder="Select subscription plan"
                searchPlaceholder="Search plans..."
                value={selectedPlan?.id ?? ""}
              />
            </label>
          </section>

          {selectedPlan ? (
            <section className="grid gap-4">
              <article className="rounded-lg border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold tracking-normal text-foreground">{selectedPlan.name}</h2>
                      <Badge variant={selectedPlan.isActive ? "success" : "muted"}>
                        {selectedPlan.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">
                      {selectedPlan.variants.length} serving variant{selectedPlan.variants.length === 1 ? "" : "s"} -{" "}
                      {selectedPlan.dayMenus.length} day menu{selectedPlan.dayMenus.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button aria-label="Edit plan" onClick={() => openPlanDrawer(selectedPlan)} size="icon" type="button" variant="outline">
                      <Edit3 aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                      aria-label={selectedPlan.isActive ? "Hide plan" : "Show plan"}
                      onClick={() =>
                        void submitDelete(
                          () => setSubscriptionPlanActive(selectedPlan.id, !selectedPlan.isActive),
                          selectedPlan.isActive ? "Subscription plan hidden." : "Subscription plan shown.",
                        )
                      }
                      size="icon"
                      type="button"
                      variant="outline"
                    >
                      {selectedPlan.isActive ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </Button>
                    <Button
                      aria-label="Delete plan"
                      onClick={() => setDeleteState({ kind: "plan", plan: selectedPlan })}
                      size="icon"
                      type="button"
                      variant="destructive-outline"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                </div>
                {selectedPlan.description ? (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{selectedPlan.description}</p>
                ) : null}
              </article>

              <DetailSection
                actionLabel="Add variant"
                count={selectedPlan.variants.length}
                icon={<Receipt aria-hidden="true" className="size-4 text-muted-foreground" />}
                onAdd={() => openVariantDrawer(selectedPlan.id, null)}
                title="Serving variants"
              >
                {selectedPlan.variants.length === 0 ? (
                  <SmallEmpty title="No serving variants added" />
                ) : (
                  selectedPlan.variants.map((variant) => (
                    <article className="rounded-lg border border-border bg-card p-3" key={variant.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-foreground">{variant.name}</h3>
                            {variant.isDefault ? <Badge variant="success">Default</Badge> : null}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-muted-foreground">
                            {formatINR(variant.amount)} per service
                          </p>
                          {variant.notes ? <p className="mt-1 text-xs leading-5 text-muted-foreground">{variant.notes}</p> : null}
                        </div>
                        <RowActions
                          onDelete={() => setDeleteState({ kind: "variant", variant })}
                          onEdit={() => openVariantDrawer(selectedPlan.id, variant)}
                        />
                      </div>
                    </article>
                  ))
                )}
              </DetailSection>

              <DetailSection
                actionLabel="Add day menu"
                count={selectedPlan.dayMenus.length}
                icon={<CalendarDays aria-hidden="true" className="size-4 text-muted-foreground" />}
                onAdd={() => openDayMenuDrawer(selectedPlan.id, null)}
                title="Day-wise menus"
              >
                {selectedPlan.dayMenus.length === 0 ? (
                  <SmallEmpty title="No day-wise menu disclosed" />
                ) : (
                  selectedPlan.dayMenus.map((dayMenu) => (
                    <article className="rounded-lg border border-border bg-card p-3" key={dayMenu.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-foreground">{dayLabel(dayMenu.dayOfWeek)}</h3>
                            <Badge variant={dayMenu.isPublished ? "success" : "muted"}>
                              {dayMenu.isPublished ? "Published" : "Hidden"}
                            </Badge>
                          </div>
                          {dayMenu.title ? <p className="mt-1 text-sm font-semibold text-foreground">{dayMenu.title}</p> : null}
                          <p className="mt-1 line-clamp-3 text-sm leading-5 text-muted-foreground">{dayMenu.menuText}</p>
                        </div>
                        <RowActions
                          onDelete={() => setDeleteState({ kind: "day-menu", dayMenu })}
                          onEdit={() => openDayMenuDrawer(selectedPlan.id, dayMenu)}
                        />
                      </div>
                    </article>
                  ))
                )}
              </DetailSection>
            </section>
          ) : null}
        </div>
      )}

      <Drawer direction={isDesktop ? "right" : "bottom"} open={drawer !== null} onOpenChange={(open) => (open ? undefined : closeDrawer())}>
        <DrawerContent className="h-[85dvh] md:h-dvh">
          {drawer?.kind === "plan" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handlePlanSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.plan ? "Edit subscription plan" : "Add subscription plan"}</DrawerTitle>
                <DrawerDescription>Set the reusable plan and optional customer choices.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setPlanForm((form) => ({ ...form, name: event.target.value }))} required value={planForm.name} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Description</FieldLabel>
                  <textarea className={textareaClasses()} onChange={(event) => setPlanForm((form) => ({ ...form, description: event.target.value }))} value={planForm.description} />
                </label>
                <section className="grid gap-3 rounded-lg border border-border bg-background p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-foreground">Customer choices</p>
                      <p className="text-xs font-semibold text-muted-foreground">
                        Optional unpriced choices customers can select when this plan is added to a subscription.
                      </p>
                    </div>
                    <Button onClick={addOptionGroup} size="sm" type="button" variant="outline">
                      <Plus aria-hidden="true" className="size-4" />
                      Add choice group
                    </Button>
                  </div>
                  {planForm.optionGroups.length === 0 ? (
                    <SmallEmpty title="No choices configured" />
                  ) : (
                    <div className="grid gap-3">
                      {planForm.optionGroups.map((group, groupIndex) => (
                        <div className="grid gap-3 rounded-lg border border-border bg-card p-3" key={group.id}>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-foreground">Choice group {groupIndex + 1}</p>
                            <Button aria-label="Remove choice group" onClick={() => removeOptionGroup(group.id)} size="icon" type="button" variant="ghost">
                              <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="grid gap-1.5">
                              <FieldLabel>Group name</FieldLabel>
                              <input className={inputClasses()} onChange={(event) => updateOptionGroup(group.id, { name: event.target.value })} placeholder="Roti or rice" value={group.name} />
                            </label>
                            <CheckboxRow checked={group.required} label="Customer must choose" onChange={(required) => updateOptionGroup(group.id, { required, minSelections: required ? "1" : "0" })} />
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="grid gap-1.5">
                              <FieldLabel>Minimum choices</FieldLabel>
                              <input className={inputClasses()} min={0} onChange={(event) => updateOptionGroup(group.id, { minSelections: event.target.value })} type="number" value={group.minSelections} />
                            </label>
                            <label className="grid gap-1.5">
                              <FieldLabel>Maximum choices</FieldLabel>
                              <input className={inputClasses()} min={1} onChange={(event) => updateOptionGroup(group.id, { maxSelections: event.target.value })} type="number" value={group.maxSelections} />
                            </label>
                          </div>
                          <div className="grid gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold uppercase text-muted-foreground">Choices</p>
                              <Button onClick={() => addOptionChoice(group.id)} size="sm" type="button" variant="outline">
                                <Plus aria-hidden="true" className="size-4" />
                                Add choice
                              </Button>
                            </div>
                            {group.choices.map((choice) => (
                              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" key={choice.id}>
                                <input className={inputClasses()} onChange={(event) => updateOptionChoice(group.id, choice.id, { label: event.target.value })} placeholder="3 chapatis" value={choice.label} />
                                <Button aria-label="Remove choice" disabled={group.choices.length === 1} onClick={() => removeOptionChoice(group.id, choice.id)} size="icon" type="button" variant="ghost">
                                  <Trash2 aria-hidden="true" className="size-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <FieldLabel>Sort order</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setPlanForm((form) => ({ ...form, sortOrder: event.target.value }))} type="number" value={planForm.sortOrder} />
                  </label>
                </div>
                <CheckboxRow checked={planForm.isActive} label="Active" onChange={(isActive) => setPlanForm((form) => ({ ...form, isActive }))} />
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}

          {drawer?.kind === "variant" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleVariantSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.variant ? "Edit serving variant" : "Add serving variant"}</DrawerTitle>
                <DrawerDescription>Set one per-service price option, such as Half meal or Full meal.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setVariantForm((form) => ({ ...form, name: event.target.value }))} placeholder="Full meal" required value={variantForm.name} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Per-service amount</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setVariantForm((form) => ({ ...form, amount: event.target.value }))} required step="0.01" type="number" value={variantForm.amount} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Notes</FieldLabel>
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => setVariantForm((form) => ({ ...form, notes: event.target.value }))} value={variantForm.notes} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setVariantForm((form) => ({ ...form, sortOrder: event.target.value }))} type="number" value={variantForm.sortOrder} />
                </label>
                <CheckboxRow checked={variantForm.isDefault} label="Default variant" onChange={(isDefault) => setVariantForm((form) => ({ ...form, isDefault }))} />
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}

          {drawer?.kind === "day-menu" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleDayMenuSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.dayMenu ? "Edit day menu" : "Add day menu"}</DrawerTitle>
                <DrawerDescription>Optionally disclose what customers will get on a specific day.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Day</FieldLabel>
                  <Combobox onValueChange={(dayOfWeek) => setDayMenuForm((form) => ({ ...form, dayOfWeek }))} options={dayOptions} value={dayMenuForm.dayOfWeek} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Title</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setDayMenuForm((form) => ({ ...form, title: event.target.value }))} placeholder="Monday menu" value={dayMenuForm.title} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Menu details</FieldLabel>
                  <textarea className={textareaClasses("min-h-32")} onChange={(event) => setDayMenuForm((form) => ({ ...form, menuText: event.target.value }))} required value={dayMenuForm.menuText} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setDayMenuForm((form) => ({ ...form, sortOrder: event.target.value }))} type="number" value={dayMenuForm.sortOrder} />
                </label>
                <CheckboxRow checked={dayMenuForm.isPublished} label="Published" onChange={(isPublished) => setDayMenuForm((form) => ({ ...form, isPublished }))} />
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
          {deleteState?.kind === "plan" ? (
            <label className="grid gap-1.5">
              <FieldLabel>Type CONFIRM</FieldLabel>
              <input className={inputClasses("border-destructive-border focus:border-destructive")} onChange={(event) => setConfirmText(event.target.value)} value={confirmText} />
            </label>
          ) : null}
          {deleteError ? <p className="text-sm font-semibold text-destructive">{deleteError}</p> : null}
          <AlertDialogFooter>
            <Button disabled={pending} onClick={() => setDeleteState(null)} type="button" variant="outline">
              Cancel
            </Button>
            <Button
              disabled={pending || (deleteState?.kind === "plan" && confirmText !== "CONFIRM")}
              onClick={() => {
                if (deleteState?.kind === "plan") {
                  void submitDelete(() => deleteSubscriptionPlan(deleteState.plan.id, confirmText), "Subscription plan deleted.");
                } else if (deleteState?.kind === "variant") {
                  void submitDelete(() => deleteSubscriptionPlanVariant(deleteState.variant.id), "Plan variant deleted.");
                } else if (deleteState?.kind === "day-menu") {
                  void submitDelete(() => deleteSubscriptionPlanDayMenu(deleteState.dayMenu.id), "Day menu deleted.");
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
    </div>
  );
}

function DetailSection({
  actionLabel,
  children,
  count,
  icon,
  onAdd,
  title,
}: {
  actionLabel: string;
  children: ReactNode;
  count: number;
  icon: ReactNode;
  onAdd: () => void;
  title: string;
}) {
  return (
    <section className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-bold text-foreground">{title}</h2>
          <Badge variant="muted">{count}</Badge>
        </div>
        <Button onClick={onAdd} size="sm" type="button" variant="outline">
          <Plus aria-hidden="true" className="size-4" />
          {actionLabel}
        </Button>
      </div>
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

function RowActions({ onDelete, onEdit }: { onDelete: () => void; onEdit: () => void }) {
  return (
    <div className="flex gap-1">
      <Button aria-label="Edit" onClick={onEdit} size="icon" type="button" variant="outline">
        <Edit3 aria-hidden="true" className="size-4" />
      </Button>
      <Button aria-label="Delete" onClick={onDelete} size="icon" type="button" variant="destructive-outline">
        <Trash2 aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

function SmallEmpty({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-4 text-center">
      <p className="text-sm font-bold text-muted-foreground">{title}</p>
    </div>
  );
}

function FormFooter({ onCancel, pending }: { onCancel: () => void; pending: boolean }) {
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
  if (deleteState?.kind === "plan") {
    return `Delete ${deleteState.plan.name}`;
  }

  if (deleteState?.kind === "variant") {
    return `Delete ${deleteState.variant.name}`;
  }

  if (deleteState?.kind === "day-menu") {
    return "Delete day menu";
  }

  return "Delete record";
}

function deleteDialogDescription(deleteState: DeleteState) {
  if (deleteState?.kind === "plan") {
    return "This will delete the plan, its variants, and its day-wise menus. Type CONFIRM to continue.";
  }

  if (deleteState?.kind === "variant") {
    return "This serving variant will be removed from the plan.";
  }

  if (deleteState?.kind === "day-menu") {
    return "This disclosed day-wise menu will be removed from the plan.";
  }

  return "";
}
