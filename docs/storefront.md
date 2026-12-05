# Storefront (web)

How the web app draws what buyers see, and the vendor's Look page (workspace D19, D38). What the API returns and
its rules: `kheengz-laravel/docs/storefront.md`.

## Pages

| Address | Page | Code |
| --- | --- | --- |
| `/` | the marketplace: search, categories, new in, shops | `app/(market)/page.tsx` |
| `/c/<category>` | a category with its filters, sort and pages | `app/(market)/c/[slug]/page.tsx` |
| `/search?q=` | the marketplace's search | `app/(market)/search/page.tsx` |
| `/s/<shop>` | a shop's homepage: its blocks in the vendor's order | `app/s/[shop]/page.tsx` |
| `/s/<shop>/c/<section>` | one of the shop's sections | `app/s/[shop]/c/[section]/page.tsx` |
| `/s/<shop>/search` | all the shop's products, or a search in it | `app/s/[shop]/search/page.tsx` |
| `/s/<shop>/p/<product>` | a product page | `app/s/[shop]/p/[product]/page.tsx` |
| `/dashboard/shops/<id>/look` | the vendor's brand and homepage blocks | `app/dashboard/shops/[id]/look/` |
| `/dashboard/shops/<id>/preview` | the shop's page as buyers will see it, open or not | `app/dashboard/shops/[id]/preview/` |

Storefront pages use our own Tailwind components in `components/storefront/`, never PrimeReact (workspace
CLAUDE.md). The marketplace's frame is `MarketFrame`, a shop's is `ShopFrame`.

## A shop's own address

`homenest.kheengz.com` shows Home Nest. `proxy.ts` reads the host: on `<shop>.NEXT_PUBLIC_SHOPS_DOMAIN` it rewrites
`/`, `/p/...`, `/c/...` and `/search` to the shop's pages under `/s/<shop>`. The app's own links use the long form
`/s/<shop>/...` (`lib/storefront/links.ts`), which the proxy passes through, so one link works on the marketplace
and on the shop's address alike. What is shared and given to search engines (canonical links, Open Graph, the
share buttons) is the short form on the shop's address, `https://homenest.kheengz.com/p/round-basin`
(`shopUrl`). On a local machine `shopUrl` gives the `/s/` form. Names the platform keeps (`www`, `api`, `app`,
`admin`, `dashboard`) are never shops.

## Data: cached on the Next server

Every read is in `lib/storefront/data.ts`, each a `"use cache"` function keyed by its arguments:

| Reads | Lifetime | Why |
| --- | --- | --- |
| A shop, its products, a product, a category, search | rebuilt each minute, a browser keeps it 30 seconds (`stale: 30`) | stock and prices are never far behind; read behind `<Suspense>` |
| The marketplace's home and categories | the `minutes` profile (a browser keeps it 5 minutes) | part of the prerendered App Shell, which takes only entries kept 5 minutes or more |

A `null` read is the API's 404 and becomes `notFound()`. The marketplace home never fails the build when the API
is away: it shows empty rows and fills in on the next rebuild. Because a page's address (`params`,
`searchParams`) is read inside `<Suspense>`, the frame and the loading shapes (`components/storefront/Skeletons.tsx`)
are shared by every shop and served at once; the shop's own content streams in. A missing shop therefore answers
200 with a `noindex` tag and the not-found page, since the status has gone out by the time the shop is looked up.

The API is not told when a vendor changes their look; the page catches up within a minute. Checkout (step 5)
checks prices and stock on the API again, so a cached page can never sell what is gone.

## A shop's look on the page

`ShopFrame` sets the shop's look as CSS variables (`lib/storefront/theme.ts`), and every storefront component draws
with them:

| Variable | From |
| --- | --- |
| `--shop-primary`, `--shop-on-primary` | the main colour, with white text on it (the API made sure it reads) |
| `--shop-primary-soft`, `--shop-primary-dark` | tints of it, by `color-mix` |
| `--shop-accent`, `--shop-on-accent` | the accent, with black or white text, whichever reads better |
| `--shop-radius`, `--shop-radius-control` | the corner style: Rounded, Soft or Square |
| `--shop-heading`, `--shop-body` | the font pair (`lib/storefront/fonts.ts`) |

The font pairs are self-hosted by `next/font`. Modern is the platform's own pair, already loaded by
`app/layout.tsx`; the others are not preloaded, so a buyer downloads only the faces of the shop they are in. The
marketplace sets the same variables to the platform's look, so a product card reads the same everywhere.

## The product page

`components/storefront/ProductView.tsx`:

- a gallery that follows the chosen variant's photo;
- the variant picker: by option, with values that do not exist in the other choices struck through;
- the quantity, in decimals only for units that allow them, and the price break it reaches;
- the stock state (In stock, Few left with how many, Sold out);
- details, sections and sharing (the phone's share sheet where there is one, WhatsApp, copy link).

Until checkout arrives in step 5, **Order on WhatsApp** opens a chat with the shop's phone, the product, variant,
quantity, price and link already written. The page carries schema.org `Product` data, so search results can show
the price and whether it is in stock.

## The Look page

`components/dashboard/look/`:

- **BrandCard**: ready palettes, both colours with a picker, the contrast told as the vendor picks (the API refuses
  a main colour under 4.5 to 1 on white anyway), fonts, corners, tagline, logo and banner, and a live sample in
  the chosen look. Only what changed is sent.
- **HomeBlocksCard** and **HomeBlockDialog**: the blocks top to bottom with on/off, Up and Down, edit and remove;
  add from a menu that greys out the kinds a page has once (Hero, Visit us, WhatsApp). Each kind's form asks only
  for its own fields, checks its rules before saving, and sends only what changed: turning a block off sends
  `is_active` alone.

The preview (`/dashboard/shops/<id>/preview`) draws `ShopFrame` and `HomeBlocks` from the vendor's preview
endpoint, the same components as the storefront. It is `inert`: looked at, not clicked.

## Tests

The vendor journey (`e2e/buyer/vendor-journey.spec.ts`) dresses the shop (a refused light colour, a palette, a
tagline, a Questions block moved up), then opens it as a buyer: the shop's colour on the page, the question
answered, the product's stock per colour, the WhatsApp order link, no sideways scroll at 393 px, and the
marketplace's search. It saves screenshots of the shop and product pages, desktop and phone, in `test-results/`.
