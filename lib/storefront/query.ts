/**
 * Reading a storefront page's address: sort, page, search words and a category's filters
 * (`filter[<attribute id>]=<option id>,<option id>`, docs/storefront.md "Filters").
 */

export type SearchParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export function listQuery(params: SearchParams) {
  const page = Number.parseInt(one(params.page), 10);
  return {
    sort: one(params.sort) || undefined,
    page: Number.isFinite(page) && page > 1 ? page : undefined,
    q: one(params.q).trim() || undefined,
  };
}

/** `{attributeId: "opt1,opt2"}` from the address. */
export function readFilters(params: SearchParams): Record<string, string> {
  const filters: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const match = /^filter\[([^\]]+)\]$/.exec(key);
    if (match && one(value)) filters[match[1]] = one(value);
  }
  return filters;
}

/** The address with one filter choice turned on or off; page and nothing else reset. */
export function toggleFilterHref(pathname: string, params: SearchParams, attributeId: string, optionId: string): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "page" || value === undefined) continue;
    next.set(key, one(value));
  }
  const key = `filter[${attributeId}]`;
  const chosen = new Set((next.get(key) ?? "").split(",").filter(Boolean));
  if (chosen.has(optionId)) chosen.delete(optionId);
  else chosen.add(optionId);
  if (chosen.size) next.set(key, [...chosen].join(","));
  else next.delete(key);
  const qs = next.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
