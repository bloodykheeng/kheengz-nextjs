"use client";

import React, { useState } from "react";
import { Button } from "primereact/button";
import { InputSwitch } from "primereact/inputswitch";
import { Menu } from "primereact/menu";
import type { MenuItem } from "primereact/menuitem";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, EmptyState } from "@/components/dashboard/ui";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import HomeBlockDialog from "./HomeBlockDialog";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { dateTime } from "@/lib/format";
import { plural } from "@/lib/plural";
import { deleteHomeSection, moveHomeSection, updateHomeSection } from "@/services/storefront/look-service";
import { HOME_LIMITS, HOME_SECTION_KINDS, ONLY_ONE, type HomeSectionKind, type ShopHomeSection, type ShopLookPayload } from "@/services/types/storefront";

const ICON: Record<HomeSectionKind, string> = {
  Hero: "pi-image",
  "Shop sections": "pi-th-large",
  Products: "pi-shopping-bag",
  "Promo banner": "pi-megaphone",
  "Our story": "pi-book",
  "Visit us": "pi-map-marker",
  WhatsApp: "pi-whatsapp",
  Questions: "pi-question-circle",
};

/** One line under a block's name: what it shows. */
function summary(b: ShopHomeSection): string {
  switch (b.kind) {
    case "Products":
      return b.product_source === "Chosen" ? `${plural(b.products.length, "chosen product")}` : b.product_source === "Section" ? "A section's products" : "The newest products";
    case "Promo banner":
      return b.ends_at ? (new Date(b.ends_at).getTime() < Date.now() ? "Ended: not shown" : `Ends ${dateTime(b.ends_at)}`) : "No end";
    case "Questions":
      return plural(b.items.length, "question");
    case "Visit us":
      return "Your locations and opening hours";
    case "Shop sections":
      return "Your sections, with their photos";
    case "WhatsApp":
      return "A chat button on every page";
    default:
      return b.body ? b.body.slice(0, 80) : b.image_url ? "With a picture" : "Your banner and tagline";
  }
}

/**
 * The shop's homepage, block by block (D38): add, fill, turn off, move up and down, remove. At most 12; Hero,
 * Visit us and WhatsApp once each.
 */
export default function HomeBlocksCard({ shopId, payload, editable }: { shopId: string; payload: ShopLookPayload; editable: boolean }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const blocks = payload.home_sections;
  const [editing, setEditing] = useState<{ kind: HomeSectionKind; block: ShopHomeSection | null } | null>(null);
  const addMenu = React.useRef<Menu>(null);

  const store = async (next: ShopHomeSection[]) => {
    queryClient.setQueryData<ShopLookPayload>(["shop-look", shopId], (old) => (old ? { ...old, home_sections: next } : old));
    await queryClient.invalidateQueries({ queryKey: ["storefront-preview", shopId] });
  };
  const move = useMutation({ mutationFn: (v: { id: string; direction: "up" | "down" }) => moveHomeSection(shopId, v.id, v.direction), onSuccess: (r) => store(r.data) });
  const toggle = useMutation({
    mutationFn: (b: ShopHomeSection) => updateHomeSection(shopId, b.id, { is_active: !b.is_active }),
    onSuccess: async (r) => {
      await store(r.data);
      toast.success(r.message);
    },
  });
  const remove = useMutation({
    mutationFn: (b: ShopHomeSection) => deleteHomeSection(shopId, b.id),
    onSuccess: async (r) => {
      await store(r.data);
      toast.success(r.message);
    },
  });

  const taken = new Set(blocks.map((b) => b.kind));
  const full = blocks.length >= HOME_LIMITS.blocks;
  const addItems: MenuItem[] = HOME_SECTION_KINDS.map((kind) => ({
    label: kind,
    icon: `pi ${ICON[kind]}`,
    disabled: ONLY_ONE.has(kind) && taken.has(kind),
    command: () => setEditing({ kind, block: null }),
  }));

  return (
    <Card
      title="Homepage"
      actions={editable ? (
        <>
          <Menu model={addItems} popup ref={addMenu} id="add-block-menu" />
          <Button type="button" icon="pi pi-plus" label="Add block" onClick={(e) => addMenu.current?.toggle(e)} disabled={full} aria-controls="add-block-menu" aria-haspopup
            tooltip={full ? `A homepage holds ${HOME_LIMITS.blocks} blocks. Remove one to add another.` : undefined} tooltipOptions={{ showOnDisabled: true, position: "left" }} />
        </>
      ) : undefined}
    >
      <p className="mb-4 text-sm text-(--text-secondary)">Your page from top to bottom. A block with nothing to show (a row with no product on sale, an ended offer) is left out for buyers.</p>
      {blocks.length === 0 ? (
        <EmptyState icon="pi-objects-column" title="No blocks yet" body="Add a Hero and a Products row to start." />
      ) : (
        <ol className="divide-y divide-(--border-color) rounded-xl border border-(--border-color)">
          {blocks.map((b, i) => (
            <li key={b.id} className={`flex items-center gap-3 px-3 py-2.5 ${b.is_active ? "" : "opacity-60"}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--brand-light) text-(--brand-ink)"><span className={`pi ${ICON[b.kind]}`} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-(--text-primary)">{b.title || b.kind}{b.title && b.title !== b.kind && <span className="font-normal text-(--text-muted)"> · {b.kind}</span>}</span>
                <span className="block truncate text-xs text-(--text-muted)">{b.is_active ? summary(b) : "Off: not shown"}</span>
              </span>
              {editable && (
                <>
                  <InputSwitch checked={b.is_active} onChange={() => toggle.mutate(b)} disabled={toggle.isPending} aria-label={`Show ${b.title || b.kind} on my page`} className="shrink-0" />
                  <Button type="button" text size="small" icon="pi pi-arrow-up" aria-label={`Move ${b.title || b.kind} up`} disabled={i === 0 || move.isPending} onClick={() => move.mutate({ id: b.id, direction: "up" })} />
                  <Button type="button" text size="small" icon="pi pi-arrow-down" aria-label={`Move ${b.title || b.kind} down`} disabled={i === blocks.length - 1 || move.isPending} onClick={() => move.mutate({ id: b.id, direction: "down" })} />
                  <Button type="button" text size="small" icon="pi pi-pencil" aria-label={`Edit ${b.title || b.kind}`} onClick={() => setEditing({ kind: b.kind, block: b })} />
                  <Button type="button" text size="small" severity="danger" icon="pi pi-trash" aria-label={`Remove ${b.title || b.kind}`}
                    onClick={() => confirmAction({ header: `Remove the ${b.kind} block?`, message: "It leaves your page. You can add another any time.", danger: true, acceptLabel: "Remove", accept: () => remove.mutateAsync(b) })} />
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {editing && (
        <HomeBlockDialog shopId={shopId} kind={editing.kind} block={editing.block} visible={editing !== null} onHide={() => setEditing(null)} onSaved={store} />
      )}
    </Card>
  );
}
