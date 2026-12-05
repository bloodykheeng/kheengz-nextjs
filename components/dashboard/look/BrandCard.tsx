"use client";

import React, { useState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { SelectButton } from "primereact/selectbutton";
import type { AxiosError } from "axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, Field } from "@/components/dashboard/ui";
import { confirmSubmit } from "@/components/dashboard/ConfirmAction";
import PhotoUploaderPicker, { type UploadedPhoto } from "@/components/dashboard/forms/PhotoUploaderPicker";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { fontPair } from "@/lib/storefront/fonts";
import { contrastRatio, isHexColour, shopThemeStyle } from "@/lib/storefront/theme";
import type { ApiErrorBody } from "@/lib/validation";
import { updateShopLook, type LookChanges } from "@/services/storefront/look-service";
import { CORNER_STYLES, FONT_PAIRS, MIN_CONTRAST, type CornerStyle, type FontPair, type ShopLookPayload } from "@/services/types/storefront";

/** Ready palettes whose main colour reads on white (each 4.5:1 or more), the shop type's own first. */
const PRESETS = [
  { name: "Royal", primary: "#0E5E45", accent: "#D9A21B" },
  { name: "Cobalt", primary: "#2348D8", accent: "#F7C531" },
  { name: "Busuuti", primary: "#B0175E", accent: "#0F5C63" },
  { name: "Slate", primary: "#334155", accent: "#EA580C" },
  { name: "Market", primary: "#2E7D32", accent: "#E53935" },
  { name: "Plum", primary: "#5B2A86", accent: "#F2B134" },
  { name: "Lake", primary: "#0B5C7A", accent: "#F59E0B" },
  { name: "Charcoal", primary: "#1F2937", accent: "#22C55E" },
];

const FONT_HINT: Record<FontPair, string> = { Modern: "Clean and sharp", Classic: "Elegant serif headings", Friendly: "Soft and round", Bold: "Loud, characterful headings" };

type Photo = UploadedPhoto | null;

/**
 * How the shop looks to buyers (D38): colours, fonts, corners, tagline, logo and banner, with a live sample. The
 * main colour must read on white; the reason is shown as the vendor picks, before the API would refuse it.
 */
export default function BrandCard({ shopId, payload, editable }: { shopId: string; payload: ShopLookPayload; editable: boolean }) {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { chosen, defaults, look } = payload;

  const [primary, setPrimary] = useState(chosen.brand_primary ?? "");
  const [accent, setAccent] = useState(chosen.brand_accent ?? "");
  const [font, setFont] = useState<FontPair>(chosen.font_pair ?? "Modern");
  const [corners, setCorners] = useState<CornerStyle>(chosen.corner_style ?? "Rounded");
  const [tagline, setTagline] = useState(chosen.tagline ?? "");
  const [logo, setLogo] = useState<Photo>(look.logo_url ? { previewUrl: look.logo_url, status: "existing" } : null);
  const [banner, setBanner] = useState<Photo>(look.banner_url ? { previewUrl: look.banner_url, status: "existing" } : null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const shownPrimary = isHexColour(primary) ? primary.toUpperCase() : defaults.primary;
  const shownAccent = isHexColour(accent) ? accent.toUpperCase() : defaults.accent;
  const ratio = contrastRatio(shownPrimary, "#FFFFFF");
  const readable = ratio >= MIN_CONTRAST;

  const changes = (): LookChanges => {
    const out: LookChanges = {};
    if ((primary || null) !== chosen.brand_primary) out.brand_primary = primary || null;
    if ((accent || null) !== chosen.brand_accent) out.brand_accent = accent || null;
    if (font !== (chosen.font_pair ?? "Modern")) out.font_pair = font;
    if (corners !== (chosen.corner_style ?? "Rounded")) out.corner_style = corners;
    if ((tagline.trim() || null) !== chosen.tagline) out.tagline = tagline.trim() || null;
    if (logo?.status === "new" && logo.file) out.logo = logo.file;
    else if (!logo && look.logo_url) out.remove_logo = true;
    if (banner?.status === "new" && banner.file) out.banner = banner.file;
    else if (!banner && look.banner_url) out.remove_banner = true;
    return out;
  };
  const dirty = Object.keys(changes()).length > 0;

  const save = useMutation({
    mutationFn: () => updateShopLook(shopId, changes()),
    meta: { skipGlobalError: true },
    onSuccess: async (response) => {
      queryClient.setQueryData(["shop-look", shopId], response.data);
      await queryClient.invalidateQueries({ queryKey: ["storefront-preview", shopId] });
      toast.success(response.message);
    },
    onError: (e: AxiosError<ApiErrorBody>) => {
      const found = e.response?.data?.errors ?? {};
      setErrors(Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v[0]])));
      if (!Object.keys(found).length) toast.error(e.response?.data?.message ?? "That did not save. Try again.");
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (primary && !isHexColour(primary)) found.brand_primary = "Type the colour as #RRGGBB, or pick it.";
    else if (!readable) found.brand_primary = `Too light to read on white (${ratio.toFixed(1)} to 1; it needs ${MIN_CONTRAST}). Pick a darker shade.`;
    if (accent && !isHexColour(accent)) found.brand_accent = "Type the colour as #RRGGBB, or pick it.";
    setErrors(found);
    if (Object.keys(found).length) return;
    confirmSubmit("the shop's look", () => save.mutateAsync());
  };

  const sample = fontPair(font);
  const colourField = (label: string, value: string, set: (v: string) => void, fallback: string, field: string, hint: React.ReactNode) => (
    <Field label={label} error={errors[field]} hint={hint}>
      <span className="flex items-center gap-2">
        <input type="color" value={isHexColour(value) ? value : fallback} onChange={(e) => set(e.target.value.toUpperCase())} disabled={!editable} aria-label={`${label} picker`} className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-(--border-color) bg-transparent p-1" />
        <InputText value={value} onChange={(e) => set(e.target.value.trim())} placeholder={`${fallback} (default)`} disabled={!editable} className="min-w-0 flex-1 font-mono" maxLength={7} />
        {value && editable && <Button type="button" text size="small" icon="pi pi-undo" aria-label={`Back to the default ${label.toLowerCase()}`} onClick={() => set("")} />}
      </span>
    </Field>
  );

  return (
    <Card title="Brand" actions={editable ? <Button type="submit" form="brand-form" label="Save look" icon="pi pi-check" loading={save.isPending} disabled={!dirty} /> : undefined}>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <form id="brand-form" noValidate onSubmit={submit} className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium text-(--text-primary)">Ready palettes</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => {
                const on = shownPrimary === p.primary && shownAccent === p.accent;
                return (
                  <button key={p.name} type="button" disabled={!editable} aria-pressed={on}
                    onClick={() => { setPrimary(p.primary === defaults.primary ? "" : p.primary); setAccent(p.accent === defaults.accent ? "" : p.accent); }}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm ${on ? "border-(--brand) bg-(--brand-light) font-semibold" : "border-(--border-color) hover:border-(--text-muted)"}`}>
                    <span className="flex" aria-hidden>
                      <span className="h-4 w-4 rounded-full ring-2 ring-white" style={{ background: p.primary }} />
                      <span className="-ml-1.5 h-4 w-4 rounded-full ring-2 ring-white" style={{ background: p.accent }} />
                    </span>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {colourField("Main colour", primary, setPrimary, defaults.primary, "brand_primary",
              <span className={readable ? "text-emerald-700" : "text-red-600"}>{readable ? `Reads well on white (${ratio.toFixed(1)} to 1).` : `Too light to read on white (${ratio.toFixed(1)} to 1).`}</span>)}
            {colourField("Accent", accent, setAccent, defaults.accent, "brand_accent", "Badges and offers. Text on it turns black or white to stay readable.")}
          </div>

          <Field label="Fonts" error={errors.font_pair} hint={FONT_HINT[font]}>
            <SelectButton value={font} onChange={(e) => e.value && setFont(e.value)} options={[...FONT_PAIRS]} disabled={!editable} allowEmpty={false} />
          </Field>
          <Field label="Corners" error={errors.corner_style}>
            <SelectButton value={corners} onChange={(e) => e.value && setCorners(e.value)} options={[...CORNER_STYLES]} disabled={!editable} allowEmpty={false} />
          </Field>
          <Field label="Tagline" error={errors.tagline} hint="One line under your name, like Quality plastics for every home.">
            <InputText value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={120} disabled={!editable} className="w-full" />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              {editable ? <PhotoUploaderPicker label="Logo" photo={logo} existingPhoto={null} onChange={setLogo} /> : null}
              <small className={`block text-xs ${errors.logo ? "text-red-500" : "text-(--text-muted)"}`}>{errors.logo ?? "Square, at least 200 by 200 pixels."}</small>
            </div>
            <div>
              {editable ? <PhotoUploaderPicker label="Banner" photo={banner} existingPhoto={null} onChange={setBanner} /> : null}
              <small className={`block text-xs ${errors.banner ? "text-red-500" : "text-(--text-muted)"}`}>{errors.banner ?? "Wide, like 1600 by 600. Shown behind the top of your page."}</small>
            </div>
          </div>
        </form>

        <div aria-label="Sample" className={`shop-scope self-start overflow-hidden rounded-2xl border border-(--border-color) bg-white text-black/90 ${sample.className}`}
          style={{ ...shopThemeStyle({ ...look, primary: shownPrimary, accent: shownAccent, corner_style: corners, font_pair: font }), ...sample.style }}>
          <div className="relative flex h-28 items-end bg-(--shop-primary) p-3 text-white">
            {banner && (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview of a file not yet uploaded
              <img src={banner.previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
            )}
            <span className="shop-heading relative text-lg font-extrabold leading-tight">{tagline || "Your shop's page"}</span>
          </div>
          <div className="space-y-3 p-3">
            <div className="flex gap-3">
              <span className="aspect-square w-20 rounded-(--shop-radius) bg-(--shop-primary-soft)" />
              <span className="min-w-0 flex-1">
                <span className="shop-heading block font-semibold">Round Basin, 20 L</span>
                <span className="block font-bold text-(--shop-primary)">UGX 12,000</span>
                <span className="mt-1 inline-block rounded-(--shop-radius-control) bg-(--shop-accent) px-2 py-0.5 text-xs font-bold text-(--shop-on-accent)">10% off</span>
              </span>
            </div>
            <span className="flex min-h-10 items-center justify-center rounded-(--shop-radius-control) bg-(--shop-primary) text-sm font-bold text-(--shop-on-primary)">Order now</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
