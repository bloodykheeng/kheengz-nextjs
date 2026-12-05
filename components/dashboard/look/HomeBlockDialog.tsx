"use client";

import React, { useState } from "react";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { MultiSelect } from "primereact/multiselect";
import { SelectButton } from "primereact/selectbutton";
import type { AxiosError } from "axios";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog } from "@/components/common/Dialog";
import { Field, SwitchRow } from "@/components/dashboard/ui";
import { confirmSubmit, guardedClose } from "@/components/dashboard/ConfirmAction";
import PhotoUploaderPicker, { type UploadedPhoto } from "@/components/dashboard/forms/PhotoUploaderPicker";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useResetOnOpen } from "@/hooks/useResetOnOpen";
import type { ApiErrorBody } from "@/lib/validation";
import { getProducts, getShopSections } from "@/services/catalogue/catalogue-service";
import { createHomeSection, updateHomeSection, type BlockChanges } from "@/services/storefront/look-service";
import { HOME_LIMITS, HOME_PRODUCT_SOURCES, type HomeProductSource, type HomeSectionKind, type ShopHomeSection } from "@/services/types/storefront";

/** What each kind of block asks for (HomeSectionKind, docs/storefront.md). */
const FIELDS: Record<HomeSectionKind, { body?: string; image?: boolean; titleLabel: string; titleHint: string }> = {
  Hero: { titleLabel: "Headline", titleHint: "Left empty, your shop's name.", body: "Line under the headline (left empty, your tagline)", image: true },
  "Shop sections": { titleLabel: "Title", titleHint: "Left empty: Shop by section." },
  Products: { titleLabel: "Title", titleHint: "Like New in, Best sellers, Back to school." },
  "Promo banner": { titleLabel: "Offer", titleHint: "Like Back to school: 20% off basins.", body: "More about the offer", image: true },
  "Our story": { titleLabel: "Title", titleHint: "Left empty: Our story.", body: "Your story", image: true },
  "Visit us": { titleLabel: "Title", titleHint: "Left empty: Visit us. Shows your locations and opening hours." },
  WhatsApp: { titleLabel: "Button text", titleHint: "Left empty: Chat with us. A button to your shop's phone floats on every page." },
  Questions: { titleLabel: "Title", titleHint: "Left empty: Questions." },
};

const SOURCE_LABEL: Record<HomeProductSource, string> = { Newest: "Newest", Section: "A section", Chosen: "I choose" };

type Item = { question: string; answer: string };

/**
 * Add or change one homepage block. Only what changed is sent (the API keeps the rest), and the kind's rules are
 * checked here first so the vendor sees what is missing before saving.
 */
