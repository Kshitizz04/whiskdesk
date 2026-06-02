"use client";

import {
  CalendarDays,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { ButtonHTMLAttributes, ComponentProps, FormEvent, ReactNode } from "react";
import { toast } from "sonner";

import {
  createSubscriptionPlan,
  createSubscriptionPlanComponent,
  createSubscriptionPlanDayMenu,
  deleteSubscriptionPlan,
  deleteSubscriptionPlanComponent,
  deleteSubscriptionPlanDayMenu,
  setSubscriptionPlanActive,
  updateSubscriptionPlan,
  updateSubscriptionPlanComponent,
  updateSubscriptionPlanDayMenu,
  type SubscriptionPlanComponentInput,
  type SubscriptionPlanDayMenuInput,
  type SubscriptionPlanInput,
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useIsDesktop from "@/hooks/useIsDesktop";
import type {
  SubscriptionPlanComponentDto,
  SubscriptionPlanDayMenuDto,
  SubscriptionPlanDto,
} from "@/lib/subscriptions/subscription-plan-data";
import { cn, formatINR } from "@/lib/utils";

type SubscriptionPlansManagerProps = {
  plans: SubscriptionPlanDto[];
};

type DrawerState =
  | { kind: "plan"; plan: SubscriptionPlanDto | null }
  | { kind: "component"; planId: string; component: SubscriptionPlanComponentDto | null }
  | { kind: "day-menu"; planId: string; dayMenu: SubscriptionPlanDayMenuDto | null }
  | null;

type DeleteState =
  | { kind: "plan"; plan: SubscriptionPlanDto }
  | { kind: "component"; component: SubscriptionPlanComponentDto }
  | { kind: "day-menu"; dayMenu: SubscriptionPlanDayMenuDto }
  | null;

type PlanFormState = {
  baseCycleAmount: string;
  description: string;
  isActive: boolean;
  name: string;
  sortOrder: string;
};

type ComponentFormState = {
  name: string;
  notes: string;
  quantity: string;
  sortOrder: string;
  unit: string;
};

type DayMenuFormState = {
  dayOfWeek: string;
  isPublished: boolean;
  menuText: string;
  serviceLabel: string;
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

const serviceLabelOptions = [
  { label: "No label", value: "none" },
  { label: "Breakfast", value: "Breakfast" },
  { label: "Lunch", value: "Lunch" },
  { label: "Dinner", value: "Dinner" },
  { label: "Snack", value: "Snack" },
] satisfies ComboboxOption[];

function planFormFrom(plan: SubscriptionPlanDto | null): PlanFormState {
  return {
    baseCycleAmount: plan?.baseCycleAmount ?? "",
    description: plan?.description ?? "",
    isActive: plan?.isActive ?? true,
    name: plan?.name ?? "",
    sortOrder: String(plan?.sortOrder ?? 0),
  };
}

function componentFormFrom(component: SubscriptionPlanComponentDto | null): ComponentFormState {
  return {
    name: component?.name ?? "",
    notes: component?.notes ?? "",
    quantity: component?.quantity ?? "",
    sortOrder: String(component?.sortOrder ?? 0),
    unit: component?.unit ?? "",
  };
}

function dayMenuFormFrom(dayMenu: SubscriptionPlanDayMenuDto | null): DayMenuFormState {
  return {
    dayOfWeek: String(dayMenu?.dayOfWeek ?? 1),
    isPublished: dayMenu?.isPublished ?? true,
    menuText: dayMenu?.menuText ?? "",
    serviceLabel: dayMenu?.serviceLabel ?? "none",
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

function StatusBadge({ active }: { active: boolean }) {
  return <Badge variant={active ? "success" : "muted"}>{active ? "Active" : "Inactive"}</Badge>;
}

function TooltipIconButton({
  children,
  label,
  variant = "outline",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: ComponentProps<typeof Button>["variant"];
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

function dayLabel(dayOfWeek: number) {
  return dayOptions.find((option) => option.value === String(dayOfWeek))?.label ?? `Day ${dayOfWeek}`;
}

function componentSummary(component: SubscriptionPlanComponentDto) {
  const quantity = component.quantity ? Number(component.quantity).toLocaleString("en-IN") : "";
  return [quantity, component.unit].filter(Boolean).join(" ");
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
  const [componentForm, setComponentForm] = useState<ComponentFormState>(componentFormFrom(null));
  const [dayMenuForm, setDayMenuForm] = useState<DayMenuFormState>(dayMenuFormFrom(null));
  const [confirmText, setConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const planOptions: ComboboxOption[] = useMemo(
    () =>
      plans.map((plan) => ({
        label: plan.name,
        value: plan.id,
      })),
    [plans],
  );

  function closeDrawer() {
    if (!pending) {
      setDrawer(null);
    }
  }

  function openPlanDrawer(plan: SubscriptionPlanDto | null) {
    setPlanForm(planFormFrom(plan));
    setDrawer({ kind: "plan", plan });
  }

  function openComponentDrawer(planId: string, component: SubscriptionPlanComponentDto | null) {
    setComponentForm(componentFormFrom(component));
    setDrawer({ kind: "component", planId, component });
  }

  function openDayMenuDrawer(planId: string, dayMenu: SubscriptionPlanDayMenuDto | null) {
    setDayMenuForm(dayMenuFormFrom(dayMenu));
    setDrawer({ kind: "day-menu", planId, dayMenu });
  }

  async function submitAction(
    action: () => Promise<unknown>,
    successMessage: string,
    options: { selectResultId?: boolean } = {},
  ) {
    setPending(true);

    try {
      const result = (await action()) as { id?: string };
      if (options.selectResultId && result.id) {
        setSelectedPlanId(result.id);
      }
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

  function handlePlanSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const input: SubscriptionPlanInput = {
      baseCycleAmount: planForm.baseCycleAmount,
      description: planForm.description,
      isActive: planForm.isActive,
      name: planForm.name,
      sortOrder: Number(planForm.sortOrder || 0),
    };
    const editingPlanId = drawer?.kind === "plan" ? drawer.plan?.id : null;

    void submitAction(
      () => (editingPlanId ? updateSubscriptionPlan(editingPlanId, input) : createSubscriptionPlan(input)),
      editingPlanId ? "Subscription plan updated." : "Subscription plan created.",
      { selectResultId: true },
    );
  }

  function handleComponentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (drawer?.kind !== "component") {
      return;
    }

    const input: SubscriptionPlanComponentInput = {
      name: componentForm.name,
      notes: componentForm.notes,
      planId: drawer.planId,
      quantity: componentForm.quantity,
      sortOrder: Number(componentForm.sortOrder || 0),
      unit: componentForm.unit,
    };
    const editingComponentId = drawer.component?.id ?? null;

    void submitAction(
      () =>
        editingComponentId
          ? updateSubscriptionPlanComponent(editingComponentId, input)
          : createSubscriptionPlanComponent(input),
      editingComponentId ? "Plan component updated." : "Plan component added.",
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
      serviceLabel: dayMenuForm.serviceLabel === "none" ? "" : dayMenuForm.serviceLabel,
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
    <TooltipProvider delayDuration={250}>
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
            <section className="grid content-start gap-4">
              <article className="rounded-lg border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold tracking-normal text-foreground">{selectedPlan.name}</h2>
                      <StatusBadge active={selectedPlan.isActive} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">
                      {selectedPlan.baseCycleAmount ? formatINR(selectedPlan.baseCycleAmount) : "No base price set"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <TooltipIconButton label="Edit plan" onClick={() => openPlanDrawer(selectedPlan)}>
                      <Edit3 aria-hidden="true" className="size-4" />
                    </TooltipIconButton>
                    <TooltipIconButton
                      label={selectedPlan.isActive ? "Hide plan" : "Show plan"}
                      onClick={() =>
                        void submitDelete(
                          () => setSubscriptionPlanActive(selectedPlan.id, !selectedPlan.isActive),
                          selectedPlan.isActive ? "Subscription plan hidden." : "Subscription plan shown.",
                        )
                      }
                    >
                      {selectedPlan.isActive ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </TooltipIconButton>
                    <TooltipIconButton
                      label="Delete plan"
                      onClick={() => setDeleteState({ kind: "plan", plan: selectedPlan })}
                      variant="destructive-outline"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </TooltipIconButton>
                  </div>
                </div>
                {selectedPlan.description ? (
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{selectedPlan.description}</p>
                ) : null}
              </article>

              <PlanDetailSection
                actionLabel="Add component"
                count={selectedPlan.components.length}
                Icon={Utensils}
                onAdd={() => openComponentDrawer(selectedPlan.id, null)}
                title="Plan contents"
              >
                {selectedPlan.components.length === 0 ? (
                  <SmallEmpty title="No components added" />
                ) : (
                  selectedPlan.components.map((component) => (
                    <article className="rounded-lg border border-border bg-card p-3" key={component.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-foreground">{component.name}</h3>
                          <p className="mt-1 text-sm font-semibold text-muted-foreground">
                            {componentSummary(component) || "Quantity not specified"}
                          </p>
                          {component.notes ? (
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">{component.notes}</p>
                          ) : null}
                        </div>
                        <div className="flex gap-1">
                          <TooltipIconButton
                            label="Edit component"
                            onClick={() => openComponentDrawer(selectedPlan.id, component)}
                          >
                            <Edit3 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                          <TooltipIconButton
                            label="Delete component"
                            onClick={() => setDeleteState({ kind: "component", component })}
                            variant="destructive-outline"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </PlanDetailSection>

              <PlanDetailSection
                actionLabel="Add day menu"
                count={selectedPlan.dayMenus.length}
                Icon={CalendarDays}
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
                            {dayMenu.serviceLabel ? <Badge variant="outline">{dayMenu.serviceLabel}</Badge> : null}
                            <Badge variant={dayMenu.isPublished ? "success" : "muted"}>
                              {dayMenu.isPublished ? "Published" : "Hidden"}
                            </Badge>
                          </div>
                          {dayMenu.title ? (
                            <p className="mt-1 text-sm font-semibold text-foreground">{dayMenu.title}</p>
                          ) : null}
                          <p className="mt-1 line-clamp-3 text-sm leading-5 text-muted-foreground">
                            {dayMenu.menuText}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <TooltipIconButton
                            label="Edit day menu"
                            onClick={() => openDayMenuDrawer(selectedPlan.id, dayMenu)}
                          >
                            <Edit3 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                          <TooltipIconButton
                            label="Delete day menu"
                            onClick={() => setDeleteState({ kind: "day-menu", dayMenu })}
                            variant="destructive-outline"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </TooltipIconButton>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </PlanDetailSection>
            </section>
          ) : null}
        </div>
      )}

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        open={drawer !== null}
        onOpenChange={(open) => (open ? undefined : closeDrawer())}
      >
        <DrawerContent className="h-[85dvh] md:h-dvh">
          {drawer?.kind === "plan" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handlePlanSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.plan ? "Edit subscription plan" : "Add subscription plan"}</DrawerTitle>
                <DrawerDescription>Set the reusable plan customers can subscribe to.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setPlanForm((form) => ({ ...form, name: event.target.value }))}
                    required
                    value={planForm.name}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Description</FieldLabel>
                  <textarea
                    className={textareaClasses()}
                    onChange={(event) => setPlanForm((form) => ({ ...form, description: event.target.value }))}
                    value={planForm.description}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <FieldLabel>Base cycle amount</FieldLabel>
                    <input
                      className={inputClasses()}
                      min={0}
                      onChange={(event) => setPlanForm((form) => ({ ...form, baseCycleAmount: event.target.value }))}
                      step="0.01"
                      type="number"
                      value={planForm.baseCycleAmount}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Sort order</FieldLabel>
                    <input
                      className={inputClasses()}
                      min={0}
                      onChange={(event) => setPlanForm((form) => ({ ...form, sortOrder: event.target.value }))}
                      type="number"
                      value={planForm.sortOrder}
                    />
                  </label>
                </div>
                <CheckboxRow
                  checked={planForm.isActive}
                  label="Active"
                  onChange={(isActive) => setPlanForm((form) => ({ ...form, isActive }))}
                />
              </DrawerBody>
              <FormFooter onCancel={closeDrawer} pending={pending} />
            </form>
          ) : null}

          {drawer?.kind === "component" ? (
            <form className="flex h-full min-h-0 flex-col" onSubmit={handleComponentSubmit}>
              <DrawerHeader>
                <DrawerTitle>{drawer.component ? "Edit component" : "Add component"}</DrawerTitle>
                <DrawerDescription>Add items like rotis, rice, sabzi, raita, or dessert.</DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setComponentForm((form) => ({ ...form, name: event.target.value }))}
                    required
                    value={componentForm.name}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <FieldLabel>Quantity</FieldLabel>
                    <input
                      className={inputClasses()}
                      min={0.001}
                      onChange={(event) => setComponentForm((form) => ({ ...form, quantity: event.target.value }))}
                      step="0.001"
                      type="number"
                      value={componentForm.quantity}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Unit</FieldLabel>
                    <input
                      className={inputClasses()}
                      onChange={(event) => setComponentForm((form) => ({ ...form, unit: event.target.value }))}
                      placeholder="rotis, bowl, piece"
                      value={componentForm.unit}
                    />
                  </label>
                </div>
                <label className="grid gap-1.5">
                  <FieldLabel>Notes</FieldLabel>
                  <textarea
                    className={textareaClasses("min-h-20")}
                    onChange={(event) => setComponentForm((form) => ({ ...form, notes: event.target.value }))}
                    value={componentForm.notes}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input
                    className={inputClasses()}
                    min={0}
                    onChange={(event) => setComponentForm((form) => ({ ...form, sortOrder: event.target.value }))}
                    type="number"
                    value={componentForm.sortOrder}
                  />
                </label>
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5">
                    <FieldLabel>Day</FieldLabel>
                    <Combobox
                      onValueChange={(dayOfWeek) => setDayMenuForm((form) => ({ ...form, dayOfWeek }))}
                      options={dayOptions}
                      value={dayMenuForm.dayOfWeek}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Service label</FieldLabel>
                    <Combobox
                      onValueChange={(serviceLabel) => setDayMenuForm((form) => ({ ...form, serviceLabel }))}
                      options={serviceLabelOptions}
                      value={dayMenuForm.serviceLabel}
                    />
                  </label>
                </div>
                <label className="grid gap-1.5">
                  <FieldLabel>Title</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setDayMenuForm((form) => ({ ...form, title: event.target.value }))}
                    placeholder="Monday lunch"
                    value={dayMenuForm.title}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Menu details</FieldLabel>
                  <textarea
                    className={textareaClasses("min-h-32")}
                    onChange={(event) => setDayMenuForm((form) => ({ ...form, menuText: event.target.value }))}
                    required
                    value={dayMenuForm.menuText}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Sort order</FieldLabel>
                  <input
                    className={inputClasses()}
                    min={0}
                    onChange={(event) => setDayMenuForm((form) => ({ ...form, sortOrder: event.target.value }))}
                    type="number"
                    value={dayMenuForm.sortOrder}
                  />
                </label>
                <CheckboxRow
                  checked={dayMenuForm.isPublished}
                  label="Published"
                  onChange={(isPublished) => setDayMenuForm((form) => ({ ...form, isPublished }))}
                />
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
              disabled={pending || (deleteState?.kind === "plan" && confirmText !== "CONFIRM")}
              onClick={() => {
                if (deleteState?.kind === "plan") {
                  void submitDelete(
                    () => deleteSubscriptionPlan(deleteState.plan.id, confirmText),
                    "Subscription plan deleted.",
                  );
                } else if (deleteState?.kind === "component") {
                  void submitDelete(
                    () => deleteSubscriptionPlanComponent(deleteState.component.id),
                    "Plan component deleted.",
                  );
                } else if (deleteState?.kind === "day-menu") {
                  void submitDelete(
                    () => deleteSubscriptionPlanDayMenu(deleteState.dayMenu.id),
                    "Day menu deleted.",
                  );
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
    </TooltipProvider>
  );
}

function PlanDetailSection({
  actionLabel,
  children,
  count,
  Icon,
  onAdd,
  title,
}: {
  actionLabel: string;
  children: ReactNode;
  count: number;
  Icon: LucideIcon;
  onAdd: () => void;
  title: string;
}) {
  return (
    <section className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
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

function SmallEmpty({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-4 text-center">
      <p className="text-sm font-bold text-muted-foreground">{title}</p>
    </div>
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
  if (deleteState?.kind === "plan") {
    return `Delete ${deleteState.plan.name}`;
  }

  if (deleteState?.kind === "component") {
    return `Delete ${deleteState.component.name}`;
  }

  if (deleteState?.kind === "day-menu") {
    return "Delete day menu";
  }

  return "Delete record";
}

function deleteDialogDescription(deleteState: DeleteState) {
  if (deleteState?.kind === "plan") {
    return "This will delete the plan, its components, and its day-wise menus. Existing subscriptions keep their saved snapshot, but the reusable plan record is removed. Type CONFIRM to continue.";
  }

  if (deleteState?.kind === "component") {
    return "This component will be removed from the plan contents.";
  }

  if (deleteState?.kind === "day-menu") {
    return "This disclosed day-wise menu will be removed from the plan.";
  }

  return "";
}
