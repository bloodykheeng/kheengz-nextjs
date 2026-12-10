"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import InfiniteSelect, { type Option } from "@/components/dashboard/forms/InfiniteSelect";
import { getCategory, pickCategories } from "@/services/catalogue/catalogue-service";
import type { Category } from "@/services/types/catalogue";

/**
 * Choose a category by its path ("Household › Kitchen › Basins"), searched on the server a page at a time (D42:
 * the tree is never loaded whole). With nothing typed it offers the top categories; typing looks through every
 * level. `active` offers only categories that are on; `canHold` ("new", or the id of a category being moved) only
 * those it may go inside, as the API decides (its own branch and anything too deep are left out).
 *
 * The form keeps the id; `label` is the chosen category's path when the caller has it, otherwise it is read once.
 */
export default function CategoryPicker({
  value,
  label,
  onChange,
  active,
  canHold,
  placeholder = "Choose a category",
  invalid,
  showClear = false,
}: {
  value: string | null;
  label?: string | null;
  onChange: (id: string | null, category: Category | null) => void;
  active?: boolean;
  canHold?: string;
  placeholder?: string;
  invalid?: boolean;
  showClear?: boolean;
}) {
  // Only when the caller does not know the path of what is chosen (an edit opened from an id).
  const known = useQuery({ queryKey: ["category", value], queryFn: () => getCategory(value!), enabled: !!value && !label });
  const selected: Option | null = value ? { value, label: label ?? known.data?.path ?? "" } : null;

  return (
    <InfiniteSelect
      queryKey={["categories", "pick", active ? "active" : "all", canHold ?? ""]}
      queryFn={({ page, search }) => pickCategories({ page, search, active, canHold })}
      mapOption={(c: Category) => ({ value: c.id, label: c.path, note: c.is_active ? undefined : "Off", data: c })}
      value={selected}
      onChange={(option) => onChange(option?.value ?? null, (option?.data as Category | undefined) ?? null)}
      placeholder={placeholder}
      searchPlaceholder="Type to search, like basins"
      loading={!!value && !label && known.isPending}
      invalid={invalid}
      clearable={showClear}
    />
  );
}