export default function HomeBlockDialog({ shopId, kind, block, visible, onHide, onSaved }: {
  shopId: string;
  kind: HomeSectionKind;
  block: ShopHomeSection | null;
  visible: boolean;
  onHide: () => void;
  onSaved: (blocks: ShopHomeSection[]) => void;
}) {
  const toast = usePrimeReactToast();
  const fields = FIELDS[kind];
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState<UploadedPhoto | null>(null);
  const [source, setSource] = useState<HomeProductSource>("Newest");
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // A fresh form each time it opens: the block's values, or blank for a new one.
  useResetOnOpen(visible, `${kind}-${block?.id ?? "new"}-${block?.updated_at ?? ""}`, () => {
    setTitle(block?.title ?? "");
    setBody(block?.body ?? "");
    setImage(block?.image_url ? { previewUrl: block.image_url, status: "existing" } : null);
    setSource(block?.product_source ?? "Newest");
    setSectionId(block?.shop_section_id ?? null);
    setProductIds(block?.products.map((p) => p.id) ?? []);
    setEndsAt(block?.ends_at ? new Date(block.ends_at) : null);
    setItems(block?.items.length ? block.items : kind === "Questions" ? [{ question: "", answer: "" }] : []);
    setActive(block?.is_active ?? true);
    setErrors({});
  });

  const needsSections = kind === "Promo banner" || (kind === "Products" && source === "Section");
  const sections = useQuery({ queryKey: ["shop-sections", shopId], queryFn: () => getShopSections(shopId), enabled: visible && needsSections });
  const products = useQuery({ queryKey: ["home-block-products", shopId], queryFn: () => getProducts(shopId, { per_page: 100 }), enabled: visible && kind === "Products" && source === "Chosen" });

  const changes = (): BlockChanges => {
    const out: BlockChanges = {};
    const was = (v: string | null | undefined) => v ?? "";
    if (!block || title.trim() !== was(block.title)) out.title = title.trim() || null;
    if (fields.body && (!block || body.trim() !== was(block.body))) out.body = body.trim() || null;
    if (fields.image) {
      if (image?.status === "new" && image.file) out.image = image.file;
      else if (!image && block?.image_url) out.remove_image = true;
    }
    if (kind === "Products") {
      if (!block || source !== block.product_source) out.product_source = source;
      if (source === "Section" && (!block || sectionId !== block.shop_section_id)) out.shop_section_id = sectionId;
      if (source === "Chosen" && (!block || productIds.join() !== block.products.map((p) => p.id).join())) out.product_ids = productIds;
    }
    if (kind === "Promo banner") {
      if (!block || sectionId !== block.shop_section_id) out.shop_section_id = sectionId;
      const iso = endsAt ? endsAt.toISOString() : null;
      if (!block || (iso ?? "") !== (block.ends_at ? new Date(block.ends_at).toISOString() : "")) out.ends_at = iso;
    }
    if (kind === "Questions") {
      const clean = items.map((i) => ({ question: i.question.trim(), answer: i.answer.trim() }));
      if (!block || JSON.stringify(clean) !== JSON.stringify(block.items)) out.items = clean;
    }
    if (!block || active !== block.is_active) out.is_active = active;
    return out;
  };
  // An edit is dirty when something differs; a new block once anything is filled in (an empty Hero is still valid to add).
  const dirty = block
    ? Object.keys(changes()).length > 0
    : Boolean(title.trim() || body.trim() || image || productIds.length || endsAt || sectionId || source !== "Newest" || !active || items.some((i) => i.question.trim() || i.answer.trim()));

  const save = useMutation({
    mutationFn: () => (block ? updateHomeSection(shopId, block.id, changes()) : createHomeSection(shopId, { kind, ...changes() })),
    meta: { skipGlobalError: true },
    onSuccess: (response) => {
      toast.success(response.message);
      onSaved(response.data);
      onHide();
    },
    onError: (e: AxiosError<ApiErrorBody>) => {
      const found = e.response?.data?.errors ?? {};
      setErrors(Object.fromEntries(Object.entries(found).map(([k, v]) => [k.replace(/\.\d+.*$/, ""), v[0]])));
      if (!Object.keys(found).length) toast.error(e.response?.data?.message ?? "That did not save. Try again.");
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (kind === "Promo banner" && !title.trim()) found.title = 'Say what the promotion is, like "Back to school: 20% off basins".';
    if (kind === "Promo banner" && endsAt && endsAt.getTime() <= Date.now()) found.ends_at = "The promotion must end in the future.";
    if (kind === "Our story" && !body.trim()) found.body = "Tell buyers your story in a few lines.";
    if (kind === "Products" && source === "Section" && !sectionId) found.shop_section_id = "Choose the section whose products it shows.";
    if (kind === "Products" && source === "Chosen" && productIds.length === 0) found.product_ids = "Choose the products it shows.";
    if (kind === "Questions") {
      if (items.length === 0) found.items = "Add at least one question with its answer.";
      else if (items.some((i) => !i.question.trim() || !i.answer.trim())) found.items = "Each question needs its answer.";
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    confirmSubmit(block ? "this block" : `the ${kind} block`, () => save.mutateAsync());
  };

  const close = guardedClose(dirty, save.isPending, onHide);
  const sectionOptions = (sections.data ?? []).map((s) => ({ label: s.name, value: s.id }));

  return (
    <Dialog header={block ? `${kind} block` : `Add a ${kind} block`} visible={visible} onHide={close} style={{ width: "min(36rem, 95vw)" }}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" label="Cancel" outlined onClick={close} disabled={save.isPending} />
          <Button type="submit" form="home-block-form" label={block ? "Save" : "Add block"} icon="pi pi-check" loading={save.isPending} disabled={block !== null && !dirty} />
        </div>
      }>
      <form id="home-block-form" noValidate onSubmit={submit} className="space-y-4">
        <Field label={fields.titleLabel} error={errors.title} hint={fields.titleHint} required={kind === "Promo banner"}>
          <InputText value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="w-full" />
        </Field>

        {fields.body && (
          <Field label={fields.body} error={errors.body} required={kind === "Our story"}>
            <InputTextarea value={body} onChange={(e) => setBody(e.target.value)} rows={kind === "Our story" ? 6 : 3} maxLength={2000} autoResize className="w-full" />
          </Field>
        )}

        {kind === "Products" && (
          <>
            <Field label="Which products" error={errors.product_source}>
              <SelectButton value={source} onChange={(e) => e.value && setSource(e.value)} options={HOME_PRODUCT_SOURCES.map((s) => ({ label: SOURCE_LABEL[s], value: s }))} allowEmpty={false} />
            </Field>
            {source === "Section" && (
              <Field label="Section" error={errors.shop_section_id} hint={sectionOptions.length === 0 && !sections.isPending ? "Your shop has no sections yet. Add them from the products page." : undefined}>
                <Dropdown value={sectionId} onChange={(e) => setSectionId(e.value)} options={sectionOptions} placeholder="Choose a section" loading={sections.isPending} className="w-full" />
              </Field>
            )}
            {source === "Chosen" && (
              <Field label="Products" error={errors.product_ids} hint={`Up to ${HOME_LIMITS.products}, shown in the order you pick them. Only those on sale show.`}>
                <MultiSelect value={productIds} onChange={(e) => setProductIds(e.value)} filter display="chip" selectionLimit={HOME_LIMITS.products} loading={products.isPending}
                  options={(products.data?.data ?? []).map((p) => ({ label: p.status === "Active" ? p.name : `${p.name} (${p.status})`, value: p.id }))} placeholder="Choose products" className="w-full" />
              </Field>
            )}
          </>
        )}

        {kind === "Promo banner" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Links to" error={errors.shop_section_id} hint="Left empty: all your products.">
              <Dropdown value={sectionId} onChange={(e) => setSectionId(e.value)} options={sectionOptions} placeholder="All products" showClear loading={sections.isPending} className="w-full" />
            </Field>
            <Field label="Ends" error={errors.ends_at} hint="Shows a countdown, then the banner goes. Left empty: no end.">
              <Calendar value={endsAt} onChange={(e) => setEndsAt(e.value ?? null)} showTime hourFormat="12" dateFormat="dd/mm/yy" minDate={new Date()} showButtonBar className="w-full" />
            </Field>
          </div>
        )}

        {kind === "Questions" && (
          <Field label="Questions and answers" error={errors.items} hint={`Up to ${HOME_LIMITS.questions}.`}>
            <ol className="space-y-3">
              {items.map((item, i) => (
                <li key={i} className="space-y-2 rounded-xl border border-(--border-color) p-3">
                  <div className="flex gap-2">
                    <InputText value={item.question} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} placeholder="Do you deliver?" maxLength={200} aria-label={`Question ${i + 1}`} className="min-w-0 flex-1" />
                    <Button type="button" text severity="danger" icon="pi pi-trash" aria-label={`Remove question ${i + 1}`} onClick={() => setItems(items.filter((_, j) => j !== i))} />
                  </div>
                  <InputTextarea value={item.answer} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} placeholder="Yes, by boda anywhere in Kampala." rows={2} maxLength={1000} autoResize aria-label={`Answer ${i + 1}`} className="w-full" />
                </li>
              ))}
            </ol>
            {items.length < HOME_LIMITS.questions && <Button type="button" text icon="pi pi-plus" label="Add a question" onClick={() => setItems([...items, { question: "", answer: "" }])} />}
          </Field>
        )}

        {fields.image && (
          <div>
            <PhotoUploaderPicker label="Picture" photo={image} existingPhoto={null} onChange={setImage} />
            <small className={`block text-xs ${errors.image ? "text-red-500" : "text-(--text-muted)"}`}>{errors.image ?? (kind === "Hero" ? "Wide, like 1600 by 600. Left empty, your banner." : "Wide pictures look best.")}</small>
          </div>
        )}

        <SwitchRow label="Show on my page" hint="Off keeps the block without showing it." checked={active} onChange={setActive} />
      </form>
    </Dialog>
  );
}
