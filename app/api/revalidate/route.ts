import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/**
 * The API tells the storefront what changed (docs/storefront.md, "Fresh after a change"): kheengz-laravel's
 * RefreshStorefront job posts `{ tags }` with `Authorization: Bearer <REVALIDATE_SECRET>` once a change buyers see
 * is committed. Each tag is marked stale with the `max` profile, Next's recommended one: the next visitor still
 * gets the old page once while the new one is built, so no visit ever waits on a rebuild.
 *
 * Only the storefront's own tags are taken (lib/storefront/data.ts), so a leaked secret can at worst make pages
 * rebuild early, never reach other cached data.
 */

const TAG = /^(?:storefront|market|shop:[a-z0-9-]{1,80})$/;
const MAX_TAGS = 50;

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/** Compared in constant time, on digests so the lengths match whatever was sent. */
function authorised(request: Request): boolean {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  if (secret.length < 32) return false;
  const sent = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(digest(sent), digest(secret));
}

export async function POST(request: Request) {
  if (!authorised(request)) {
    return Response.json({ message: "Not allowed." }, { status: 401 });
  }

  let tags: unknown;
  try {
    tags = ((await request.json()) as { tags?: unknown }).tags;
  } catch {
    return Response.json({ message: "Send JSON: { tags: [...] }." }, { status: 422 });
  }
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS || !tags.every((t) => typeof t === "string" && TAG.test(t))) {
    return Response.json({ message: `Send 1 to ${MAX_TAGS} storefront tags.` }, { status: 422 });
  }

  const unique = [...new Set(tags as string[])];
  for (const tag of unique) revalidateTag(tag, "max");

  return Response.json({ revalidated: unique });
}
