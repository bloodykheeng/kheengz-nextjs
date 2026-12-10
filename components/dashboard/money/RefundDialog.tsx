"use client";

import React, { useState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import { confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import { Field } from "@/components/dashboard/ui";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import { ugx } from "@/lib/format";
import { applyServerErrors, requiredText } from "@/lib/validation";
import type { RefundPayload } from "@/services/money/money-service";

const schema = z.object({ refund_reference: requiredText("Enter the reference of the money sent back.").max(80, "Keep it under 80 characters.") });
type Values = z.infer<typeof schema>;

/**
 * Record a refund Kheengz sent from its wallet (docs/payments.md): the money goes back outside Kheengz, by the
 * gateway's dashboard, and this keeps its reference. Used for a cancelled part paid online and for money that landed
 * with nothing to pay for.
 */
export function RefundDialog({ target, onClose, record, onDone }: {
  /** What is refunded: null keeps the dialog closed. */
  target: { id: string; amount: number; to: string; what: string; through?: string | null } | null;
  onClose: () => void;
  record: (id: string, payload: RefundPayload) => Promise<{ message: string }>;
  onDone: (message: string) => Promise<void> | void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setError, formState: { errors, isDirty } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { refund_reference: "" } });
  useResetOnOpen(target !== null, target?.id ?? "", () => {
    setFormError(null);
    reset({ refund_reference: "" });
  });
  const save = useMutation({
    mutationFn: (v: Values) => record(target!.id, v),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await onDone(response.message);
      onClose();
    },
    onError: (error) => setFormError(applyServerErrors(error, setError, ["refund_reference"])),
  });
  const close = guardedClose(isDirty, save.isPending, onClose);

  return (
    <Dialog header="Record a refund" visible={target !== null} onHide={close} style={{ width: "min(30rem, 95vw)" }} closable={!save.isPending}>
      {target && (
        <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => { setFormError(null); confirmSubmit(`the refund of ${ugx(target.amount)}`, () => save.mutateAsync(v)); })}>
          <p className="text-sm text-(--text-secondary)">
            Send {ugx(target.amount)} back to {target.to} for {target.what} from {target.through ? `${target.through}'s` : "the gateway's"} own dashboard first, then record its reference here.
          </p>
          <Field label="Refund reference" required hint="The transaction ID the gateway gave for the money sent back." error={errors.refund_reference?.message} htmlFor="refund-reference">
            <Controller control={control} name="refund_reference" render={({ field }) => <InputText id="refund-reference" {...field} className="w-full" invalid={!!errors.refund_reference} autoFocus />} />
          </Field>
          {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
          <div className="flex justify-end gap-2 border-t border-(--border-color) pt-4">
            <Button type="button" text label="Cancel" onClick={close} disabled={save.isPending} />
            <Button type="submit" icon="pi pi-check" label="Record it" loading={save.isPending} />
          </div>
        </form>
      )}
    </Dialog>
  );
}
