# Orders (web)

How the web app lets a buyer order without an account, and how shops and Kheengz move the orders on (workspace
D33, D40). The API's side, its rules and its messages: `kheengz-laravel/docs/orders.md`.

## Buyer pages

| Address | Page | Code |
| --- | --- | --- |
| `/cart` | the cart, by shop, priced live | `app/(market)/cart/` |
| `/checkout` | one page: phone, where to, each shop's delivery or collection, details, place | `app/(market)/checkout/` |
| `/checkout?buy=<variant>:<qty>` | Buy now: checkout for one line, the cart left as it was | the same |
| `/orders` | My orders, for the phone this browser confirmed | `app/(market)/orders/` |
| `/orders/<number>` | one order; `?placed=1` adds the thank-you and what happens next | `app/(market)/orders/[number]/` |
| `/track?order=` | anyone with the number and the phone used: the order without the street | `app/(market)/track/` |

All are storefront pages: our Tailwind components, the shop's `--shop-*` variables, no PrimeReact, checked at
393 px. They read search params and the browser's storage, so each client page sits in `Suspense` under Cache
Components (`docs/sessions-and-cache-components.md`).

## What the browser keeps

| Key | Where | What | Code |
| --- | --- | --- | --- |
| `kheengz-cart` | localStorage | the lines: variant, quantity, and what to draw before the API answers. At most 50 (the API's limit) | `lib/storefront/cart.ts` |
| `kheengz-buyer` | localStorage | the buyer token, 90 days, sent as `X-Buyer-Token`. A 401 forgets it | `lib/storefront/buyer.ts` |
| `kheengz-source` | sessionStorage | where the visit came from (`?source=whatsapp` and the like on shared links), sent with the order | `components/storefront/VisitSource.tsx` |

Both localStorage stores are read through `useSyncExternalStore`, so every tab and the header's cart badge
(`CartButton`) agree without effects, and the server render shows an empty cart rather than guessing.

Prices are never kept: the cart and checkout ask the API's quote for every change, so a price break, a sold-out
line or a shop that stopped delivering shows at once.

## Checkout

`app/(market)/checkout/Checkout.tsx`, top to bottom:

1. **Your phone.** `PhoneConfirm` sends the code and checks it; the token is stored and the buyer's name and saved
   addresses fill the form. A browser that already has a token skips this.
2. **Where to.** A saved address, or an area (regions as groups) and a street.
3. **Each shop.** Delivery with its fee and usual time, or collection, and how to pay; the reason when one is not
   possible (the shop does not deliver there, pay on delivery is over its limit).
4. **Your details.** Name, an optional email for a receipt, a note.
5. **Place order, UGX ...** One `checkout_id` (a ULID from `lib/ulid.ts`) per visit to the page, so a double tap
   or a retry places it once. Then the cart lines that were bought go, and the buyer lands on the order page.

## The order page

`components/storefront/orders/OrderView.tsx` draws one order for its buyer and for tracking alike: each shop's part
with a line on where it is, the rider and their number while it is out, where to collect it, its items and steps.
What the total means follows the status (pay on delivery, paid, nothing to pay), and the summary counts only the
parts still going ahead. A part the shop has not confirmed can be cancelled with an optional reason ("Cancel this
order" with one shop). The page refetches every 30 seconds while something is in progress.

## Dashboard

| Address | Who | What | Code |
| --- | --- | --- | --- |
| `/dashboard/orders` | a vendor's people; Staff and Admin (`view orders`) | Waiting (to confirm, oldest first), Open, All; search; export | `app/dashboard/orders/` |
| `/dashboard/orders/<id>` | the same | the part, its buyer and address, the history; the shop's next steps as buttons | `app/dashboard/orders/[id]/` |
| `/dashboard/riders` | a vendor's people | the vendor's boda riders: add, edit, delete one who carried nothing | `app/dashboard/riders/` |
| `/dashboard/shops/<id>/delivery` | a vendor's people | collection on or off, and per region the areas served with fee, usual time and pay on delivery | `app/dashboard/shops/[id]/delivery/` |
| `/dashboard/delivery-areas` | Admin (`manage delivery areas`) | Kheengz's one list of regions and areas, in order | `app/dashboard/delivery-areas/` |

- **Moving an order** asks first, naming what the buyer is told. Out for delivery asks for the rider: a saved one,
  or a name and phone that become a saved rider. Cancel and Came back ask why.
- **Kheengz** (Staff and Admin) sees every shop's orders and the shop's phone; only Admin (`manage orders`) has a
  button, Cancel, for a shop that cannot be reached.
- **The delivery editor**: each region's bar starts from the terms most of its areas share; "Deliver to all here"
  and "Use for ticked" copy the bar's terms onto areas; everything is saved at once.
- Admin holds every Vendor permission, so the vendor's own entries ("My shops", "Orders", "Riders") are hidden
  from anyone who also has the marketplace's (`hideWithPermission` in `lib/menuItems.ts`).

Statuses are coloured by `StatusTag` (`components/dashboard/ui.tsx`): Placed amber, the steps on the way blue,
Delivered and Collected green, Returned red, Cancelled grey.

## Tests

The vendor journey (`e2e/buyer/vendor-journey.spec.ts`) carries on from the seller's new shop: the seller
delivers across Kampala; a buyer on a 393 px phone adds two to the cart, confirms the phone with the code from the
API's log (`smsCodeFor`), picks Ntinda and places the order; the shop confirms, sends it out with a rider added on
the spot and marks it delivered; a stranger tracks it with the number and phone and does not see the street.
`php artisan e2e:cleanup` removes the shop's orders, riders and delivery terms with it.
