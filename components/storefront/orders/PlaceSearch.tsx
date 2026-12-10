"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { placeWhere } from "@/lib/format";
import { buyerApi } from "@/lib/storefront/buyer";
import type { PlaceOption } from "@/services/types/orders";

const field = "min-h-12 w-full rounded-(--shop-radius-control) border border-black/15 bg-white px-3 text-base outline-none focus:border-(--shop-primary) focus:ring-2 focus:ring-(--shop-primary)/25";

/**
 * The buyer's place at checkout (D42): typed and searched on the server, twenty at a time, never the whole list
 * (Uganda alone is 84,000 places). Nothing typed offers the places shops deliver to. Each match says where it is
 * ("Ntinda, Nakawa, Kampala"), so two villages with one name are told apart. A combobox in the WAI-ARIA pattern:
 * arrows move, Enter chooses, Escape closes.
 */
export default function PlaceSearch({ value, onChange }: { value: { id: string; label: string } | null; onChange: (place: PlaceOption | null) => void }) {
  const id = useId();
  const listId = `${id}-places`;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  // Ask the server once typing pauses, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 250);
    return () => clearTimeout(timer);
  }, [typed]);

  const places = useInfiniteQuery({
    queryKey: ["buyer-places", search],
    queryFn: ({ pageParam }) => buyerApi.deliveryAreas(search, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const options = places.data?.pages.flatMap((p) => p.data) ?? [];

  const choose = (place: PlaceOption) => {
    onChange(place);
    setOpen(false);
    setTyped("");
    setActive(-1);
  };
  // Keeps the chosen place until another is chosen: leaving the search goes back to it.
  const change = () => {
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  };

  if (value && !open) {
    return (
      <div className="text-sm font-semibold">
        <span id={`${id}-label`}>Your area</span>
        <div className={`${field} mt-1 flex items-center justify-between gap-3 font-normal`} aria-labelledby={`${id}-label`}>
          <span className="min-w-0 truncate"><span className="pi pi-map-marker mr-2 text-(--shop-primary)" aria-hidden />{value.label}</span>
          <button type="button" onClick={change} className="min-h-11 shrink-0 font-semibold text-(--shop-primary) hover:underline">Change</button>
        </div>
      </div>
    );
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open && options[active]) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="block text-sm font-semibold">Your area</label>
      <input
        id={`${id}-input`}
        ref={input}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 && options[active] ? `${listId}-${options[active].id}` : undefined}
        value={typed}
        onChange={(e) => { setTyped(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={(e) => { if (!e.relatedTarget?.closest(`[data-places="${listId}"]`)) setOpen(false); }}
        onKeyDown={onKeyDown}
        placeholder="Type your village, town or area"
        autoComplete="off"
        className={`${field} mt-1 font-normal`}
      />
      {open && (
        <div data-places={listId} className="absolute inset-x-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-(--shop-radius-control) border border-black/15 bg-white shadow-lg">
          {!search && <p className="px-3 pt-2 text-xs text-black/55">Places shops deliver to. Type to find yours.</p>}
          <ul id={listId} role="listbox" aria-label="Places">
            {options.map((p, i) => (
              <li key={p.id} id={`${listId}-${p.id}`} role="option" aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}
                className={`cursor-pointer px-3 py-2 ${i === active ? "bg-(--shop-primary-soft)" : "hover:bg-black/5"}`}>
                <span className="block font-semibold">{p.name}</span>
                <span className="block text-sm text-black/60">{placeWhere(p)}</span>
              </li>
            ))}
          </ul>
          {/* Said aloud as it changes: the list's options alone are silent while it loads or finds nothing. */}
          <div role="status" aria-live="polite">
            {places.isFetching && <p className="px-3 py-2 text-sm text-black/55">Looking...</p>}
            {!places.isFetching && options.length === 0 && (
              <p className="px-3 py-2 text-sm text-black/60">{search ? `No place called "${search}". Try a nearby town or your district.` : "No places yet."}</p>
            )}
          </div>
          {places.hasNextPage && !places.isFetching && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void places.fetchNextPage()} className="min-h-11 w-full border-t border-black/10 text-sm font-semibold text-(--shop-primary)">Show more</button>
          )}
        </div>
      )}
    </div>
  );
}
