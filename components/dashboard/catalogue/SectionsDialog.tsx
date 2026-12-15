"use client";

import React, { useRef, useState } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Dialog } from "@/components/common/Dialog";
import { InputText } from "primereact/inputtext";
import type { AxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState } from "@/components/dashboard/ui";
import { confirmAction, confirmSubmit } from "@/components/dashboard/ConfirmAction";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import { plural } from "@/lib/plural";
import type { ApiErrorBody } from "@/lib/validation";
import { createShopSection, deleteShopSection, getShopSections, moveShopSection, updateShopSection } from "@/services/catalogue/catalogue-service";
import type { ShopSection } from "@/services/types/catalogue";
import { Bar } from "@/components/dashboard/RecordSkeleton";

const firstError = (e: AxiosError<ApiErrorBody>) => {
  const errors = e.response?.data?.errors;
  return (errors && Object.values(errors)[0]?.[0]) || e.response?.data?.message || "That did not save. Try again.";
};

/** The section and every section inside it, from the list in menu order (each followed by those inside it). */
function branchOf(list: ShopSection[], id: string): Set<string> {
  const ids = new Set([id]);
  list.forEach((s) => {
    if (s.parent_id && ids.has(s.parent_id)) ids.add(s.id);
  });
  return ids;
}

/**
 * A shop's own sections (D32), inside each other as deep as Kheengz allows (D53: Audio › Earphones › Wireless). Add one
 * at the top or inside another, rename it or move it elsewhere, order it among the sections beside it, and remove it;
 * removing one only takes its products out of it.
 */
