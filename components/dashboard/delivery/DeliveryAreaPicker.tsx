"use client";

import React from "react";
import InfiniteSelect, { type Option } from "@/components/dashboard/forms/InfiniteSelect";
import { pickDeliveryAreas } from "@/services/orders/orders-service";
import type { DeliveryArea } from "@/services/types/orders";

/**
 * Choose a place by name, searched on the server a page at a time (D42: Uganda alone is 84,000 places, never sent
 * whole). Nothing typed offers the countries; typing looks through every level, each match with where it is
 * ("Ntinda, Nakawa division, Kampala"). `active` offers only places a buyer can choose (on, nothing above them off).
 */
export default function DeliveryAreaPicker({
  value,
  onChange,
  active = true,
  placeholder = "Choose a place",
  invalid,
  showClear = false,
}: {
  /** The chosen place, with its label, as the form keeps it. */
  value: Pick<DeliveryArea, "id" | "label" | "name"> | null;
  onChange: (place: DeliveryArea | null) => void;
  active?: boolean;
  placeholder?: string;
  invalid?: boolean;
  showClear?: boolean;
}) {
  const selected: Option | null = value ? { value: value.id, label: value.label ?? value.name } : null;

  return (
    <InfiniteSelect
      queryKey={["delivery-areas", "pick", active ? "active" : "all"]}
      queryFn={({ page, search }) => pickDeliveryAreas({ page, search, active })}
      mapOption={(p: DeliveryArea) => ({ value: p.id, label: p.label ?? p.name, note: p.is_active ? p.level : `${p.level}, off`, data: p })}
      value={selected}
      onChange={(option) => onChange((option?.data as DeliveryArea | undefined) ?? null)}
      placeholder={placeholder}
      searchPlaceholder="Type a place, like Ntinda or Kampala"
      invalid={invalid}
      clearable={showClear}
    />
  );
}
