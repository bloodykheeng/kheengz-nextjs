"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import type { DataTablePageEvent } from "primereact/datatable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import PrimeReactDataTable, { createAction, editAction, type RowAction } from "@/components/dashboard/tables/PrimeReactDataTable";
import { orderColumn } from "@/components/dashboard/tables/OrderColumn";
import { PageHeader, StatusTag } from "@/components/dashboard/ui";
import { confirmAction } from "@/components/dashboard/ConfirmAction";
import CategoryDialog from "@/components/dashboard/catalogue/CategoryDialog";
import CategoryAttributesDialog from "@/components/dashboard/catalogue/CategoryAttributesDialog";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";
import { useListParams, DEFAULT_PAGE } from "@/hooks/useListParams";
import { useResetWhen } from "@/hooks/useResetOnOpen";
import { APP_NAME } from "@/lib/brand";
import { plural } from "@/lib/plural";
import { deleteCategory, getCategories, getCategory, moveCategory, updateCategory } from "@/services/catalogue/catalogue-service";
import { LIMITS, type Category } from "@/services/types/catalogue";

/**
 * The marketplace's category tree (D32), kept by the Admin, opened one level at a time (D42): the page
 * shows the categories inside `?in=` (the top ones without it), paged, with the way back up as a trail.
 * A search looks through every level and shows each match with its path. Nothing sends the whole tree:
 * it grows with the marketplace. A category in use is turned off, never deleted, so no product loses its place.
 */
