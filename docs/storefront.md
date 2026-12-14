# Storefront (web)

How the web app draws what buyers see, and the vendor's Look page (workspace D19, D38). What the API returns and
its rules: `kheengz-laravel/docs/storefront.md`.

## Pages

| Address | Page | Code |
| --- | --- | --- |
| `/` | the marketplace: search, categories, new in, shops | `app/(market)/page.tsx` |
| `/c/<category>` | a category with its filters, sort and pages | `app/(market)/c/[slug]/page.tsx` |
| `/search?q=` | the marketplace's search | `app/(market)/search/page.tsx` |
| `/shop/<shop>` | a shop's homepage: its blocks in the vendor's order | `app/shop/[shop]/page.tsx` |
| `/shop/<shop>/c/<section>` | one of the shop's sections | `app/shop/[shop]/c/[section]/page.tsx` |
| `/shop/<shop>/search` | all the shop's products, or a search in it | `app/shop/[shop]/search/page.tsx` |
| `/shop/<shop>/p/<product>` | a product page | `app/shop/[shop]/p/[product]/page.tsx` |
| `/cart`, `/checkout`, `/orders`, `/track` | buying and following an order on the marketplace: [orders.md](orders.md) | `app/(market)/` |
| `/shop/<shop>/cart`, `/checkout`, `/orders`, `/orders/<number>`, `/track` | the same, inside a shop (below) | `app/shop/[shop]/` |
| `/dashboard/shops/<id>/look` | the vendor's brand and homepage blocks | `app/dashboard/shops/[id]/look/` |
| `/dashboard/shops/<id>/preview` | the shop's page as buyers will see it, open or not | `app/dashboard/shops/[id]/preview/` |

Storefront pages use our own Tailwind components in `components/storefront/`, never PrimeReact (workspace
CLAUDE.md). The marketplace's frame is `MarketFrame`, a shop's is `ShopFrame`.

## A shop's own address

`homenest.kheengz.com` shows Home Nest. `proxy.ts` reads the host: on `<shop>.NEXT_PUBLIC_SHOPS_DOMAIN` it rewrites
`/`, `/p/...`, `/c/...`, `/search` and buying (`/cart`, `/checkout`, `/orders`, `/track`) to the shop's pages under
`/shop/<shop>`. The app's own links use the long form
`/shop/<shop>/...` (`lib/storefront/links.ts`), which the proxy passes through, so one link works on the marketplace
and on the shop's address alike. What is shared and given to search engines (canonical links, Open Graph, the
share buttons) is the short form on the shop's address, `https://homenest.kheengz.com/p/round-basin`
(`shopUrl`). On a local machine `shopUrl` gives the `/shop/` form. Names the platform keeps (`www`, `api`, `app`,
`admin`, `dashboard`) are never shops.

## Staying in a shop

A buyer in a shop stays in it until they choose to leave (D43). `ShopFrame` gives its pages a scope
(`lib/storefront/scope.tsx`: `ShopScopeProvider`, `useStoreScope`, `useStoreHref`, `inScope`), and every buying link
goes through `useStoreHref`, so the same components serve the marketplace and a shop:

- The cart button, "View cart", Buy now, checkout, the order after placing, My orders, an order and Track open at
  `/shop/<shop>/...` (or the short form on the shop's address), in the shop's frame and colours.
- The shop's cart is its own lines (cart lines carry `shop_slug`); lines from other shops wait in the whole cart, and
  the shop's cart says so with a link to it. Checkout in a shop takes only its lines.
- "Start shopping" and "Keep shopping" go back to the shop. A product's category is said, not linked: its page is
  the whole marketplace.
- The one way out is the footer's "Visit every shop on Kheengz", said as such.

The shop's buying pages re-use the marketplace's components and metadata. Their body waits for the shop inside
`<Suspense>` (`app/shop/[shop]/InShop.tsx`), like the shop's homepage, and each is built per shop ahead
(`generateStaticParams`, `ensureStatic = "navigation"`): otherwise Next reports the layout's shop title as "URL data
in generateMetadata()" blocking a route that is otherwise static.

Errors on buyer pages are the page's own, inline and in the shop's style, with Try again: `handleApiError` never
toasts a `BuyerApiError` (the dashboard's toast once said "contact the administrator" over My orders).

## Light and dark

One choice for the whole site (D43, `lib/themeStore.ts`): the dashboards' toggle and the storefront's
(`StoreThemeToggle`, in both headers) set the same cookie, and `lib/themeBoot.ts` puts `dark` on `<html>` before the
first paint on every page. The storefront draws with Tailwind's white (surfaces) and black at an opacity (text,
borders); under `.dark .shop-scope` the stylesheet swaps `--color-white` and `--color-black`, so every page turns
dark without a component knowing. A shop's colour has a dark twin, lifted towards white until it reads on the dark
page (`primaryForDark`, 4.5:1), which links, prices and buttons wear in dark mode. What must keep real white and
black in both modes carries `ink-fixed`: text on photos, the hero band and the footer (the shop's own colour or its
deep shade, `--shop-deep`), the Sold out badge, white-on-brand buttons. A new white-on-something element needs it.

## Data: cached on the Next server

Every read is in `lib/storefront/data.ts`, each a `"use cache"` function keyed by its arguments and tagged:

| Reads | Tags | Timed refresh (the fallback) |
| --- | --- | --- |
| A shop, its products, a product | `storefront`, `shop:<slug>` | rebuilt after 15 minutes at the latest; a browser keeps it 30 seconds |
| A category, search | `storefront`, `market` | the same |
| The marketplace's home and categories | `storefront`, `market` | the same, but a browser keeps it 5 minutes (the App Shell takes only entries kept 5 minutes or more) |

A `null` read is the API's 404 and becomes `notFound()`. The marketplace home never fails the build when the API
is away: it shows empty rows and fills in on the next refresh.

### Fresh after a change

The industry's pattern (Next's own guides, Vercel Commerce, the Platforms starter): cache long, and have the
source of the data say what changed. When a vendor saves something buyers see, the API queues its
`RefreshStorefront` job once the change is committed (kheengz-laravel `docs/storefront.md`), and the job posts the
tags to `app/api/revalidate/route.ts`:

```http
POST /api/revalidate
Authorization: Bearer <REVALIDATE_SECRET>

{ "tags": ["market", "shop:homenest"] }
```

The route checks the secret in constant time, takes only the three tag shapes above, and calls
`revalidateTag(tag, "max")`, the profile Next recommends: the next visitor gets the old page once while the new
one is built, so no visit ever waits on a rebuild. A product renamed on the dashboard shows on the second visit,
about a second later. The timed refresh stays as the fallback for a call that never arrived (the web app down when
the job ran). Checkout (step 5) checks prices and stock on the API again, so even an old page can never sell what
is gone.

`REVALIDATE_SECRET` (server only, 32 characters or more) is the API's `STOREFRONT_REVALIDATE_SECRET`. One Next
server keeps its cache in memory and on disk; if the web app ever runs on several servers, a shared
`cacheHandlers` store is needed so a refresh reaches them all (Next's "How revalidation works" guide).

### Real 404s

A status code goes out with the first byte, so a page that streams has already said 200 when it finds the shop
missing; Next then adds `noindex` instead (Next's streaming guide, "Status codes"). The shop's homepage and the
product page therefore export `ensureStatic = "navigation"`: they are static pages built at the first visit to
their address and kept until refreshed, and that first visit waits for the build instead of streaming. A shop or
product that is not there answers a real **404**. `generateStaticParams` builds the marketplace's shops and newest
products ahead; on a new installation with none it returns a placeholder address that renders as not found
without asking the API (Next's "empty generateStaticParams" guide).

The lists that read sort and page from the address (`/c/<category>`, `/search`, a shop's sections and search) stream,
so an unknown category or section shows the not-found page with `noindex`, which search engines also drop. The
frame and the loading shapes (`components/storefront/Skeletons.tsx`) are shared by every shop and served at once.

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

**Buy now** goes straight to checkout with this line; **Add to cart** keeps it in the browser's cart and says so
([orders.md](orders.md)). **Ask on WhatsApp** stays as a smaller link, for questions: a chat with the shop's phone,
the product, variant, quantity, price and link already written. The page carries schema.org `Product` data, so
search results can show the price and whether it is in stock.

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
answered, the product's stock per colour, Buy now only while it is in stock, no sideways scroll at 393 px, and the
marketplace's search. It saves screenshots of the shop and product pages, desktop and phone, in `test-results/`.

`e2e/buyer/home.spec.ts` checks that a missing shop and a missing product answer 404. That is production behaviour
(`next dev` streams every page), so it runs only against a production build: `E2E_PRODUCTION=1`
(`docs/e2e-testing.md`).

For a full shop to look at locally, `php artisan db:seed --class=DemoShopSeeder` in the API opens Home Nest Demo
at `/shop/demo` with eight products, photos and stock.
