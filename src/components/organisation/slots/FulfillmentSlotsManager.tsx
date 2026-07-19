"use client";

import { Check, Clock3, Edit3, Eye, EyeOff, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  createFulfillmentSlot,
  setFulfillmentSlotActive,
  updateFulfillmentSlot,
  type FulfillmentSlotInput,
} from "@/actions/fulfillment-slot.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type { FulfillmentSlotDto } from "@/lib/fulfillment/slot-data";

type SlotForm = {
  endTime: string;
  isActive: boolean;
  name: string;
  sortOrder: string;
  startTime: string;
};

const inputClass =
  "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none focus:border-primary";

function formForSlot(slot: FulfillmentSlotDto | null): SlotForm {
  return {
    endTime: slot?.endTime ?? "",
    isActive: slot?.isActive ?? true,
    name: slot?.name ?? "",
    sortOrder: String(slot?.sortOrder ?? 0),
    startTime: slot?.startTime ?? "",
  };
}

export function FulfillmentSlotsManager({ slots }: { slots: FulfillmentSlotDto[] }) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [drawerSlot, setDrawerSlot] = useState<FulfillmentSlotDto | null | undefined>(undefined);
  const [form, setForm] = useState<SlotForm>(formForSlot(null));
  const [pending, setPending] = useState(false);

  function openDrawer(slot: FulfillmentSlotDto | null) {
    setDrawerSlot(slot);
    setForm(formForSlot(slot));
  }

  function closeDrawer() {
    setDrawerSlot(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const input: FulfillmentSlotInput = { ...form, sortOrder: Number(form.sortOrder) };

    try {
      if (drawerSlot) {
        await updateFulfillmentSlot(drawerSlot.id, input);
        toast.success("Slot updated.");
      } else {
        await createFulfillmentSlot(input);
        toast.success("Slot created.");
      }
      closeDrawer();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Slot could not be saved.");
    } finally {
      setPending(false);
    }
  }

  async function toggleActive(slot: FulfillmentSlotDto) {
    setPending(true);
    try {
      await setFulfillmentSlotActive(slot.id, !slot.isActive);
      toast.success(slot.isActive ? "Slot deactivated." : "Slot activated.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Slot could not be updated.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Set the delivery, pickup, and prep windows available across orders and subscriptions.</p>
        </div>
        <Button onClick={() => openDrawer(null)} type="button">
          <Plus aria-hidden="true" className="size-4" />
          Add slot
        </Button>
      </div>

      {slots.length === 0 ? (
        <Empty>
          <Clock3 aria-hidden="true" className="size-8 text-muted-foreground" />
          <EmptyTitle>No fulfillment slots yet</EmptyTitle>
          <Button onClick={() => openDrawer(null)} type="button">
            <Plus aria-hidden="true" className="size-4" />
            Create your first slot
          </Button>
        </Empty>
      ) : (
        <div className="grid gap-2">
          {slots.map((slot) => (
            <article className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" key={slot.id}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">{slot.name}</h2>
                  <Badge variant={slot.isActive ? "muted" : "outline"}>{slot.isActive ? "Active" : "Inactive"}</Badge>
                </div>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{slot.startTime} – {slot.endTime} · Sort {slot.sortOrder}</p>
              </div>
              <div className="flex gap-2">
                <Button disabled={pending} onClick={() => openDrawer(slot)} size="sm" type="button" variant="outline">
                  <Edit3 aria-hidden="true" className="size-4" /> Edit
                </Button>
                <Button disabled={pending} onClick={() => void toggleActive(slot)} size="sm" type="button" variant="outline">
                  {slot.isActive ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  {slot.isActive ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Drawer direction={isDesktop ? "right" : "bottom"} open={drawerSlot !== undefined} onOpenChange={(open) => (!open ? closeDrawer() : undefined)}>
        <DrawerContent className="h-[70dvh] md:h-dvh">
          <form className="flex h-full min-h-0 flex-col" onSubmit={submit}>
            <DrawerHeader>
              <DrawerTitle>{drawerSlot ? "Edit fulfillment slot" : "Add fulfillment slot"}</DrawerTitle>
              <DrawerDescription>Active slots appear when scheduling orders and recurring services.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="grid content-start gap-4">
              <label className="grid gap-1.5"><span className="text-sm font-bold">Name</span><input className={inputClass} onChange={(event) => setForm((value) => ({ ...value, name: event.target.value }))} required value={form.name} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5"><span className="text-sm font-bold">Starts</span><input className={inputClass} onChange={(event) => setForm((value) => ({ ...value, startTime: event.target.value }))} required type="time" value={form.startTime} /></label>
                <label className="grid gap-1.5"><span className="text-sm font-bold">Ends</span><input className={inputClass} onChange={(event) => setForm((value) => ({ ...value, endTime: event.target.value }))} required type="time" value={form.endTime} /></label>
              </div>
              <label className="grid gap-1.5"><span className="text-sm font-bold">Sort order</span><input className={inputClass} min={0} onChange={(event) => setForm((value) => ({ ...value, sortOrder: event.target.value }))} type="number" value={form.sortOrder} /></label>
              <label className="flex min-h-12 items-center gap-3 rounded-lg border border-border p-3"><input checked={form.isActive} className="size-5 accent-primary" onChange={(event) => setForm((value) => ({ ...value, isActive: event.target.checked }))} type="checkbox" /><span className="text-sm font-bold">Active and available for scheduling</span></label>
            </DrawerBody>
            <div className="flex justify-end gap-2 border-t border-border p-4">
              <Button disabled={pending} onClick={closeDrawer} type="button" variant="outline">Cancel</Button>
              <Button disabled={pending} type="submit">{pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Check aria-hidden="true" className="size-4" />}{pending ? "Saving..." : "Save slot"}</Button>
            </div>
          </form>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