export default function CategoriesTree() {
  const toast = usePrimeReactToast();
  const queryClient = useQueryClient();
  const { page, pageSize, search, first, getParam, pushParams, setFilters } = useListParams();
  const inId = getParam("in");
  const [searchInput, setSearchInput] = useState(search);
  useResetWhen(search, () => setSearchInput(search));
  const [editing, setEditing] = useState<{ category: Category | null; parent: Category | null } | null>(null);
  const [attributesOf, setAttributesOf] = useState<Category | null>(null);

  // The level being looked inside: its name and the trail above it.
  const current = useQuery({ queryKey: ["categories", "one", inId], queryFn: () => getCategory(inId), enabled: !!inId });
  const query = useQuery({
    queryKey: ["categories", "page", inId, search, page, pageSize],
    queryFn: () => getCategories({ parentId: search ? undefined : (inId || null), search, page, perPage: pageSize }),
    placeholderData: (previous) => previous,
  });
  const rows = query.data?.data ?? [];
  const total = query.data?.meta.total ?? 0;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["categories"] });
  const toggle = useMutation({
    mutationFn: (c: Category) => updateCategory(c.id, { is_active: !c.is_active }),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.data.is_active ? `${response.data.name} is on.` : `${response.data.name} is off. Vendors can no longer choose it.`);
    },
  });
  const remove = useMutation({
    mutationFn: (c: Category) => deleteCategory(c.id),
    onSuccess: async (response) => {
      await refresh();
      toast.success(response.message);
    },
  });

  const open = (c: Category) => pushParams({ in: c.id, search: "", page: DEFAULT_PAGE });
  const canHold = (c: Category) => c.depth < LIMITS.categoryDepth;
  const here = inId ? current.data ?? null : null;

  const askDelete = (c: Category) => {
    const used = (c.products_count ?? 0) > 0 || (c.children_count ?? 0) > 0;
    confirmAction(used
      ? { header: `${c.name} cannot be deleted`, message: (c.children_count ?? 0) > 0 ? "Move or delete the categories inside it first." : `${plural(c.products_count ?? 0, "product")} ${c.products_count === 1 ? "is" : "are"} in it. Turn it off instead: vendors stop choosing it, and the products keep their place until moved.`, blocked: true, accept: async () => undefined }
      : { header: `Delete ${c.name}?`, message: "It is empty and nothing points at it. This cannot be undone.", danger: true, acceptLabel: "Delete", accept: () => remove.mutateAsync(c) });
  };
  const askToggle = (c: Category) => confirmAction({
    header: c.is_active ? `Turn ${c.name} off?` : `Turn ${c.name} on?`,
    message: c.is_active ? "Vendors can no longer choose it, and it leaves the marketplace menu with everything inside it. Products in it keep their place until moved." : "Vendors can choose it again.",
    acceptLabel: c.is_active ? "Turn off" : "Turn on",
    accept: () => toggle.mutateAsync(c),
  });

  const columns = [
    {
      field: "name",
      header: "Category",
      body: (c: Category) => (
        <span className="flex min-w-0 items-center gap-2">
          {c.icon && <span className={`pi ${c.icon} text-sm text-(--text-muted)`} aria-hidden />}
          <span className="min-w-0">
            {canHold(c) ? (
              <button type="button" onClick={() => open(c)} className="block truncate text-left text-sm font-semibold text-(--brand-ink) hover:underline">{c.name}</button>
            ) : (
              <span className="block truncate text-sm font-semibold text-(--text-primary)">{c.name}</span>
            )}
            {search && c.ancestors && c.ancestors.length > 0 && (
              <span className="block truncate text-xs text-(--text-muted)">in {c.ancestors.map((a) => a.name).join(" › ")}</span>
            )}
          </span>
        </span>
      ),
    },
    {
      field: "children_count",
      header: "Inside",
      body: (c: Category) => canHold(c)
        ? <button type="button" onClick={() => open(c)} className="text-sm text-(--brand-ink) hover:underline" aria-label={`Open ${c.name}`}>{plural(c.children_count ?? 0, "category", "categories")}</button>
        : <span className="text-sm text-(--text-muted)">Last level</span>,
    },
    { field: "products_count", header: "Products", body: (c: Category) => <span className="text-sm">{(c.products_count ?? 0).toLocaleString()}</span> },
    { field: "is_active", header: "Status", body: (c: Category) => <StatusTag status={c.is_active ? "Active" : "Inactive"} raw /> },
    // Up / Down move a category among those beside it; only while one level is shown in its own order.
    orderColumn<Category>({ rows, first, total, inOrder: !search, onMove: moveCategory, queryKey: ["categories"] }),
  ];

  const rowActions: RowAction<Category>[] = [
    { key: "open", icon: <span className="pi pi-folder-open" aria-hidden />, tooltip: "Open", onClick: open, hidden: (c) => !canHold(c) },
    { key: "inside", icon: <span className="pi pi-plus" aria-hidden />, tooltip: "Add inside", onClick: (c) => setEditing({ category: null, parent: c }), hidden: (c) => !canHold(c) },
    { key: "attributes", icon: <span className="pi pi-sliders-h" aria-hidden />, tooltip: "Attributes", onClick: setAttributesOf },
    editAction<Category>((c) => setEditing({ category: c, parent: null })),
    { key: "off", icon: <span className="pi pi-eye-slash" aria-hidden />, tooltip: "Turn off", severity: "warning", onClick: askToggle, hidden: (c) => !c.is_active },
    { key: "on", icon: <span className="pi pi-eye" aria-hidden />, tooltip: "Turn on", severity: "success", onClick: askToggle, hidden: (c) => c.is_active },
    { key: "delete", icon: <span className="pi pi-trash" aria-hidden />, tooltip: "Delete", severity: "danger", onClick: askDelete },
  ];

  // The trail: All categories › each level above › this one.
  const trail = here ? [...(here.ancestors ?? []), { id: here.id, name: here.name }] : [];
  const parentOfHere = trail.length > 1 ? trail[trail.length - 2] : null;
  const levelHref = (id: string | null) => (id ? `/dashboard/catalogue/categories?in=${id}` : "/dashboard/catalogue/categories");

  return (
    <div className="space-y-5">
      <PageHeader
        title={search ? "Categories" : here?.name ?? "Categories"}
        subtitle={search
          ? `Everything named like "${search}", at any level.`
          : here ? "The categories inside it. Open one to go a level down." : "The marketplace's own tree. Buyers browse and filter by it across every shop; shops group their products their own way with sections."}
        back={inId && !search ? { href: levelHref(parentOfHere?.id ?? null), label: parentOfHere?.name ?? "All categories" } : undefined}
      />
      {inId && !search && (
        <nav aria-label="Where you are" className="flex flex-wrap items-center gap-1 text-sm">
          <Link href={levelHref(null)} className="text-(--brand-ink) hover:underline">All categories</Link>
          {trail.map((t, i) => (
            <React.Fragment key={t.id}>
              <span className="pi pi-angle-right text-xs text-(--text-muted)" aria-hidden />
              {i === trail.length - 1
                ? <span aria-current="page" className="font-semibold text-(--text-primary)">{t.name}</span>
                : <Link href={levelHref(t.id)} className="text-(--brand-ink) hover:underline">{t.name}</Link>}
            </React.Fragment>
          ))}
        </nav>
      )}
      <PrimeReactDataTable<Category>
        data={rows}
        columns={columns}
        loading={query.isPending || query.isPlaceholderData}
        emptyMessage={search ? "No category matches. Try another word." : here ? `Nothing inside ${here.name} yet.` : "No categories yet. Add the first top category, like Household & kitchen."}
        fileName={`${APP_NAME} categories`}
        headerContent={
          <form onSubmit={(e) => { e.preventDefault(); setFilters({ search: searchInput.trim() }); }} className="flex" role="search">
            <InputText value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search every level, like basins" aria-label="Search categories" className="w-64 rounded-r-none! text-sm" />
            <Button type="submit" icon="pi pi-search" severity="secondary" outlined className="rounded-l-none!" aria-label="Search" />
          </form>
        }
        pagination={{ total, rows: pageSize, first, onPageChange: (e: DataTablePageEvent) => pushParams({ page: (e.page ?? 0) + 1, pageSize: e.rows }) }}
        rowActions={rowActions}
        toolbarActions={search || (here && !canHold(here)) ? [] : [createAction<Category>(() => setEditing({ category: null, parent: here }), here ? `Add inside ${here.name}` : "Add category")]}
      />
      <CategoryDialog visible={!!editing} onHide={() => setEditing(null)} category={editing?.category ?? null} parent={editing?.parent ?? null} />
      <CategoryAttributesDialog category={attributesOf} onHide={() => setAttributesOf(null)} />
    </div>
  );
}
