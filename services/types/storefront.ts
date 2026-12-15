import type { ShopType } from "./kheengz";

/**
 * What the public storefront API returns (kheengz-laravel app/Services/Storefront.php, docs/storefront.md) and the
 * enums of a shop's look and homepage, mirrored from app/Enums.
 */

export const FONT_PAIRS = ["Modern", "Classic", "Friendly", "Bold"] as const;
export type FontPair = (typeof FONT_PAIRS)[number];

export const CORNER_STYLES = ["Rounded", "Soft", "Square"] as const;
export type CornerStyle = (typeof CORNER_STYLES)[number];

export const HOME_SECTION_KINDS = ["Hero", "Shop sections", "Products", "Promo banner", "Our story", "Visit us", "WhatsApp", "Questions"] as const;
export type HomeSectionKind = (typeof HOME_SECTION_KINDS)[number];

/** Only one of these on a page (HomeSectionKind::onlyOne). */
export const ONLY_ONE: ReadonlySet<HomeSectionKind> = new Set(["Hero", "Visit us", "WhatsApp"]);

export const HOME_PRODUCT_SOURCES = ["Newest", "Section", "Chosen"] as const;
export type HomeProductSource = (typeof HOME_PRODUCT_SOURCES)[number];

/** The API's limits (ShopHomeSection::MAX_*). */
export const HOME_LIMITS = { blocks: 12, products: 12, questions: 12 } as const;

/** WCAG's minimum for text (App\Support\Contrast::MIN_TEXT). */
export const MIN_CONTRAST = 4.5;

export const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name", label: "Name" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

/** Shop::look(): what the vendor chose, the shop type's defaults for the rest. */
export interface ShopLook {
  primary: string;
  accent: string;
  font_pair: FontPair;
  corner_style: CornerStyle;
  logo_url: string | null;
  banner_url: string | null;
  tagline: string | null;
  custom: boolean;
}

export interface StoredImage {
  url: string;
  thumb_url: string;
  width: number;
  height: number;
}

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  cover: StoredImage | null;
  price: number;
  was_price: number | null;
  in_stock: boolean;
  shop: { name: string; slug: string };
}

export interface PageMeta {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
}

export interface CardPage {
  data: ProductCard[];
  meta: PageMeta;
}

export interface ShopCard {
  name: string;
  slug: string;
  shop_type: ShopType;
  address: string;
  phone: string;
  look: ShopLook;
}

export interface SectionLink {
  name: string;
  slug: string;
}

/** A section's own page (D53): the sections above it for the trail, and the ones inside it as chips. */
export interface StoreSectionPage extends SectionLink {
  photo_url: string | null;
  trail: SectionLink[];
  children: SectionLink[];
}

interface BlockBase {
  id: string;
  title: string | null;
  body: string | null;
  image_url: string | null;
}

export type HomeBlock =
  | (BlockBase & { kind: "Hero" | "Shop sections" | "Our story" | "Visit us" | "WhatsApp" })
  | (BlockBase & { kind: "Products"; products: ProductCard[]; section: SectionLink | null })
  | (BlockBase & { kind: "Promo banner"; ends_at: string | null; section: SectionLink | null })
  | (BlockBase & { kind: "Questions"; items: { question: string; answer: string }[] });

export interface StoreLocation {
  name: string;
  address: string;
  area: string;
  opening_hours: string | null;
  is_default: boolean;
}

/** Storefront::shop(). */
export interface StoreShop extends ShopCard {
  description: string | null;
  /** The business day it began (D42), "2019-03-01". */
  in_business_since: string | null;
  /** Every section on, each with the one it sits in (null at the top); counts include the sections inside (D53). */
  sections: (SectionLink & { parent_slug: string | null; photo_url: string | null; products_count: number })[];
  locations: StoreLocation[];
  /** Whether buyers may collect. Delivery to a place is priced at checkout, by the shop's nearest terms (D42). */
  delivery: { allows_pickup: boolean };
  home: HomeBlock[];
}

export type StockState = "In stock" | "Few left" | "Sold out";

export interface StoreVariant {
  id: string;
  label: string;
  option_values: string[];
  price: number;
  was_price: number | null;
  unit: { name: string; plural: string; allows_decimals: boolean };
  price_breaks: { min_quantity: number; unit_price: number }[];
  stock: { state: StockState; left: number | null };
}

/** Storefront::product(). */
export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  collect_only: boolean;
  category: { name: string; slug: string; path: string };
  sections: SectionLink[];
  photos: (StoredImage & { id: string; variant_id: string | null })[];
  details: { name: string; value: string }[];
  options: { name: string; values: string[] }[];
  variants: StoreVariant[];
  shop: ShopCard;
}

export interface CategoryLink {
  name: string;
  slug: string;
  icon: string | null;
  products_count: number;
}

export interface Facet {
  id: string;
  name: string;
  choices: { id: string; value: string; count: number; chosen: boolean }[];
}

export interface CategoryPage extends CardPage {
  category: { name: string; slug: string; path: string; parent: SectionLink | null; children: SectionLink[] };
  facets: Facet[];
}

export interface MarketHome {
  categories: CategoryLink[];
  new_in: ProductCard[];
  shops: ShopCard[];
}

// ── The dashboard's side (ShopLookController, ShopHomeSectionController) ─────

export interface ShopHomeSection {
  id: string;
  kind: HomeSectionKind;
  title: string | null;
  body: string | null;
  image_url: string | null;
  product_source: HomeProductSource | null;
  shop_section_id: string | null;
  ends_at: string | null;
  sort_order: number;
  is_active: boolean;
  products: { id: string; name: string; status: string }[];
  items: { question: string; answer: string }[];
  updated_at: string;
}

export interface ShopLookPayload {
  look: ShopLook;
  chosen: {
    brand_primary: string | null;
    brand_accent: string | null;
    font_pair: FontPair | null;
    corner_style: CornerStyle | null;
    tagline: string | null;
  };
  defaults: { primary: string; accent: string };
  address: string;
  home_sections: ShopHomeSection[];
}
