"use client";

import React from "react";
import { Button } from "primereact/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrimeReactToast } from "@/contexts/PrimeReactToastContext";

type Direction = "up" | "down";

/**
 * Up and Down on a list whose order a person chooses (from Letshego; coding-notes laravel/sort-order-move-up-down.md).
 * The API swaps the row with its neighbour across the whole list (`POST {list}/{id}/move`), so it works on a list
 * shown five at a time; pickers follow the same order.
 */
export function OrderButtons({ id, label, isFirst, isLast, onMove, queryKey }: {
  id: string;
  label: string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (id: string, direction: Direction) => Promise<unknown>;
  /** The query root every screen showing this list reads (refreshed after a move). */
  queryKey: string[];
}) {
  const queryClient = useQueryClient();
  const toast = usePrimeReactToast();
  const move = useMutation({
    mutationFn: (direction: Direction) => onMove(id, direction),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: () => toast.error("The order could not be saved. Try again."),
  });
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
      <Button type="button" icon="pi pi-chevron-up" text rounded size="small" aria-label={`Move ${label} up`} disabled={isFirst || move.isPending} onClick={() => move.mutate("up")} />
      <Button type="button" icon="pi pi-chevron-down" text rounded size="small" aria-label={`Move ${label} down`} disabled={isLast || move.isPending} onClick={() => move.mutate("down")} />
    </span>
  );
}

/**
 * The Order column, for a list whose default sort is its chosen order, placed last beside the actions. Shown only
 * while the list is in that order (`inOrder`: no other column sorted, no search), so the arrows always move what the
 * reader sees. First and last come from each row's place in the whole list (the page's offset and its place on it).
 */
export function orderColumn<T extends { id: string; name: string }>({ rows, first, total, inOrder, onMove, queryKey }: {
  rows: T[];
  first: number;
  total: number;
  inOrder: boolean;
  onMove: (id: string, direction: Direction) => Promise<unknown>;
  queryKey: string[];
}) {
  return {
    field: "sort_order",
    header: "Order",
    visible: inOrder,
    body: (row: T) => {
      const index = first + rows.findIndex((r) => r.id === row.id);
      return <OrderButtons id={row.id} label={row.name} isFirst={index === 0} isLast={index >= total - 1} onMove={onMove} queryKey={queryKey} />;
    },
  };
}