export default function SectionsDialog({ shopId, visible, onHide }: { shopId: string; visible: boolean; onHide: () => void }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const sections = useQuery({ queryKey: ["shop-sections", shopId], queryFn: () => getShopSections(shopId), enabled: visible });
  const list = sections.data ?? [];
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; parent_id: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nameBox = useRef<HTMLInputElement>(null);
  useResetOnOpen(visible, shopId, () => {
    setName("");
    setParentId(null);
    setEditing(null);
    setError(null);
  });

  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["shop-sections", shopId] }), queryClient.invalidateQueries({ queryKey: ["products", shopId] })]);
  const add = useMutation({
    mutationFn: () => createShopSection(shopId, { name: name.trim(), parent_id: parentId }),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await refresh();
      setName("");
      toast.success(response.message);
    },
    onError: (e: AxiosError<ApiErrorBody>) => setError(firstError(e)),
  });
  const save = useMutation({
    mutationFn: (r: { id: string; name: string; parent_id: string | null }) => updateShopSection(shopId, r.id, { name: r.name.trim(), parent_id: r.parent_id }),
    meta: { skipGlobalError: true },
    onSuccess: async () => {
      await refresh();
      setEditing(null);
    },
    onError: (e: AxiosError<ApiErrorBody>) => setError(firstError(e)),
  });
  const reorder = useMutation({
    mutationFn: ({ id, direction }: { id: string; direction: "up" | "down" }) => moveShopSection(shopId, id, direction),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (s: ShopSection) => deleteShopSection(shopId, s.id),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.message);
    },
    onError: (e: AxiosError<ApiErrorBody>) => setError(firstError(e)),
  });

  const holders = (except?: Set<string>) => [
    { label: "At the top", value: null as string | null },
    ...list.filter((s) => s.can_hold_more && !except?.has(s.id)).map((s) => ({ label: s.path, value: s.id as string | null })),
  ];
  const siblings = (s: ShopSection) => list.filter((x) => x.parent_id === s.parent_id);
  const addInside = (s: ShopSection) => {
    setParentId(s.id);
    setError(null);
    nameBox.current?.focus();
  };

  return (
    <Dialog header="Shop sections" visible={visible} onHide={onHide} style={{ width: "min(38rem, 95vw)" }}>
      <div className="space-y-4">
        <p className="text-sm text-(--text-secondary)">
          Your own groups for your shop&apos;s menu, named as you like. Put sections inside each other to arrange a big shop; a section&apos;s page shows what is in the sections inside it too. A product can be in several.
        </p>
        <form className="grid gap-2 sm:grid-cols-[1fr_14rem_auto]" noValidate onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          if (name.trim().length < 2) return setError("Enter the section name.");
          confirmSubmit("this section", () => add.mutateAsync());
        }}>
          <InputText ref={nameBox} value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter the section name" aria-label="New section name" className="min-w-0" />
          <Dropdown value={parentId} options={holders()} onChange={(e) => setParentId(e.value ?? null)} placeholder="At the top" aria-label="Inside" filter={list.length > 8} className="w-full" />
          <Button type="submit" icon="pi pi-plus" label="Add" loading={add.isPending} />
        </form>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {sections.isPending ? (
          <ul className="space-y-3 rounded-xl border border-(--border-color) p-3" role="status" aria-label="Loading">{[0, 1, 2].map((i) => <li key={i} className="space-y-1.5"><Bar w="w-40" /><Bar w="w-20" h="h-3" /></li>)}</ul>
        ) : list.length === 0 ? (
          <EmptyState icon="pi-th-large" title="No sections yet" body="Add your first section above. Later ones can go inside it." />
        ) : (
          <ul className="divide-y divide-(--border-color) rounded-xl border border-(--border-color)">
            {list.map((s) => {
              const beside = siblings(s);
              const at = beside.findIndex((x) => x.id === s.id);
              return (
                <li key={s.id} className="flex items-center gap-2 py-2 pr-3" style={{ paddingLeft: `${0.75 + (s.depth - 1) * 1.25}rem` }}>
                  {editing?.id === s.id ? (
                    <form className="grid flex-1 gap-2 sm:grid-cols-[1fr_12rem_auto_auto]" onSubmit={(e) => { e.preventDefault(); setError(null); confirmSubmit("the changes", () => save.mutateAsync(editing)); }}>
                      <InputText value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="min-w-0" aria-label={`New name for ${s.name}`} autoFocus />
                      <Dropdown value={editing.parent_id} options={holders(branchOf(list, s.id))} onChange={(e) => setEditing({ ...editing, parent_id: e.value ?? null })} aria-label={`Where ${s.name} sits`} filter={list.length > 8} className="w-full" />
                      <Button type="submit" size="small" icon="pi pi-check" aria-label="Save" loading={save.isPending} />
                      <Button type="button" size="small" text icon="pi pi-times" aria-label="Cancel" onClick={() => setEditing(null)} />
                    </form>
                  ) : (
                    <>
                      {s.depth > 1 && <i className="pi pi-angle-right text-xs text-(--text-muted)" aria-hidden />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-(--text-primary)">{s.name}</span>
                        <span className="block text-xs text-(--text-muted)">{plural(s.products_count ?? 0, "product")}</span>
                      </span>
                      {s.can_hold_more && <Button type="button" text size="small" icon="pi pi-plus" aria-label={`Add a section inside ${s.name}`} tooltip="Add a section inside" tooltipOptions={{ position: "top" }} onClick={() => addInside(s)} />}
                      <Button type="button" text size="small" icon="pi pi-arrow-up" aria-label={`Move ${s.name} up`} disabled={at <= 0 || reorder.isPending} onClick={() => reorder.mutate({ id: s.id, direction: "up" })} />
                      <Button type="button" text size="small" icon="pi pi-arrow-down" aria-label={`Move ${s.name} down`} disabled={at === beside.length - 1 || reorder.isPending} onClick={() => reorder.mutate({ id: s.id, direction: "down" })} />
                      <Button type="button" text size="small" icon="pi pi-pencil" aria-label={`Rename or move ${s.name}`} onClick={() => { setError(null); setEditing({ id: s.id, name: s.name, parent_id: s.parent_id }); }} />
                      <Button type="button" text size="small" severity="danger" icon="pi pi-trash" aria-label={`Remove ${s.name}`}
                        onClick={() => list.some((x) => x.parent_id === s.id)
                          ? confirmAction({ header: `${s.name} cannot be removed yet`, message: "It has sections inside it. Move them elsewhere or remove them first.", blocked: true, accept: async () => undefined })
                          : confirmAction({ header: `Remove ${s.name}?`, message: "Its products stay in your shop; they only leave this section.", danger: true, acceptLabel: "Remove", accept: () => remove.mutateAsync(s) })} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
